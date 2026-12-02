// Shapes returned by the backend (services/journey.py). Codes only; copy lives in t.journey.

export const STOP_KEYS = ['check', 'review', 'shortlist', 'interview', 'contract', 'visa', 'day_one', 'probation'] as const
export type StopKey = (typeof STOP_KEYS)[number]
export type StopState = 'done' | 'current' | 'upcoming'
export type JourneyDetail =
  | 'in_review' | 'needs_consent' | 'needs_preparation' | 'matching'
  | 'with_company' | 'company_interested' | 'interviewing'

export type TaskKey =
  | 'german_level' | 'german_certificate' | 'finish_school' | 'certificate_translation'
  | 'passport' | 'driving_licence' | 'documents' | 'first_months_costs'

export type PrepTask = {
  key: TaskKey
  status: 'done' | 'in_progress' | 'todo'
  manual: boolean
  current?: string
  target?: string
}

export type Journey = {
  current_stop: StopKey | null
  detail: JourneyDetail | null
  stops: { key: StopKey; state: StopState }[]
  preparation: PrepTask[]
}

export type ProfileUpdate = {
  field: 'german_level'
  requested_value: string
  certified: boolean | null
  status: 'pending' | 'rejected'
  created_at?: string
}
