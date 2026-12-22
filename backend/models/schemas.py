from datetime import datetime
from pydantic import BaseModel, Field, field_validator
from typing import Any, Literal, Optional

Pathway = Literal["university", "ausbildung", "work_visa"]
TargetLanguage = Literal["en", "es", "fr", "pt"]
SiteLanguage = Literal["en", "es", "de", "fr", "pt"]
TradeCluster = Literal["hospitality", "skilled_trades", "logistics", "care", "other"]
CefrLevel = Literal["A1", "A2", "B1", "B2", "C1", "C2"]
GermanLevel = Literal["none", "A1", "A2", "B1", "B2", "C1", "C2"]
Timeline = Literal["6_months", "1_year", "2_years_plus"]
DiagnosticStatus = Literal["pending", "approved", "rejected"]
ReviewStatus = Literal["approved", "rejected"]
EvaluationRunStatus = Literal["running", "completed", "failed"]
EvaluationExperimentStatus = Literal["draft", "running", "completed", "failed"]
EvaluationComparisonType = Literal["auto", "continuous", "binary", "ordinal"]
EvaluationCorrectionMethod = Literal["none", "bonferroni", "benjamini_hochberg"]
RegionFlexibility = Literal["anywhere", "prefer_region", "fixed_city"]

# Columns added by migration 20261202120000_candidate_intake_v2.sql.
INTAKE_V2_FIELDS: tuple[str, ...] = (
    "intake_version",
    "target_occupation",
    "german_certified",
    "region_flexibility",
    "driving_licence",
    "passport_valid",
)


class IntakePrecheckInput(BaseModel):
    """First answers of the form. Deliberately no name or email."""

    age: Optional[int] = Field(default=None, ge=10, le=80)
    has_school_leaving_certificate: Optional[bool] = None
    german_level: GermanLevel = "none"
    german_certified: Optional[bool] = None
    target_occupation: Optional[str] = Field(default=None, pattern=r"^[a-z0-9_]{1,60}$")


