"""Ausbildung occupations the candidate form offers.

The live list comes from ``public.trades`` so a consultant can reorder or switch
occupations without a deploy. ``DEFAULT_TRADES`` is the fallback when the table
is missing or unreachable, and must stay identical to the seed in migration
``20261202120000_candidate_intake_v2.sql`` (a test enforces this).

``demand_rank`` is a placeholder order until it is refreshed from the
Bundesagentur für Arbeit training-market statistics (unfilled places per
occupation). Lower rank = shown first. ``min_german_level`` is a business
assumption about what employers ask for, not a legal requirement.
"""

from __future__ import annotations

import logging

logger = logging.getLogger(__name__)

TRADE_FIELDS = (
    "slug",
    "beruf",
    "trade_cluster",
    "label_en",
    "label_es",
    "min_german_level",
    "needs_driving_licence",
    "demand_rank",
    "active",
)

DEFAULT_TRADES: tuple[dict, ...] = (
    {
        "slug": "hotelfachmann",
        "beruf": "Hotelfachmann/-frau",
        "trade_cluster": "hospitality",
        "label_en": "Hotel specialist",
        "label_es": "Especialista en hotelería",
        "min_german_level": "B1",
        "needs_driving_licence": False,
        "demand_rank": 10,
        "active": True,
    },
    {
        "slug": "koch",
        "beruf": "Koch/Köchin",
        "trade_cluster": "hospitality",
        "label_en": "Chef",
        "label_es": "Cocinero/a",
        "min_german_level": "B1",
        "needs_driving_licence": False,
        "demand_rank": 20,
        "active": True,
    },
    {
        "slug": "restaurantfachmann",
        "beruf": "Fachmann/-frau für Restaurants und Veranstaltungsgastronomie",
        "trade_cluster": "hospitality",
        "label_en": "Restaurant and events specialist",
        "label_es": "Especialista en restaurantes y eventos",
        "min_german_level": "B1",
        "needs_driving_licence": False,
        "demand_rank": 30,
        "active": True,
    },
    {
        "slug": "anlagenmechaniker_shk",
        "beruf": "Anlagenmechaniker/in für Sanitär-, Heizungs- und Klimatechnik",
        "trade_cluster": "skilled_trades",
        "label_en": "Plumbing, heating and air-conditioning technician",
        "label_es": "Técnico/a en fontanería, calefacción y climatización",
        "min_german_level": "B1",
        "needs_driving_licence": False,
        "demand_rank": 40,
        "active": True,
    },
    {
        "slug": "elektroniker",
        "beruf": "Elektroniker/in",
        "trade_cluster": "skilled_trades",
        "label_en": "Electronics technician",
        "label_es": "Técnico/a electrónico/a",
        "min_german_level": "B1",
        "needs_driving_licence": False,
        "demand_rank": 50,
        "active": True,
    },
    {
        "slug": "mechatroniker",
        "beruf": "Mechatroniker/in",
        "trade_cluster": "skilled_trades",
        "label_en": "Mechatronics technician",
        "label_es": "Técnico/a en mecatrónica",
        "min_german_level": "B1",
        "needs_driving_licence": False,
        "demand_rank": 60,
        "active": True,
    },
    {
        "slug": "kfz_mechatroniker",
        "beruf": "Kfz-Mechatroniker/in",
        "trade_cluster": "skilled_trades",
        "label_en": "Automotive mechatronics technician",
        "label_es": "Mecatrónico/a de automóviles",
        "min_german_level": "B1",
        "needs_driving_licence": False,
        "demand_rank": 70,
        "active": True,
    },
    {
        "slug": "fachkraft_lagerlogistik",
        "beruf": "Fachkraft für Lagerlogistik",
        "trade_cluster": "logistics",
        "label_en": "Warehouse logistics specialist",
        "label_es": "Especialista en logística de almacén",
        "min_german_level": "B1",
        "needs_driving_licence": False,
        "demand_rank": 80,
        "active": True,
    },
    {
        "slug": "berufskraftfahrer",
        "beruf": "Berufskraftfahrer/in",
        "trade_cluster": "logistics",
        "label_en": "Professional driver",
        "label_es": "Conductor/a profesional",
        "min_german_level": "B1",
        "needs_driving_licence": True,
        "demand_rank": 90,
        "active": True,
    },
    # Care is in demand but needs its own process (fair-recruitment seal, recognition,
    # usually B2). Kept inactive until that process exists.
    {
        "slug": "pflegefachmann",
        "beruf": "Pflegefachmann/-frau",
        "trade_cluster": "care",
        "label_en": "Nursing professional",
        "label_es": "Profesional de enfermería",
        "min_german_level": "B2",
        "needs_driving_licence": False,
        "demand_rank": 5,
        "active": False,
    },
)


def _clean(row: dict) -> dict:
    return {key: row.get(key) for key in TRADE_FIELDS}


def active_trades(supabase=None) -> list[dict]:
    """Active occupations ordered by demand. Falls back to the defaults on any DB failure."""
    rows: list[dict] | None = None
    if supabase is not None:
        try:
            result = supabase.table("trades").select(",".join(TRADE_FIELDS)).eq("active", True).execute()
            rows = [_clean(r) for r in (result.data or [])]
        except Exception as exc:  # table missing before migration, network error, ...
            logger.warning("trades table unavailable, using defaults: %s", type(exc).__name__)
            rows = None
    if not rows:
        rows = [_clean(t) for t in DEFAULT_TRADES if t["active"]]
    return sorted(rows, key=lambda t: (t.get("demand_rank") is None, t.get("demand_rank") or 0, t["slug"]))


def find_trade(slug: str | None, trades: list[dict]) -> dict | None:
    if not slug:
        return None
    return next((t for t in trades if t["slug"] == slug), None)
