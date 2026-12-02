import { expect, test, type Page } from '@playwright/test'
import { landingCopy } from '../lib/landingCopy'
import { translations, LANGS, type Lang } from '../lib/translations'

const LANG_CODES = LANGS.map((l) => l.code)

/** Open a page in a language the way a visitor from an email link would. */
async function open(page: Page, path: string, lang: Lang) {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(`${path}${path.includes('?') ? '&' : '?'}lang=${lang}`)
  return errors
}

/** Nothing may stick out sideways: the commonest mobile break with long German words. */
async function expectNoHorizontalOverflow(page: Page) {
  const overflowing = await page.evaluate(() => {
    const width = document.documentElement.clientWidth
    return [...document.querySelectorAll('body *')]
      .filter((el) => {
        const r = el.getBoundingClientRect()
        return r.width > 0 && r.right > width + 1
      })
      .slice(0, 3)
      .map((el) => `${el.tagName}: ${(el as HTMLElement).innerText?.slice(0, 40)}`)
  })
  expect(overflowing).toEqual([])
}

/** Headings may contain soft hyphens (U+00AD) that the browser does not render. */
const visible = (text: string) => text.replace(/­/g, '')

for (const lang of LANG_CODES) {
  test.describe(`language ${lang}`, () => {
    test('home page', async ({ page }) => {
      const errors = await open(page, '/', lang)
      await expect(page.locator('h1')).toHaveText(visible(landingCopy[lang].hero.title))
      await expect(page.locator('html')).toHaveAttribute('lang', lang)
      await expectNoHorizontalOverflow(page)
      expect(errors).toEqual([])
    })

    test('candidate check, first question', async ({ page }) => {
      const errors = await open(page, '/diagnostic', lang)
      await expect(page.getByText(translations[lang].intake.goalQ)).toBeVisible()
      await expectNoHorizontalOverflow(page)
      expect(errors).toEqual([])
    })

    test('employers page', async ({ page }) => {
      const errors = await open(page, '/employers', lang)
      await expect(page.locator('h1')).toBeVisible()
      await expectNoHorizontalOverflow(page)
      expect(errors).toEqual([])
    })
  })
}

test('switching language in the menu updates the page and survives a reload', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('combobox').first().selectOption('fr')
  await expect(page.locator('h1')).toHaveText(visible(landingCopy.fr.hero.title))
  await page.reload()
  await expect(page.locator('h1')).toHaveText(visible(landingCopy.fr.hero.title))
})

test('an explicit choice beats the ?lang= of the arrival link', async ({ page }) => {
  await page.goto('/?lang=pt')
  await expect(page.locator('h1')).toHaveText(visible(landingCopy.pt.hero.title))
  await page.getByRole('combobox').first().selectOption('de')
  await expect(page.locator('h1')).toHaveText(visible(landingCopy.de.hero.title))
  expect(page.url()).not.toContain('lang=')
})

for (const path of ['/privacy', '/terms', '/admin', '/portal']) {
  test(`${path} renders`, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto(path)
    await expect(page.locator('body')).not.toBeEmpty()
    await expectNoHorizontalOverflow(page)
    expect(errors).toEqual([])
  })
}
