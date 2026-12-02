'use client'
import Link from 'next/link'
import { useLanguage } from '@/lib/LanguageContext'
import { landingCopy } from '@/lib/landingCopy'
import KlarLogo from '@/components/KlarLogo'

export default function SiteFooter() {
  const { lang } = useLanguage()
  const c = landingCopy[lang]
  return (
    <footer className="k-light px-4 py-10 md:px-12" style={{ fontSize: 16, borderTop: '1px solid var(--k-hairline)' }}>
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-6">
        <KlarLogo size="lg" />
        <nav aria-label="Footer" className="flex flex-wrap gap-6">
          <Link className="k-link" href="/#route">
            {c.nav.howItWorks}
          </Link>
          <Link className="k-link" href="/employers">
            {c.nav.forCompanies}
          </Link>
          <Link className="k-link" href="/portal">
            {c.footer.portal}
          </Link>
          <Link className="k-link" href="/privacy">
            {c.footer.privacy}
          </Link>
          <Link className="k-link" href="/terms">
            {c.footer.terms}
          </Link>
        </nav>
        <p className="k-muted m-0 basis-full" style={{ maxWidth: '52em' }}>
          {c.footer.note}
        </p>
      </div>
    </footer>
  )
}
