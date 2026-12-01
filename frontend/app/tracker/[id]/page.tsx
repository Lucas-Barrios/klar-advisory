import { redirect } from 'next/navigation'

// The tracker is now part of the results page (route, checklist and plan).
// Kept as a redirect so links in old emails keep working.
export default async function TrackerRedirect(props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params
  redirect(`/results/${encodeURIComponent(id)}#plan`)
}
