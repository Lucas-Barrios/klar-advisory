export type DimensionScores = {
  language: number
  education: number
  pathway_fit: number
  timeline: number
  financial: number
  documentation: number
}

export type RoadmapStep = {
  month: number
  title: string
  description: string
  action_items: string[]
}

export type Recommendation = {
  name: string
  type: string
  description: string
  url: string | null
}

export type DiagnosticRow = {
  id: string
  created_at: string
  status: string
  overall_score: number | null
  summary: string | null
  next_step_message?: string | null
  consultation_booked?: boolean | null
  dimension_scores: DimensionScores | null
  roadmap: RoadmapStep[] | null
  recommendations: Recommendation[] | null
  students: {
    name?: string | null
    full_name?: string | null
    email?: string | null
    country?: string | null
    pathway?: string | null
    german_level?: string | null
    education_level?: string | null
    timeline?: string | null
  } | null
}

export type MatchedPosition = {
  refnr: string
  titel: string | null
  arbeitgeber: string | null
  ort: string | null
  eintrittsdatum: string | null
  application_url: string | null
  fit_explanation: string
  estimated_german_level_needed: string
  german_level_concern: boolean | string
  urgency_note: string
}

export type AusbildungMatch = {
  id: string
  status: string
  reasoning_summary: string | null
  matched_positions: MatchedPosition[]
}

export type TcoStats = {
  current_month_ai_calls: number
  successful_calls: number
  failed_calls: number
  estimated_cost: number
  forecasted_month_end_cost: number
  average_cost_per_diagnostic: number
  average_latency_ms: number
}

export type EvaluationExperimentSummary = {
  id: string
  name: string
  status: string
  baseline_run_id: string
  challenger_run_id: string
  metric_name: string
  summary?: {
    p_value?: number | null
    effect_size?: number | null
    recommendation?: string | null
    warnings?: string[]
  }
  latest_comparison?: {
    metric_name?: string
    baseline_mean?: number | null
    challenger_mean?: number | null
    p_value?: number | null
    effect_size?: number | null
    recommendation?: string | null
    warnings?: string[]
  } | null
}
