import type { Metadata } from 'next'
import EmployersContent from './EmployersContent'

export const metadata: Metadata = {
  title: 'Klar for training companies: reviewed Ausbildung candidates from any country',
  description:
    'Klar introduces consultant-reviewed international candidates to German training companies. You pay only when a trainee signs, starts and passes probation. No retainer.',
}

export default function EmployersPage() {
  return <EmployersContent />
}
