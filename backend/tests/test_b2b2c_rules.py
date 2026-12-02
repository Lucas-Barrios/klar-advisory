"""Pure-function tests for pool eligibility, match scoring and the pipeline rules."""

from datetime import date

import pytest

from services.eligibility import evaluate_pool_eligibility
from services.matching import score_match
from services.pipeline import (
    TransitionError,
    check_transition,
    fee_amount_cents,
    summarize_fees,
)

BASE_STUDENT = {
    "pathway": "ausbildung",
    "german_level": "B1",
    "employer_sharing_consent": True,
    "has_school_leaving_certificate": True,
    "age": 23,
    "trade_interests": ["hospitality"],
    "german_course_enrolled": True,
    "timeline": "6_months",
}
APPROVED = {"status": "approved", "overall_score": 80}


def student(**overrides):
    return {**BASE_STUDENT, **overrides}


class TestEligibility:
    def test_complete_profile_is_eligible(self):
        result = evaluate_pool_eligibility(student(), APPROVED)
        assert result.eligible and result.failed == []

    @pytest.mark.parametrize(
        "overrides, diagnostic, reason",
        [
            ({"employer_sharing_consent": False}, APPROVED, "no_employer_sharing_consent"),
            ({"pathway": "university"}, APPROVED, "pathway_not_ausbildung"),
            ({}, {"status": "pending"}, "diagnostic_not_approved"),
            ({}, None, "diagnostic_not_approved"),
            ({"german_level": "A1"}, APPROVED, "german_below_pool_minimum"),
            ({"has_school_leaving_certificate": False}, APPROVED, "no_school_leaving_certificate"),
            ({"age": 17}, APPROVED, "under_minimum_age"),
        ],
    )
    def test_each_rule_blocks(self, overrides, diagnostic, reason):
        result = evaluate_pool_eligibility(student(**overrides), diagnostic)
        assert not result.eligible
        assert reason in result.failed

    def test_reports_all_failures_not_just_first(self):
        result = evaluate_pool_eligibility(student(employer_sharing_consent=False, german_level="none"), {"status": "rejected"})
        assert set(result.failed) >= {
            "no_employer_sharing_consent",
            "german_below_pool_minimum",
            "diagnostic_not_approved",
        }

    def test_flags_do_not_block(self):
        result = evaluate_pool_eligibility(student(age=40, trade_interests=[], has_school_leaving_certificate=None), APPROVED)
        assert result.eligible
        assert {"age_above_typical_range", "no_trade_interest_given", "school_leaving_certificate_unconfirmed"} <= set(result.flags)


class TestMatching:
    POSITION = {"min_german_level": "B1", "trade_cluster": "hospitality", "start_date": "2027-09-01"}
    TODAY = date(2026, 12, 1)

    def test_full_match_scores_high(self):
        result = score_match(student(), APPROVED, self.POSITION, today=self.TODAY)
        # 40 german + 30 trade + 16 readiness + 10 timing
        assert result.score == 96
        assert not result.blocked

    def test_one_level_below_gets_half_german_points(self):
        result = score_match(student(german_level="A2"), APPROVED, self.POSITION, today=self.TODAY)
        assert "german_one_level_below" in result.reasons
        assert result.score == 76

    def test_two_levels_below_is_blocked(self):
        result = score_match(student(german_level="A1"), APPROVED, self.POSITION, today=self.TODAY)
        assert result.blocked and result.score == 0

    def test_trade_mismatch_and_late_timeline_lower_score(self):
        result = score_match(
            student(trade_interests=["logistics"], timeline="2_years_plus"),
            APPROVED,
            self.POSITION,
            today=self.TODAY,
        )
        assert "trade_interest_differs" in result.reasons
        assert "start_date_earlier_than_candidate_timeline" in result.reasons
        assert result.score == 56

    def test_score_is_deterministic(self):
        a = score_match(student(), APPROVED, self.POSITION, today=self.TODAY)
        b = score_match(student(), APPROVED, self.POSITION, today=self.TODAY)
        assert a == b


class TestPipelineRules:
    def test_happy_path(self):
        path = [
            ("proposed", "shared", "admin"),
            ("shared", "interested", "employer"),
            ("interested", "interviewing", "employer"),
            ("interviewing", "contract_signed", "employer"),
            ("contract_signed", "visa_granted", "admin"),
            ("visa_granted", "started", "admin"),
            ("started", "probation_passed", "admin"),
        ]
        for current, target, actor in path:
            check_transition(current, target, actor)

    @pytest.mark.parametrize(
        "current, target, actor",
        [
            ("proposed", "shared", "employer"),  # only a consultant shares
            ("proposed", "interested", "employer"),  # cannot skip sharing
            ("contract_signed", "visa_granted", "employer"),  # consultant verifies
            ("started", "probation_passed", "employer"),
            ("declined", "interested", "employer"),  # terminal
            ("shared", "closed", "employer"),  # only consultant closes
            ("closed", "closed", "admin"),
            ("shared", "bogus", "admin"),
        ],
    )
    def test_rejected_transitions(self, current, target, actor):
        with pytest.raises(TransitionError):
            check_transition(current, target, actor)

    def test_fee_amounts(self):
        assert fee_amount_cents("contract_signed", None) == 100_000
        assert fee_amount_cents("started", {"started": 300_000}) == 300_000
        assert fee_amount_cents("interviewing", None) is None
        assert fee_amount_cents("started", {"started": "bad"}) == 250_000

    def test_fee_summary(self):
        totals = summarize_fees(
            [
                {"status": "due", "amount_eur_cents": 100_000},
                {"status": "invoiced", "amount_eur_cents": 250_000},
                {"status": "paid", "amount_eur_cents": 100_000},
            ]
        )
        assert totals["outstanding"] == 350_000 and totals["paid"] == 100_000


def test_reached_counts_are_cumulative():
    from services.pipeline import reached_counts

    counts = reached_counts(
        [
            {"status": "contract_signed"},
            {"status": "shared"},
            {"status": "declined", "shared_at": "x", "employer_decision_at": "y"},
            {"status": "closed", "shared_at": "x", "contract_signed_at": "y"},
            {"status": "closed"},
        ]
    )
    assert counts["proposed"] == 5
    assert counts["shared"] == 4
    assert counts["contract_signed"] == 2
    assert counts["started"] == 0
