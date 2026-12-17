import Link from 'next/link'
import { ShareButton } from '../[id]/ShareButton'
import { Dumbbell, TrendingUp, Star, Rocket } from 'lucide-react'

type RoadmapStep = {
  month: number
  title: string
  description: string
  action_items: string[]
}

type Recommendation = {
  name: string
  type: string
  description: string
  url: string | null
}

type DimensionScores = {
  language: number
  education: number
  pathway_fit: number
  timeline: number
  financial: number
  documentation: number
}

function scoreColor(score: number): string {
  if (score < 40) return 'var(--red)'
  if (score < 60) return 'var(--amber)'
  if (score < 80) return 'var(--blue)'
  return 'var(--accent)'
}

function scoreLabel(score: number): { label: string; sub: string } {
  if (score < 40) return { label: 'Not ready yet', sub: "But don't worry — your roadmap starts here." }
  if (score < 60) return { label: 'Getting there', sub: "You're closer than you think." }
  if (score < 80) return { label: 'Ready with preparation', sub: 'You have a strong foundation.' }
  return { label: 'Strong candidate', sub: 'Germany is within reach.' }
}

function ScoreTierIcon({ score }: { score: number }) {
  const color = scoreColor(score)
  if (score < 40) return <Dumbbell size={28} color={color} />
  if (score < 60) return <TrendingUp size={28} color={color} />
  if (score < 80) return <Star size={28} color={color} />
  return <Rocket size={28} color={color} />
}

const DIMENSIONS: { key: keyof DimensionScores; label: string }[] = [
  { key: 'language', label: 'German Language' },
  { key: 'education', label: 'Education' },
  { key: 'pathway_fit', label: 'Pathway Fit' },
  { key: 'timeline', label: 'Timeline' },
  { key: 'financial', label: 'Finances' },
  { key: 'documentation', label: 'Documentation' },
]

const demoStudent = {
  name: 'Carlos Mendoza',
  email: 'carlos@example.com',
  country: 'Colombia',
  pathway: 'ausbildung',
}

const demoDimensionScores: DimensionScores = {
  language: 55,
  education: 72,
  pathway_fit: 80,
  timeline: 65,
  financial: 60,
  documentation: 58,
}

const demoRoadmap: RoadmapStep[] = [
  {
    month: 1,
    title: 'Intensive German language preparation',
    description:
      'Enrol in an intensive A2 to B1 German course. This is your most critical task and should take 15-20 hours per week.',
    action_items: [
      'Register at Goethe Institut or a local language school',
      'Download the Duolingo German course as a daily supplement',
      'Join a German language exchange group online',
    ],
  },
  {
    month: 2,
    title: 'Choose your training: chef or hotel specialist',
    description:
      'Your answers fit hotels and gastronomy best. Chef (Koch/Köchin) and hotel specialist (Hotelfachmann/-frau) both ask for B1 German and have many open places, most of them outside the big cities.',
    action_items: [
      'Compare the two trainings on make-it-in-germany.com',
      'Tell your Klar consultant which one you prefer',
      'Stay open to smaller towns: that is where most places are',
    ],
  },
  {
    month: 3,
    title: 'Prepare your documents',
    description:
      'Get your school-leaving certificate (bachiller) ready in German. Some steps take weeks, so start early.',
    action_items: [
      'Request an official copy of your school-leaving certificate',
      'Get it translated by a sworn translator',
      'Check that your passport is valid for at least another two years',
    ],
  },
  {
    month: 4,
    title: 'Reach B1 German — take the exam',
    description:
      'Sit the Goethe Institut B1 exam. This certificate unlocks most Ausbildung applications and is required for the visa.',
    action_items: [
      'Book the Goethe Institut B1 exam at least 4 weeks in advance',
      'Complete 2 full practice tests in the week before',
      'Get your results certificate — keep digital and physical copies',
    ],
  },
  {
    month: 5,
    title: 'Meet training companies',
    description:
      'With your B1 certificate, Klar introduces you to hotels and restaurants that train apprentices, only when you say yes.',
    action_items: [
      'Finish your German CV (Lebenslauf) and cover letter (Anschreiben) with Klar',
      'Say yes or no to each company Klar suggests',
      'Practise video interviews in German',
    ],
  },
  {
    month: 6,
    title: 'Visa application preparation',
    description: 'Once you have an Ausbildung offer, begin the visa application process immediately.',
    action_items: [
      'Schedule appointment at German embassy in Bogotá',
      'Gather the documents: signed training contract, B1 certificate, school certificate and passport',
      'Prepare proof that you can support yourself: your training pay, and savings or a blocked account if the pay is not enough',
    ],
  },
  {
    month: 7,
    title: 'Submit visa application',
    description: 'Attend your embassy appointment with all documents. Processing typically takes 6-12 weeks.',
    action_items: [
      'Attend embassy appointment',
      'Pay visa fee (~€75)',
      'Track application status through the embassy portal',
    ],
  },
  {
    month: 8,
    title: 'Prepare for arrival in Germany',
    description: 'While waiting for your visa, prepare practically for life in Germany.',
    action_items: [
      'Find accommodation near your training company',
      'Open a German bank account (N26 or Deutsche Bank) online',
      'Join online communities of international trainees in Germany',
    ],
  },
]

