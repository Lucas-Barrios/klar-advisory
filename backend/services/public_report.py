"""What a candidate (or anyone holding the link) may see of a diagnostic.

Never includes contact details. Pending and rejected reports expose only a
status message; approved reports expose the scores, plan and first name.
"""

from __future__ import annotations

from services.redaction import first_name


def public_diagnostic_result(record: dict) -> dict:
    diagnostic_id = record.get("id")
    status = record.get("status")
    student = record.get("students") or {}
    # The link needs no login, so the surname never leaves the API here.
    display_name = first_name(student.get("name") or student.get("full_name"))
    if status == "rejected":
        return {
            "diagnostic_id": diagnostic_id,
            "status": "not_available",
            "message": "This diagnostic result is not available.",
        }
    if status == "pending":
        # Pathway and consent let the pending page offer employer introductions
        # right after submission. Neither is contact data.
        return {
            "diagnostic_id": diagnostic_id,
            "status": "pending",
            "message": "Your diagnostic is still under review.",
            "employer_sharing_consent": bool(student.get("employer_sharing_consent")),
            "students": {"pathway": student.get("pathway")},
        }
    return {
        "diagnostic_id": diagnostic_id,
        "id": diagnostic_id,
        "status": status,
        "overall_score": record.get("overall_score"),
        "dimension_scores": {
            "language": record.get("language_score"),
            "education": record.get("education_score"),
            "pathway_fit": record.get("pathway_fit_score"),
            "timeline": record.get("timeline_score"),
            "financial": record.get("financial_score"),
            "documentation": record.get("documentation_score"),
        },
        "summary": record.get("summary"),
        "next_step_message": record.get("next_step_message"),
        "roadmap": record.get("roadmap"),
        "recommendations": record.get("recommendations"),
        "completed_steps": record.get("completed_steps") or [],
        # Candidate features are free (B2B2C: employers pay, candidates never do).
        "matches_unlocked": True,
        "documents_unlocked": True,
        "employer_sharing_consent": bool(student.get("employer_sharing_consent")),
        "student": {
            "name": display_name,
        },
        "students": {
            "name": display_name,
            "full_name": display_name,
            "pathway": student.get("pathway"),
        },
    }
