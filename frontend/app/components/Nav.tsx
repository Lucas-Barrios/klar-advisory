'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { useLanguage } from '@/lib/LanguageContext'
import { landingCopy } from '@/lib/landingCopy'
import KlarLogo from '@/components/KlarLogo'
import LanguageToggle from './LanguageToggle'

// Public pages use the light ground; app pages (check, results, portal, admin) sit on the board.
const LIGHT_ROUTES = new Set(['/', '/employers'])

export default function Nav() {
  const pathname = usePathname()
  const { lang } = useLanguage()
  const c = landingCopy[lang].nav
  // The menu belongs to the page it was opened on, so navigating closes it.
  const [openOn, setOpenOn] = useState<string | null>(null)
  const open = openOn === pathname
  const light = LIGHT_ROUTES.has(pathname)
  const onHome = pathname === '/'
  // Company portal and admin are tools, not marketing: logo and language only.
  const toolRoute = pathname.startsWith('/portal') || pathname.startsWith('/admin')
  // No 'start your check' button while you're already doing it.
  const showCta = !toolRoute && !pathname.startsWith('/diagnostic')


  const links = [
    { href: onHome ? '#route' : '/#route', label: c.howItWorks },
    { href: '/employers', label: c.forCompanies },
    { href: onHome ? '#questions' : '/#questions', label: c.questions },
  ]

  return (
    <header
      className={light ? 'k-light' : 'k-dark'}
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 50,
        borderBottom: `1px solid ${light ? 'var(--k-hairline)' : 'var(--k-board-line)'}`,
        fontSize: 17,
      }}
    >
      <div className="mx-auto flex max-w-[1296px] items-center justify-between gap-4 px-4 py-3 md:px-12">
        <Link href="/" aria-label="Klar home" style={{ color: 'inherit', display: 'inline-flex' }}>
          <KlarLogo size="lg" />
        </Link>

        {toolRoute ? (
          <LanguageToggle />
        ) : (
          <>
            <nav aria-label="Main" className="hidden items-center gap-8 lg:flex">
              {links.map((l) => (
                <Link key={l.label} href={l.href} className="font-bold no-underline hover:underline">
                  {l.label}
                </Link>
              ))}
              <LanguageToggle />
              {showCta && (
                <Link href="/diagnostic" className="k-btn k-btn-primary">
                  {c.cta}
                </Link>
              )}
            </nav>

            <div className="flex items-center gap-2 lg:hidden">
              <LanguageToggle />
              <button
                type="button"
                className="k-btn k-btn-secondary"
                style={{ minHeight: 44, padding: '0 14px' }}
                aria-expanded={open}
                aria-controls="mobile-menu"
                onClick={() => setOpenOn(open ? null : pathname)}
              >
                {open ? c.close : c.menu}
              </button>
            </div>
          </>
        )}
      </div>

      {open && !toolRoute && (
        <nav
          id="mobile-menu"
          aria-label="Mobile"
          className="flex flex-col gap-1 px-4 pb-5 lg:hidden"
          style={{
            borderTop: `1px solid ${light ? 'var(--k-hairline)' : 'var(--k-board-line)'}`,
          }}
        >
          {links.map((l) => (
            <Link
              key={l.label}
              href={l.href}
              onClick={() => setOpenOn(null)}
              className="flex min-h-[48px] items-center font-bold no-underline"
            >
              {l.label}
            </Link>
          ))}
          {showCta && (
            <Link href="/diagnostic" onClick={() => setOpenOn(null)} className="k-btn k-btn-primary mt-2">
              {c.cta}
            </Link>
          )}
        </nav>
      )}
    </header>
  )
}
