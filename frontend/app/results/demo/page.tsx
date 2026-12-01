import ResultsContent, { type Diagnostic } from '../[id]/ResultsContent'
import { STOP_KEYS } from '@/lib/journey'

// "See an example result" from the homepage. The real results component with
// sample data, matching the homepage card (Ana, Philippines, B1, hotels).
// demo mode: nothing is fetched or saved, consent and ticks stay on the page.

const CURRENT = STOP_KEYS.indexOf('interview')

const demo: Diagnostic = {
  id: 'demo',
  status: 'approved',
  overall_score: 78,
  summary:
    'Ana has finished secondary school, is at B1 in a German course and wants to train as a hotel specialist, a field where companies are looking for people. Her German is the main thing to keep improving before the first day.',
  next_step_message: null,
  dimension_scores: { language: 70, education: 80, pathway_fit: 88, timeline: 75, financial: 62, documentation: 70 },
  completed_steps: [],
  employer_sharing_consent: true,
  student: { name: 'Ana' },
  students: { name: 'Ana', pathway: 'ausbildung' },
  journey: {
    current_stop: 'interview',
    detail: 'company_interested',
    stops: STOP_KEYS.map((key, i) => ({
      key, state: i < CURRENT ? 'done' : i === CURRENT ? 'current' : 'upcoming',
    })),
    preparation: [
      { key: 'german_level', status: 'done', manual: false, current: 'B1', target: 'B1' },
      { key: 'german_certificate', status: 'todo', manual: false },
      { key: 'certificate_translation', status: 'done', manual: true },
      { key: 'passport', status: 'done', manual: false },
      { key: 'documents', status: 'done', manual: true },
      { key: 'first_months_costs', status: 'todo', manual: true },
    ],
  },
  roadmap: [
    {
      month: 1,
      title: 'Book the B1 exam',
      description: 'Your course already gets you to B1. A certificate makes it count with companies.',
      action_items: ['Pick an exam date with Goethe, telc or ÖSD near you', 'Do two full practice tests before the exam'],
    },
    {
      month: 2,
      title: 'Get your documents ready',
      description: 'Companies and the visa office will ask for your school certificate in German.',
      action_items: ['Have your certificate translated by a sworn translator', 'Check that your passport is valid for the whole first year'],
    },
    {
      month: 3,
      title: 'Prepare for interviews',
      description: 'Hotel companies often ask about service situations and why you chose Germany.',
      action_items: ['Practise a two-minute introduction in German', 'Prepare examples from any work with guests or customers'],
    },
    {
      month: 4,
      title: 'Plan your first months',
      description: 'Training pay starts in month one, but the visa asks for proof that you can support yourself.',
      action_items: ['Ask your consultant what proof applies to you', 'Make a simple budget for rent and travel'],
    },
  ],
  recommendations: [
    {
      name: 'Make it in Germany',
      type: 'official portal',
      description: 'The German government portal with official information on vocational training and visas.',
      url: 'https://www.make-it-in-germany.com',
    },
  ],
}

export default function DemoResultsPage() {
  return <ResultsContent diagnostic={demo} id="demo" notFound={false} demo />
}