const demoRecommendations: Recommendation[] = [
  {
    name: 'Goethe Institut German Courses',
    type: 'course',
    description:
      'The gold standard for German language certification. Carlos needs B1 as his priority. Courses available online and in Colombia.',
    url: 'https://www.goethe.de',
  },
  {
    name: 'Make it in Germany — Ausbildung Portal',
    type: 'platform',
    description:
      'Official German government portal for international Ausbildung seekers. Lists thousands of open positions with English explanations.',
    url: 'https://www.make-it-in-germany.com',
  },
  {
    name: 'Bundesagentur für Arbeit: Ausbildung in Germany',
    type: 'organization',
    description:
      "Germany's Federal Employment Agency explains how vocational training works, what training pay to expect and how the visa for vocational training works.",
    url: 'https://www.arbeitsagentur.de',
  },
]

const score = 68
const dims = demoDimensionScores
const { label, sub } = scoreLabel(score)
const color = scoreColor(score)
const circumference = 2 * Math.PI * 54
const dashOffset = circumference * (1 - score / 100)

export default function DemoResultsPage() {
  return (
    <div style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      {/* Demo banner */}
      <div
        style={{
          background: 'rgba(245,158,87,0.1)',
          borderBottom: '1px solid rgba(245,158,87,0.2)',
          paddingTop: '8px',
          paddingBottom: '8px',
          paddingLeft: '16px',
          paddingRight: '16px',
          textAlign: 'center',
          fontSize: '14px',
          color: 'var(--amber)',
        }}
      >
        This is a sample result.{' '}
        <Link href="/diagnostic" style={{ color: 'var(--amber)', textDecoration: 'underline' }}>
          Start your free diagnostic
        </Link>{' '}
        to get your personalised score →
      </div>

      <div className="max-w-3xl mx-auto px-4 py-16">
        {/* Section 1 — Hero score */}
        <div className="text-center animate-fade-up" style={{ paddingBottom: '64px' }}>
          <p className="animate-fade-up" style={{ color: 'var(--text2)', fontSize: '1.125rem' }}>
            Here are your results, {demoStudent.name.split(' ')[0]}.
          </p>

          <div className="flex justify-center mt-8 animate-fade-up delay-1">
            <svg width="180" height="180" viewBox="0 0 120 120">
              <defs>
                <linearGradient id="scoreGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="var(--accent)" />
                  <stop offset="100%" stopColor="var(--accent)" />
                </linearGradient>
              </defs>
              <circle cx="60" cy="60" r="54" fill="none" stroke="var(--bg2)" strokeWidth="8" />
              <circle
                cx="60"
                cy="60"
                r="54"
                fill="none"
                stroke="url(#scoreGradient)"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={`${circumference}`}
                strokeDashoffset={`${dashOffset}`}
                style={{ transform: 'rotate(-90deg)', transformOrigin: '60px 60px' }}
              />
              <text
                x="60"
                y="56"
                textAnchor="middle"
                dominantBaseline="middle"
                fill="var(--text)"
                fontSize="22"
                fontWeight="700"
                fontFamily="system-ui"
              >
                {score}
              </text>
              <text
                x="60"
                y="74"
                textAnchor="middle"
                dominantBaseline="middle"
                fill="var(--text2)"
                fontSize="11"
                fontFamily="system-ui"
              >
                /100
              </text>
            </svg>
          </div>

          <div className="mt-4 animate-fade-up delay-2">
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '8px' }}>
              <ScoreTierIcon score={score} />
            </div>
            <p className="font-bold text-2xl mt-2" style={{ color, letterSpacing: '-0.02em' }}>
              {label}
            </p>
            <p className="text-sm mt-1" style={{ color: 'var(--text2)' }}>
              {sub}
            </p>
          </div>

          <p
            className="mx-auto mt-6 leading-relaxed animate-fade-up delay-3"
            style={{ color: 'var(--text2)', fontSize: '1.0625rem', maxWidth: '560px' }}
          >
            Carlos is a good fit for an Ausbildung in hotels and gastronomy. He has finished secondary school and has a
            valid passport. His main focus for the next 3 months should be improving his German from A2 to B1, the level
            training companies in his field ask for.
          </p>
        </div>

        {/* Section 2 — Dimension scores */}
        <div style={{ paddingBottom: '64px' }}>
          <h2
            className="font-bold mb-8 animate-fade-up delay-2"
            style={{ fontSize: '1.5rem', color: 'var(--text)', letterSpacing: '-0.02em' }}
          >
            Your scores
          </h2>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {DIMENSIONS.map(({ key, label: dimLabel }, index) => {
              const val = dims[key] ?? 0
              const c = scoreColor(val)
              const delayClass = `delay-${index + 1}` as
                'delay-1' | 'delay-2' | 'delay-3' | 'delay-4' | 'delay-5' | 'delay-6'
              return (
                <div
                  key={key}
                  className={`glass rounded-2xl animate-fade-up ${delayClass}`}
                  style={{ padding: '24px' }}
                >
                  <div className="font-bold mt-2" style={{ fontSize: '1.875rem', color: c }}>
                    {val}
                  </div>
                  <div className="text-sm mt-1" style={{ color: 'var(--text2)' }}>
                    {dimLabel}
                  </div>
                  <div
                    className="rounded-full overflow-hidden mt-3"
                    style={{ height: '6px', background: 'var(--bg2)' }}
                  >
                    <div
                      style={
                        {
                          height: '100%',
                          borderRadius: '9999px',
                          background: c,
                          '--target-width': `${val}%`,
                          animation: `fillBar 1s ease forwards`,
                          animationDelay: `${0.3 + index * 0.1}s`,
                          width: '0%',
                        } as React.CSSProperties
                      }
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Section 3 — Roadmap */}
        <div style={{ paddingBottom: '64px' }}>
          <h2
            className="font-bold mb-2 animate-fade-up"
            style={{ fontSize: '1.5rem', color: 'var(--text)', letterSpacing: '-0.02em' }}
          >
            Your roadmap
          </h2>
          <p className="mb-8 animate-fade-up" style={{ color: 'var(--text2)' }}>
            Month by month, step by step.
          </p>

          <div style={{ position: 'relative' }}>
            {demoRoadmap.map((step, i) => (
              <div
                key={i}
                className={`animate-fade-up delay-${Math.min(i + 1, 8) as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8}`}
                style={{ position: 'relative', paddingLeft: '48px', paddingBottom: '32px' }}
              >
                {i < demoRoadmap.length - 1 && (
                  <div
                    style={{
                      position: 'absolute',
                      left: '15px',
                      top: '28px',
                      bottom: 0,
                      width: '2px',
                      background: 'var(--bg2)',
                    }}
                  />
                )}

                <div
                  className="flex items-center justify-center font-bold"
                  style={{
                    position: 'absolute',
                    left: '4px',
                    top: '4px',
                    width: '24px',
                    height: '24px',
                    borderRadius: '9999px',
                    background: 'var(--accent)',
                    color: 'var(--ink)',
                    fontSize: '0.65rem',
                  }}
                >
                  {step.month}
                </div>

                <div className="glass rounded-xl" style={{ padding: '20px' }}>
                  <div
                    className="uppercase tracking-wider"
                    style={{ fontSize: '0.6875rem', color: 'var(--text3)', marginBottom: '4px' }}
                  >
                    Month {step.month}
                  </div>
                  <h3 className="font-semibold" style={{ color: 'var(--text)', fontSize: '1.0625rem' }}>
                    {step.title}
                  </h3>
                  <p className="mt-2 leading-relaxed" style={{ color: 'var(--text2)', fontSize: '0.9375rem' }}>
                    {step.description}
                  </p>
                  {step.action_items.length > 0 && (
                    <ul className="mt-3 space-y-1">
                      {step.action_items.map((item, j) => (
                        <li key={j} className="flex gap-2 text-sm" style={{ color: 'var(--text2)' }}>
                          <span
                            style={{
                              width: '6px',
                              height: '6px',
                              borderRadius: '9999px',
                              background: 'var(--accent)',
                              marginTop: '6px',
                              flexShrink: 0,
                            }}
                          />
                          {item}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Section 4 — Recommendations */}
        <div style={{ paddingBottom: '64px' }}>
          <h2
            className="font-bold mb-8 animate-fade-up"
            style={{ fontSize: '1.5rem', color: 'var(--text)', letterSpacing: '-0.02em' }}
          >
            Recommended for you
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {demoRecommendations.map((rec, i) => (
              <div
                key={i}
                className={`glass rounded-2xl animate-fade-up delay-${Math.min(i + 1, 3) as 1 | 2 | 3}`}
                style={{ padding: '24px', display: 'flex', flexDirection: 'column' }}
              >
                <span
                  className="rounded-full text-xs font-medium inline-block self-start mb-4"
                  style={{
                    background: 'var(--accent-dim)',
                    color: 'var(--accent-light)',
                    border: '1px solid rgba(255,194,14,0.2)',
                    padding: '3px 12px',
                  }}
                >
                  {rec.type}
                </span>
                <h3 className="font-semibold" style={{ color: 'var(--text)', fontSize: '1rem' }}>
                  {rec.name}
                </h3>
                <p className="mt-2 leading-relaxed flex-1" style={{ color: 'var(--text2)', fontSize: '0.875rem' }}>
                  {rec.description}
                </p>
                {rec.url && (
                  <a
                    href={rec.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 block text-sm hover:underline"
                    style={{ color: 'var(--accent-light)' }}
                  >
                    Visit →
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Section 5 — CTA */}
        <div className="text-center animate-fade-up" style={{ paddingTop: '48px', paddingBottom: '48px' }}>
          <h2 className="font-bold" style={{ fontSize: '1.5rem', color: 'var(--text)', letterSpacing: '-0.02em' }}>
            Ready to take the next step?
          </h2>
          <p className="mt-2 mb-6" style={{ color: 'var(--text2)' }}>
            Klar is in early access. Get your own personalised diagnostic in 3 minutes.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <ShareButton id="demo" />
            <a
              href="/diagnostic"
              className="font-semibold rounded cta-button"
              style={{
                background: 'var(--accent)',
                color: 'var(--ink)',
                padding: '12px 24px',
                textDecoration: 'none',
                display: 'inline-block',
              }}
            >
              Start my diagnostic →
            </a>
          </div>
        </div>

        <p className="text-xs text-center mt-8 pb-8" style={{ color: 'var(--text3)' }}>
          Results are reviewed by a human consultant and are for guidance only. Not legal or immigration advice.
        </p>
      </div>
    </div>
  )
}
