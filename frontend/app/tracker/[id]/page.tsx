import TrackerClient from './TrackerClient'
import CandidateNotice from '@/components/CandidateNotice'
import { API_URL } from '@/lib/api'

type RoadmapStep = {
  month: number
  title: string
  description: string
  action_items: string[]
}

type PublicDiagnosticResult = {
  status: string
  roadmap?: RoadmapStep[] | null
  completed_steps?: number[] | null
  student?: {
    name?: string | null
  } | null
  students?: {
    name?: string | null
    full_name?: string | null
  } | null
}

export default async function TrackerPage(props: PageProps<'/tracker/[id]'>) {
  const { id } = await props.params

  let data: PublicDiagnosticResult | null = null
  let error = false

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 8000)
  try {
    const res = await fetch(`${API_URL}/api/diagnostic/${id}/result`, {
      cache: 'no-store',
      signal: controller.signal,
    })
    if (!res.ok) {
      error = true
    } else {
      data = await res.json()
    }
  } catch {
    error = true
  } finally {
    clearTimeout(timer)
  }

  if (error || !data) return <CandidateNotice kind="trackerNotFound" id={id} />
  if (data.status !== 'approved') return <CandidateNotice kind="trackerPending" id={id} />

  const studentName = data.students?.name ?? data.students?.full_name ?? data.student?.name ?? ''
  const roadmap = data.roadmap ?? []
  const initialCompleted = data.completed_steps ?? []

  return (
    <TrackerClient
      diagnosticId={id}
      studentName={studentName}
      roadmap={roadmap}
      initialCompleted={initialCompleted}
      apiUrl={API_URL}
    />
  )
}
