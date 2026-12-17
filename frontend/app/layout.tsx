import type { Metadata } from 'next'
import { Atkinson_Hyperlegible_Next, Big_Shoulders } from 'next/font/google'
import './globals.css'
import { LanguageProvider } from '@/lib/LanguageContext'
import Nav from '@/components/Nav'
import BackendWarmup from '@/components/BackendWarmup'

// Display: signage face for headlines and the arrivals board (opsz 72 = display cut).
const display = Big_Shoulders({
  subsets: ['latin', 'latin-ext'],
  axes: ['opsz'],
  variable: '--font-display',
})

// Text: designed for low-vision legibility; many readers are in a second language.
const text = Atkinson_Hyperlegible_Next({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-text',
})

const description =
  'From anywhere to a training contract in Germany. A free, human-reviewed readiness check for candidates from any country, and reviewed Ausbildung candidates for German training companies.'

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_BASE_URL ?? 'http://localhost:3000'),
  title: 'Klar: from anywhere to a training contract in Germany',
  description,
  openGraph: {
    title: 'Klar: from anywhere to a training contract in Germany',
    description,
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Klar: from anywhere to a training contract in Germany',
    description,
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={`${display.variable} ${text.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col" style={{ background: 'var(--bg)', color: 'var(--text)' }}>
        <LanguageProvider>
          <BackendWarmup />
          <Nav />
          <main className="flex-1">{children}</main>
        </LanguageProvider>
      </body>
    </html>
  )
}
