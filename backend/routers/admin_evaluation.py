"""Admin: evaluation datasets, runs and experiments for the diagnostic agent."""

from fastapi import APIRouter, Depends, HTTPException

from database import get_supabase
from models.schemas import (
    EvaluationDatasetCreate,
    EvaluationExampleCreate,
    EvaluationExampleFromDiagnosticCreate,
    EvaluationExperimentCompareRequest,
    EvaluationExperimentCreate,
    EvaluationResultCreate,
    EvaluationRunCreate,
)
from routers._admin_common import guard_500
from services.admin_auth import require_admin_authorization
from services.evaluation import (
    add_evaluation_example,
    add_example_from_diagnostic,
    complete_evaluation_run,
    create_evaluation_dataset,
    create_evaluation_run,
    get_evaluation_run_report,
    get_evaluation_summary,
    list_evaluation_datasets,
    record_evaluation_result,
)
from services.statistical_evaluation import (
    create_evaluation_experiment,
    get_evaluation_experiment,
    list_evaluation_experiments,
    run_evaluation_experiment_comparison,
)

router = APIRouter(dependencies=[Depends(require_admin_authorization)])


@router.get("/evaluation/datasets")
def get_evaluation_datasets():
    supabase = get_supabase()
    return guard_500(
        lambda: list_evaluation_datasets(supabase),
        detail="Could not load evaluation datasets",
    )


@router.post("/evaluation/datasets")
def post_evaluation_dataset(dataset: EvaluationDatasetCreate):
    supabase = get_supabase()
    return guard_500(
        lambda: create_evaluation_dataset(supabase, dataset.model_dump()),
        detail="Could not create evaluation dataset",
    )


@router.post("/evaluation/examples")
def post_evaluation_example(example: EvaluationExampleCreate):
    supabase = get_supabase()
    return guard_500(
        lambda: add_evaluation_example(supabase, example.model_dump()),
        detail="Could not create evaluation example",
    )


@router.post("/evaluation/examples/from-diagnostic/{diagnostic_id}")
def post_evaluation_example_from_diagnostic(
    diagnostic_id: str,
    payload: EvaluationExampleFromDiagnosticCreate,
):
    supabase = get_supabase()
    try:
        return add_example_from_diagnostic(
            supabase,
            diagnostic_id,
            payload.model_dump(exclude_none=True),
        )
    except ValueError as e:
        message = str(e)
        status_code = 404 if "not found" in message else 400
        raise HTTPException(status_code=status_code, detail=message) from e
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail="Could not create evaluation example from diagnostic",
        ) from e


@router.post("/evaluation/runs")
def post_evaluation_run(run: EvaluationRunCreate):
    supabase = get_supabase()
    return guard_500(
        lambda: create_evaluation_run(supabase, run.model_dump(exclude_none=True)),
        detail="Could not create evaluation run",
    )


@router.post("/evaluation/runs/{run_id}/results")
def post_evaluation_result(run_id: str, result: EvaluationResultCreate):
    supabase = get_supabase()
    return guard_500(
        lambda: record_evaluation_result(supabase, run_id, result.model_dump(exclude_none=True)),
        detail="Could not record evaluation result",
        value_error_status=404,
    )


@router.post("/evaluation/runs/{run_id}/complete")
def post_complete_evaluation_run(run_id: str):
    supabase = get_supabase()
    return guard_500(
        lambda: complete_evaluation_run(supabase, run_id),
        detail="Could not complete evaluation run",
    )


@router.get("/evaluation/runs/{run_id}")
def get_evaluation_run(run_id: str):
    supabase = get_supabase()
    return guard_500(
        lambda: get_evaluation_run_report(supabase, run_id),
        detail="Could not load evaluation run",
        value_error_status=404,
    )


@router.get("/evaluation/summary")
def get_admin_evaluation_summary():
    supabase = get_supabase()
    return guard_500(
        lambda: get_evaluation_summary(supabase),
        detail="Could not load evaluation summary",
    )


@router.post("/evaluation/experiments")
def post_evaluation_experiment(experiment: EvaluationExperimentCreate):
    supabase = get_supabase()
    return guard_500(
        lambda: create_evaluation_experiment(supabase, experiment.model_dump(exclude_none=True)),
        detail="Could not create evaluation experiment",
        value_error_status=400,
    )


@router.get("/evaluation/experiments")
def get_evaluation_experiments():
    supabase = get_supabase()
    return guard_500(
        lambda: list_evaluation_experiments(supabase),
        detail="Could not load evaluation experiments",
    )


@router.get("/evaluation/experiments/{experiment_id}")
def get_evaluation_experiment_detail(experiment_id: str):
    supabase = get_supabase()
    return guard_500(
        lambda: get_evaluation_experiment(supabase, experiment_id),
        detail="Could not load evaluation experiment",
        value_error_status=404,
    )


@router.post("/evaluation/experiments/{experiment_id}/compare")
def post_evaluation_experiment_compare(
    experiment_id: str,
    request: EvaluationExperimentCompareRequest | None = None,
):
    supabase = get_supabase()
    return guard_500(
        lambda: run_evaluation_experiment_comparison(
            supabase,
            experiment_id,
            (request.model_dump(exclude_none=True) if request else {}),
        ),
        detail="Could not compare evaluation experiment",
        value_error_status=400,
    )