class StudentProfileInput(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    email: str = Field(min_length=3, max_length=254)
    country: str = Field(min_length=1, max_length=80)
    age: Optional[int] = Field(default=None, ge=16, le=80)
    pathway: Pathway
    german_level: GermanLevel
    english_level: Optional[str] = Field(default=None, max_length=40)
    education_level: str = Field(min_length=1, max_length=120)
    field_of_study: Optional[str] = Field(default=None, max_length=120)
    work_experience_years: int = Field(default=0, ge=0, le=60)
    timeline: Timeline
    financial_situation: Optional[str] = Field(default=None, max_length=1000)
    current_location: Optional[str] = Field(default=None, max_length=120)
    additional_info: Optional[str] = Field(default=None, max_length=1500)
    consent_given: bool = Field(default=False)
    consent_timestamp: Optional[datetime] = Field(default=None)
    # B2B2C: optional, separate consent to show a pseudonymised profile to employers.
    employer_sharing_consent: bool = Field(default=False)
    trade_interests: list[TradeCluster] = Field(default_factory=list, max_length=5)
    has_school_leaving_certificate: Optional[bool] = None
    german_course_enrolled: Optional[bool] = None
    # Intake v2 (Ausbildung-only form). All optional so the v1 form keeps working;
    # the router drops unset ones before insert (see INTAKE_V2_FIELDS).
    intake_version: Optional[Literal["v2"]] = None
    target_occupation: Optional[str] = Field(default=None, pattern=r"^[a-z0-9_]{1,60}$")
    german_certified: Optional[bool] = None
    region_flexibility: Optional[RegionFlexibility] = None
    driving_licence: Optional[bool] = None
    passport_valid: Optional[bool] = None
    # Site language at submission; drives candidate emails and the report translation.
    preferred_language: SiteLanguage = "en"

    @field_validator("trade_interests")
    @classmethod
    def dedupe_trade_interests(cls, value: list[str]) -> list[str]:
        return list(dict.fromkeys(value))

    @field_validator(
        "name",
        "email",
        "country",
        "english_level",
        "education_level",
        "field_of_study",
        "financial_situation",
        "current_location",
        "additional_info",
        mode="before",
    )
    @classmethod
    def strip_text(cls, value):
        if isinstance(value, str):
            value = value.strip()
        return value

    @field_validator("email")
    @classmethod
    def validate_email(cls, value: str) -> str:
        if "@" not in value or value.startswith("@") or value.endswith("@"):
            raise ValueError("email must be a valid email address")
        return value


class DocumentFacts(BaseModel):
    employer_name: Optional[str] = None
    employer_location: Optional[str] = None
    job_title: Optional[str] = None
    employment_period: Optional[str] = None
    employment_duties: Optional[str] = None
    institution_name: Optional[str] = None
    institution_location: Optional[str] = None
    study_period: Optional[str] = None
    street_address: Optional[str] = None
    phone_number: Optional[str] = None
    full_address: Optional[str] = None
    city: Optional[str] = None
    placeholder_values: Optional[dict[str, str]] = None


class DocumentFactoryRequest(BaseModel):
    target_language: TargetLanguage = "en"
    facts: Optional[DocumentFacts] = None
    target_position_ids: Optional[list[str]] = None


class DiagnosticResponse(BaseModel):
    diagnostic_id: str
    status: DiagnosticStatus
    message: str
    progress_token: Optional[str] = None


class ReviewAction(BaseModel):
    status: ReviewStatus
    reviewer_notes: Optional[str] = Field(default=None, max_length=2000)
    reviewer_decision: Optional[str] = Field(default=None, max_length=120)
    reviewer_correction_notes: Optional[str] = Field(default=None, max_length=2000)
    reviewer_confidence: Optional[int] = Field(default=None, ge=1, le=5)
    rejection_reason: Optional[str] = Field(default=None, max_length=1000)
    review_duration_seconds: Optional[int] = Field(default=None, ge=0, le=86400)


class EvaluationDatasetCreate(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    version: str = Field(min_length=1, max_length=80)
    use_case: str = Field(min_length=1, max_length=120)
    description: Optional[str] = Field(default=None, max_length=2000)
    active: bool = True


class EvaluationExampleCreate(BaseModel):
    dataset_id: str
    input_payload: dict[str, Any] = Field(default_factory=dict)
    expected_pathway: Optional[Pathway] = None
    expected_german_level: Optional[GermanLevel] = None
    expected_timeline: Optional[Timeline] = None
    expected_flags: list[str] = Field(default_factory=list, max_length=50)
    expected_summary_notes: Optional[str] = Field(default=None, max_length=3000)
    source: Optional[str] = Field(default="manual", max_length=200)
    reviewed_by_human: bool = False


class EvaluationExampleFromDiagnosticCreate(BaseModel):
    dataset_id: str
    expected_flags: Optional[list[str]] = Field(default=None, max_length=50)
    expected_summary_notes: Optional[str] = Field(default=None, max_length=3000)


class EvaluationRunCreate(BaseModel):
    dataset_id: str
    model: Optional[str] = Field(default=None, max_length=120)
    prompt_version: Optional[str] = Field(default=None, max_length=120)
    rubric_version: Optional[str] = Field(default=None, max_length=120)
    run_type: str = Field(default="manual", max_length=80)
    status: EvaluationRunStatus = "running"


class EvaluationResultCreate(BaseModel):
    example_id: str
    diagnostic_id: Optional[str] = None
    predicted_pathway: Optional[Pathway] = None
    predicted_german_level: Optional[GermanLevel] = None
    predicted_timeline: Optional[Timeline] = None
    predicted_flags: list[str] = Field(default_factory=list, max_length=50)
    score: Optional[float] = Field(default=None, ge=0, le=1)
    passed: Optional[bool] = None
    error_type: Optional[str] = Field(default=None, max_length=120)
    latency_ms: int = Field(default=0, ge=0)
    input_tokens: int = Field(default=0, ge=0)
    output_tokens: int = Field(default=0, ge=0)
    estimated_cost: float = Field(default=0, ge=0)
    notes: Optional[str] = Field(default=None, max_length=2000)


class EvaluationExperimentCreate(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    description: Optional[str] = Field(default=None, max_length=2000)
    dataset_id: str
    baseline_run_id: str
    challenger_run_id: str
    comparison_type: EvaluationComparisonType = "auto"
    metric_name: str = Field(default="score", min_length=1, max_length=120)
    minimum_practical_effect: float = Field(default=0.02, ge=0)
    alpha: float = Field(default=0.05, gt=0, lt=1)
    correction_method: EvaluationCorrectionMethod = "none"
    status: EvaluationExperimentStatus = "draft"


class EvaluationExperimentCompareRequest(BaseModel):
    metric_name: Optional[str] = Field(default=None, min_length=1, max_length=120)
    comparison_type: Optional[EvaluationComparisonType] = None
    minimum_practical_effect: Optional[float] = Field(default=None, ge=0)
    alpha: Optional[float] = Field(default=None, gt=0, lt=1)
    correction_method: Optional[EvaluationCorrectionMethod] = None


# ---------------------------------------------------------------------------
# B2B2C: employers, training positions, introductions, fees
# ---------------------------------------------------------------------------
EmployerStatus = Literal["prospect", "loi", "active", "paused"]
HeadcountBand = Literal["1-19", "20-99", "100-499", "500+"]
PositionStatus = Literal["open", "filled", "closed"]
FeeStatus = Literal["due", "invoiced", "paid", "waived"]
EmployerDecision = Literal["interested", "declined", "interviewing", "contract_signed"]


class FeeSchedule(BaseModel):
    contract_signed: int = Field(default=100_000, ge=0, le=5_000_000)
    started: int = Field(default=250_000, ge=0, le=5_000_000)
    probation_passed: int = Field(default=100_000, ge=0, le=5_000_000)


class EmployerCreate(BaseModel):
    legal_name: str = Field(min_length=1, max_length=200)
    contact_name: Optional[str] = Field(default=None, max_length=160)
    contact_email: Optional[str] = Field(default=None, max_length=254)
    city: Optional[str] = Field(default=None, max_length=120)
    plz: Optional[str] = Field(default=None, max_length=10)
    sector: TradeCluster = "other"
    headcount_band: Optional[HeadcountBand] = None
    status: EmployerStatus = "prospect"
    fee_schedule: FeeSchedule = Field(default_factory=FeeSchedule)
    notes: Optional[str] = Field(default=None, max_length=4000)


class EmployerUpdate(BaseModel):
    contact_name: Optional[str] = Field(default=None, max_length=160)
    contact_email: Optional[str] = Field(default=None, max_length=254)
    city: Optional[str] = Field(default=None, max_length=120)
    plz: Optional[str] = Field(default=None, max_length=10)
    sector: Optional[TradeCluster] = None
    headcount_band: Optional[HeadcountBand] = None
    status: Optional[EmployerStatus] = None
    fee_schedule: Optional[FeeSchedule] = None
    notes: Optional[str] = Field(default=None, max_length=4000)


class EmployerTokenCreate(BaseModel):
    label: Optional[str] = Field(default=None, max_length=120)
    expires_in_days: int = Field(default=90, ge=1, le=365)


class PositionCreate(BaseModel):
    beruf: str = Field(min_length=1, max_length=200)
    trade_cluster: TradeCluster
    city: Optional[str] = Field(default=None, max_length=120)
    plz: Optional[str] = Field(default=None, max_length=10)
    start_date: Optional[str] = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")
    seats: int = Field(default=1, ge=1, le=100)
    min_german_level: CefrLevel = "B1"
    monthly_allowance_eur: Optional[int] = Field(default=None, ge=0, le=10_000)
    description: Optional[str] = Field(default=None, max_length=4000)


class PositionUpdate(BaseModel):
    seats: Optional[int] = Field(default=None, ge=1, le=100)
    start_date: Optional[str] = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")
    min_german_level: Optional[CefrLevel] = None
    monthly_allowance_eur: Optional[int] = Field(default=None, ge=0, le=10_000)
    description: Optional[str] = Field(default=None, max_length=4000)
    status: Optional[PositionStatus] = None


class IntroductionCreate(BaseModel):
    position_id: str
    student_id: str
    consultant_note: Optional[str] = Field(default=None, max_length=2000)


class IntroductionTransition(BaseModel):
    to: Literal[
        "shared",
        "interested",
        "declined",
        "interviewing",
        "contract_signed",
        "visa_granted",
        "started",
        "probation_passed",
        "closed",
    ]
    note: Optional[str] = Field(default=None, max_length=2000)
    closed_reason: Optional[str] = Field(default=None, max_length=500)


class EmployerDecisionInput(BaseModel):
    decision: EmployerDecision
    note: Optional[str] = Field(default=None, max_length=2000)


class FeeEventUpdate(BaseModel):
    status: FeeStatus


class PoolConsentUpdate(BaseModel):
    employer_sharing_consent: bool
    # Version of the consent text on screen; omitted by the first version of the card.
    consent_version: Optional[int] = Field(default=None, ge=1, le=100)
