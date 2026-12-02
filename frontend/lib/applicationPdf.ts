// Application PDF builder — CV (Lebenslauf) + cover letter (Anschreiben, DIN 5008).
// Text-based jsPDF output (no rasterization) so the documents stay ATS-parseable.
import type { jsPDF } from 'jspdf'

// ─── Types ────────────────────────────────────────────────────────────────────

export type CVEntry = { zeitraum: string; beschreibung: string }
export type SprachEntry = { sprache: string; niveau: string }
export type CVData = {
  profil: string
  ausbildung: CVEntry[]
  berufserfahrung: CVEntry[]
  sprachkenntnisse: SprachEntry[]
  kompetenzen: string[]
}

export type PdfLang = 'de' | 'en' | 'es' | 'fr' | 'pt'

export type ApplicationPdfInput = {
  cv: CVData
  letter: string
  lang: PdfLang
  /** Placeholder inner-text → user-provided value, as collected by the fact editor. */
  facts: Record<string, string>
}

/** Thrown when the documents still contain unfilled [placeholder] tokens.
 *  Placeholders indicate incomplete data — the download must be blocked,
 *  same rule as the UI lock. */
export class PlaceholderError extends Error {
  remaining: string[]
  constructor(remaining: string[]) {
    super(`Documents still contain unfilled placeholders: ${remaining.join(', ')}`)
    this.name = 'PlaceholderError'
    this.remaining = remaining
  }
}

// ─── Localization ─────────────────────────────────────────────────────────────

const L10N: Record<
  PdfLang,
  {
    cvTitle: string
    personal: string
    profile: string
    experience: string
    education: string
    languages: string
    skills: string
    signature: string
    addressLabel: string
    phoneLabel: string
    emailLabel: string
    subjectPrefix: string
    subjectFallback: string
    salutation: string
    closing: string
  }
> = {
  de: {
    cvTitle: 'Lebenslauf',
    personal: 'Persönliche Daten',
    profile: 'Profil',
    experience: 'Berufserfahrung',
    education: 'Ausbildung',
    languages: 'Sprachkenntnisse',
    skills: 'Kompetenzen',
    signature: 'Unterschrift',
    addressLabel: 'Anschrift',
    phoneLabel: 'Telefon',
    emailLabel: 'E-Mail',
    subjectPrefix: 'Bewerbung als',
    subjectFallback: 'Bewerbung',
    salutation: 'Sehr geehrte Damen und Herren,',
    closing: 'Mit freundlichen Grüßen',
  },
  en: {
    cvTitle: 'Curriculum Vitae',
    personal: 'Personal Details',
    profile: 'Profile',
    experience: 'Work Experience',
    education: 'Education',
    languages: 'Languages',
    skills: 'Skills',
    signature: 'Signature',
    addressLabel: 'Address',
    phoneLabel: 'Phone',
    emailLabel: 'Email',
    subjectPrefix: 'Application for the position of',
    subjectFallback: 'Job Application',
    salutation: 'Dear Sir or Madam,',
    closing: 'Yours sincerely',
  },
  es: {
    cvTitle: 'Currículum Vitae',
    personal: 'Datos personales',
    profile: 'Perfil',
    experience: 'Experiencia profesional',
    education: 'Formación',
    languages: 'Idiomas',
    skills: 'Competencias',
    signature: 'Firma',
    addressLabel: 'Dirección',
    phoneLabel: 'Teléfono',
    emailLabel: 'Correo electrónico',
    subjectPrefix: 'Candidatura al puesto de',
    subjectFallback: 'Candidatura',
    salutation: 'Estimados señores:',
    closing: 'Atentamente',
  },
  fr: {
    cvTitle: 'Curriculum vitae',
    personal: 'Informations personnelles',
    profile: 'Profil',
    experience: 'Expérience professionnelle',
    education: 'Formation',
    languages: 'Langues',
    skills: 'Compétences',
    signature: 'Signature',
    addressLabel: 'Adresse',
    phoneLabel: 'Téléphone',
    emailLabel: 'E-mail',
    subjectPrefix: 'Candidature au poste de',
    subjectFallback: 'Candidature',
    salutation: 'Madame, Monsieur,',
    closing: 'Veuillez agréer mes salutations distinguées.',
  },
  pt: {
    cvTitle: 'Currículo',
    personal: 'Dados pessoais',
    profile: 'Perfil',
    experience: 'Experiência profissional',
    education: 'Formação',
    languages: 'Idiomas',
    skills: 'Competências',
    signature: 'Assinatura',
    addressLabel: 'Endereço',
    phoneLabel: 'Telefone',
    emailLabel: 'E-mail',
    subjectPrefix: 'Candidatura para a vaga de',
    subjectFallback: 'Candidatura',
    salutation: 'Prezados senhores,',
    closing: 'Atenciosamente,',
  },
}

function formatDate(lang: PdfLang, date: Date): string {
  if (lang === 'de') {
    return date.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })
  }
  const locale = { es: 'es-ES', fr: 'fr-FR', pt: 'pt-BR', en: 'en-GB' }[lang]
  return date.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' })
}

// ─── Text normalization ───────────────────────────────────────────────────────

const PLACEHOLDER_RE = /\[([^\]]+)\]/g
// Non-global twin for .test() — a /g regex is stateful across .test() calls.
const HAS_PLACEHOLDER_RE = /\[[^\]]+\]/
const NBSP = ' '
const NBSP_RE = / /g
// Regular whitespace only — must NOT match NBSP, which we use as non-breaking glue.
const WS_RE = /[ \t\r\n\f\v]+/g

// Tokens the UI intentionally leaves unfilled because the PDF renders them
// structurally (signature line, date line). They are stripped, never printed.
const STRUCTURAL_TOKENS = ['Unterschrift', 'Ihr vollständiger Name', 'Ort', 'Datum']

/** Collapse whitespace and repair fused punctuation ("IT-Bereich.Er" → "IT-Bereich. Er"). */
export function normalizeInline(raw: string): string {
  return raw
    .replace(WS_RE, ' ')
    .replace(/([a-zäöüß0-9])([.!?])(?=[A-ZÄÖÜ])/g, '$1$2 ')
    .replace(/([,;])(?=[A-Za-zÄÖÜäöüß])/g, '$1 ')
    .trim()
}

function cleanupArtifacts(s: string): string {
  return s
    .replace(/[ \t]+([.,;:!?])/g, '$1')
    .replace(/\(\s*\)/g, '')
    .replace(/ {2,}/g, ' ')
    .trim()
}

/** Split raw text into normalized paragraphs. Blank lines separate paragraphs;
 *  if there are none, single newlines do. */
export function toParagraphs(raw: string): string[] {
  const text = raw.replace(/\r\n?/g, '\n')
  const chunks = /\n[ \t]*\n/.test(text) ? text.split(/\n[ \t]*\n+/) : text.split(/\n+/)
  return chunks
    .map(normalizeInline)
    .map(cleanupArtifacts)
    .filter((p) => p.length > 0)
}

/** Short inserted values get non-breaking spaces so they never wrap mid-value
 *  ("Janischweg 16" stays on one line). */
function protectValue(value: string): string {
  const clean = normalizeInline(value)
  return clean.length <= 40 ? clean.replace(/ /g, NBSP) : clean
}

function fillPlaceholders(text: string, facts: Record<string, string>): string {
  return text.replace(PLACEHOLDER_RE, (match, inner: string) => {
    const value = facts[inner]?.trim()
    if (value) return protectValue(value)
    if (STRUCTURAL_TOKENS.includes(inner)) return ''
    return match
  })
}

function fact(facts: Record<string, string>, ...keys: string[]): string | undefined {
  for (const key of keys) {
    const value = facts[key]?.trim()
    if (value) return normalizeInline(value)
  }
  return undefined
}

// ─── Letter parsing (dedup subject / salutation / closing) ────────────────────

const CLOSING_PHRASES = [
  'mit freundlichen grüßen',
  'mit besten grüßen',
  'freundliche grüße',
  'viele grüße',
  'beste grüße',
  'herzliche grüße',
  'yours sincerely',
  'yours faithfully',
  'sincerely yours',
  'sincerely',
  'kind regards',
  'best regards',
  'warm regards',
  'atentamente',
  'cordialmente',
  'reciba un cordial saludo',
  'un cordial saludo',
  'saludos cordiales',
]
const CLOSING_ONLY_RE = new RegExp(`^(?:${CLOSING_PHRASES.join('|')})[,.]?$`, 'i')
const CLOSING_START_RE = new RegExp(`\\b(${CLOSING_PHRASES.join('|')})\\b`, 'i')
const SALUTATION_RE = /^(sehr geehrte|liebe\s|lieber\s|dear\s|estimad|muy señor|apreciad)/i
const SALUTATION_INLINE_RE = /^((?:sehr geehrte[^,]{0,60}|dear[^,]{0,60}|estimad[^:,]{0,60})[,:])\s+(?=\S)/i
const SUBJECT_RE = /^(?:betreff:?\s*)?(bewerbung|application|candidatura|postulación|solicitud)\b/i

type ParsedLetter = {
  subject?: string
  salutation?: string
  paragraphs: string[]
  signatureName?: string
}

function isNameLike(s: string): boolean {
  return s.length <= 60 && s.split(' ').length <= 6 && !/[.!?,;:]$/.test(s)
}

export function parseLetter(raw: string): ParsedLetter {
  const paragraphs = toParagraphs(raw)
  let subject: string | undefined
  let salutation: string | undefined
  let signatureName: string | undefined

  // Generated letters often embed their own DIN header (sender contact lines,
  // recipient block, city/date) ahead of the subject. Those blocks are rendered
  // structurally from the collected facts, so everything before the first
  // subject/salutation is dropped — EXCEPT paragraphs still carrying [tokens],
  // which must survive into the text so the placeholder guard reports them.
  const anchor = paragraphs.findIndex(
    (p, i) =>
      i < 10 &&
      ((p.length < 130 && SUBJECT_RE.test(p)) ||
        (p.length < 90 && SALUTATION_RE.test(p)) ||
        SALUTATION_INLINE_RE.test(p)),
  )
  if (anchor > 0) {
    const unfilled = paragraphs.slice(0, anchor).filter((p) => HAS_PLACEHOLDER_RE.test(p))
    paragraphs.splice(0, anchor, ...unfilled)
  }

  // Subject: an explicit first "Bewerbung als …" / "Betreff: …" line
  if (paragraphs.length && paragraphs[0].length < 130 && SUBJECT_RE.test(paragraphs[0])) {
    subject = paragraphs.shift()!.replace(/^betreff:?\s*/i, '')
  }

  // Salutation as its own paragraph …
  if (paragraphs.length && paragraphs[0].length < 90 && SALUTATION_RE.test(paragraphs[0])) {
    salutation = paragraphs.shift()
  } else if (paragraphs.length) {
    // … or fused to the start of the first body paragraph
    const m = paragraphs[0].match(SALUTATION_INLINE_RE)
    if (m) {
      salutation = m[1]
      paragraphs[0] = paragraphs[0].slice(m[0].length).trim()
    }
  }

  // Strip trailing closing + signature name so the layout renders exactly one closing.
  while (paragraphs.length) {
    const last = paragraphs[paragraphs.length - 1]
    if (CLOSING_ONLY_RE.test(last)) {
      paragraphs.pop()
      continue
    }
    const prev = paragraphs[paragraphs.length - 2]
    if (prev !== undefined && CLOSING_ONLY_RE.test(prev) && isNameLike(last)) {
      signatureName = paragraphs.pop()
      continue
    }
    // Closing fused into the final paragraph ("… freue mich. Mit freundlichen Grüßen Max …")
    const m = last.match(CLOSING_START_RE)
    if (m && m.index !== undefined) {
      const before = last.slice(0, m.index).trim().replace(/[,;]$/, '')
      const after = last
        .slice(m.index + m[1].length)
        .replace(/^[,.\s]+/, '')
        .trim()
      if (after && isNameLike(after) && !signatureName) signatureName = after
      if (before) paragraphs[paragraphs.length - 1] = before
      else paragraphs.pop()
    }
    break
  }

  return { subject, salutation, paragraphs, signatureName }
}

// ─── Content preparation ──────────────────────────────────────────────────────

type Person = {
  name?: string
  street?: string
  postalCity?: string
  phone?: string
  email?: string
  city?: string
}

type PreparedContent = {
  person: Person
  company?: string
  companyAddress?: string
  profilParas: string[]
  berufserfahrung: CVEntry[]
  ausbildung: CVEntry[]
  sprachkenntnisse: SprachEntry[]
  kompetenzen: string[]
  subject: string
  salutation: string
  letterParas: string[]
  signatureName?: string
  dateStr: string
}

function prepareContent(input: ApplicationPdfInput): PreparedContent {
  const { cv, letter, lang, facts } = input
  const t = L10N[lang]
  const fill = (s: string) => cleanupArtifacts(normalizeInline(fillPlaceholders(s ?? '', facts)))

  const person: Person = {
    name: fact(facts, 'Ihr Name', 'Ihr vollständiger Name', 'Name', 'Vollständiger Name'),
    street: fact(facts, 'Ihre Adresse', 'Adresse', 'Straße und Hausnummer', 'Straße'),
    postalCity: fact(facts, 'PLZ, Ort', 'PLZ Ort', 'PLZ und Ort'),
    phone: fact(facts, 'Ihre Telefonnummer', 'Telefon', 'Telefonnummer'),
    email: fact(facts, 'E-Mail', 'Email', 'E-Mail-Adresse', 'Ihre E-Mail'),
  }
  person.city = fact(facts, 'Ort') ?? person.postalCity?.replace(/^\d{3,5}\s*/, '')

  const parsed = parseLetter(fillPlaceholders(letter ?? '', facts))
  const position = fact(facts, 'Position', 'Stelle', 'Berufsbezeichnung')

  return {
    person,
    company: fact(facts, 'Unternehmensname', 'Name des Arbeitgebers', 'Arbeitgeber', 'Unternehmen'),
    companyAddress: fact(facts, 'Straße, PLZ Ort', 'Adresse des Unternehmens', 'Anschrift des Unternehmens'),
    profilParas: toParagraphs(fillPlaceholders(cv.profil ?? '', facts)),
    berufserfahrung: (cv.berufserfahrung ?? []).map((e) => ({
      zeitraum: fill(e.zeitraum),
      beschreibung: fill(e.beschreibung),
    })),
    ausbildung: (cv.ausbildung ?? []).map((e) => ({ zeitraum: fill(e.zeitraum), beschreibung: fill(e.beschreibung) })),
    sprachkenntnisse: (cv.sprachkenntnisse ?? []).map((s) => ({ sprache: fill(s.sprache), niveau: fill(s.niveau) })),
    kompetenzen: (cv.kompetenzen ?? []).map(fill).filter(Boolean),
    subject: parsed.subject ?? (position ? `${t.subjectPrefix} ${position}` : t.subjectFallback),
    salutation: parsed.salutation ?? t.salutation,
    letterParas: parsed.paragraphs,
    signatureName: person.name ?? parsed.signatureName,
    dateStr: formatDate(lang, new Date()),
  }
}

// ─── Layout engine ────────────────────────────────────────────────────────────

const PAGE_W = 210
const PAGE_H = 297
// DIN 5008 margins: 25 mm left, 20 mm right
const MARGINS = { left: 25, right: 20, top: 20, bottom: 20 }

type Rgb = [number, number, number]
const DARK: Rgb = [25, 25, 25]
const MID: Rgb = [90, 90, 90]
const LIGHT: Rgb = [165, 165, 165]

type FontStyle = 'normal' | 'bold' | 'italic'
// `leading` is a multiplier over the measured glyph height, not a mm offset.
type TextOpts = { size?: number; style?: FontStyle; color?: Rgb; leading?: number; indent?: number }

const LEADING = 1.45

/** Greedy word-wrap that never breaks inside a word and treats NBSP as glue,
 *  so protected values ("Janischweg 16") stay on one line. */
function wrapText(doc: jsPDF, text: string, maxWidth: number): string[] {
  const words = text.split(' ')
  const lines: string[] = []
  let current = ''
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (!current || doc.getTextWidth(candidate.replace(NBSP_RE, ' ')) <= maxWidth) {
      current = candidate
    } else {
      lines.push(current)
      current = word
    }
  }
  if (current) lines.push(current)
  return lines.map((l) => l.replace(NBSP_RE, ' '))
}

class PageWriter {
  y: number
  /** Every string drawn into the PDF, in draw order — the placeholder guard
   *  scans this, so all text MUST go through `draw()`. */
  constructor(
    private doc: jsPDF,
    private drawn: string[],
  ) {
    this.y = MARGINS.top
  }

  get left() {
    return MARGINS.left
  }
  get right() {
    return PAGE_W - MARGINS.right
  }
  get width() {
    return this.right - this.left
  }

  /** Start a new page if `height` mm no longer fit; fresh top margin on the new page. */
  ensure(height: number) {
    if (this.y + height > PAGE_H - MARGINS.bottom) {
      this.doc.addPage()
      this.y = MARGINS.top
    }
  }

  space(mm: number) {
    this.y += mm
  }

  setFont(size: number, style: FontStyle = 'normal', color: Rgb = DARK) {
    this.doc.setFont('helvetica', style)
    this.doc.setFontSize(size)
    this.doc.setTextColor(color[0], color[1], color[2])
  }

  /** Sole text sink: top-anchored so a block occupies exactly [y, y + advance). */
  private draw(text: string, x: number, align?: 'right') {
    this.drawn.push(text)
    this.doc.text(text, x, this.y, align ? { baseline: 'top', align } : { baseline: 'top' })
  }

  /** Measured advance of one text line at `size` pt — the unit every vertical
   *  offset derives from. Uses the text-dimension API, never a mm constant. */
  lineAdvance(size: number, leading = LEADING): number {
    this.doc.setFontSize(size)
    return this.doc.getTextDimensions('Mg').h * leading
  }

  paragraph(text: string, { size = 10, style = 'normal', color = DARK, leading = LEADING, indent = 0 }: TextOpts = {}) {
    if (!text) return
    this.setFont(size, style, color)
    for (const line of wrapText(this.doc, text, this.width - indent)) {
      const advance = this.doc.getTextDimensions(line).h * leading
      this.ensure(advance)
      this.draw(line, this.left + indent)
      this.y += advance
    }
  }

  lineRight(text: string, { size = 10, style = 'normal', color = DARK, leading = LEADING }: TextOpts = {}) {
    if (!text) return
    this.setFont(size, style, color)
    const clean = text.replace(NBSP_RE, ' ')
    const advance = this.doc.getTextDimensions(clean).h * leading
    this.ensure(advance)
    this.draw(clean, this.right, 'right')
    this.y += advance
  }

  /** Two-column row for the personal-data block: label left, value indented. */
  row(label: string, value: string, labelWidth = 35) {
    this.setFont(9.5, 'normal', DARK)
    const lines = wrapText(this.doc, value, this.width - labelWidth)
    const advance = this.doc.getTextDimensions(value).h * LEADING
    this.ensure(lines.length * advance)
    this.setFont(9.5, 'normal', MID)
    this.draw(label, this.left)
    this.setFont(9.5, 'normal', DARK)
    for (const line of lines) {
      this.draw(line, this.left + labelWidth)
      this.y += advance
    }
  }

  /** Left text plus a second column at `offset` mm, on one measured line. */
  inlinePair(leftText: string, rightText: string, offset: number, size = 10) {
    this.setFont(size, 'normal', DARK)
    const advance = this.doc.getTextDimensions(leftText).h * LEADING
    this.ensure(advance)
    this.draw(leftText, this.left)
    this.setFont(size, 'normal', MID)
    this.draw(rightText, this.left + offset)
    this.y += advance
  }

  rule(weight: number, color: Rgb, width?: number) {
    this.doc.setDrawColor(color[0], color[1], color[2])
    this.doc.setLineWidth(weight)
    this.doc.line(this.left, this.y, width ? this.left + width : this.right, this.y)
  }

  sectionHeader(title: string) {
    this.setFont(9, 'bold', MID)
    const textH = this.doc.getTextDimensions(title).h
    this.ensure(textH * 5)
    this.draw(title.toUpperCase(), this.left)
    this.doc.setDrawColor(LIGHT[0], LIGHT[1], LIGHT[2])
    this.doc.setLineWidth(0.2)
    this.doc.line(this.left, this.y + textH + 1.2, this.right, this.y + textH + 1.2)
    this.y += textH * 2.4
  }
}

// ─── CV page(s) ───────────────────────────────────────────────────────────────

function renderCv(doc: jsPDF, c: PreparedContent, lang: PdfLang, drawn: string[]) {
  const t = L10N[lang]
  const w = new PageWriter(doc, drawn)

  // Header
  if (c.person.name) {
    w.paragraph(c.person.name, { size: 16, style: 'bold', leading: 1.25 })
    w.paragraph(t.cvTitle, { size: 10, color: MID })
  } else {
    w.paragraph(t.cvTitle, { size: 16, style: 'bold', leading: 1.25 })
  }
  w.space(1.5)
  w.rule(0.5, DARK)
  w.space(8)

  // Personal data — only lines the user actually provided; never bracket tokens
  const rows: [string, string][] = []
  const address = [c.person.street, c.person.postalCity].filter(Boolean).join(', ')
  if (address) rows.push([t.addressLabel, address])
  if (c.person.phone) rows.push([t.phoneLabel, c.person.phone])
  if (c.person.email) rows.push([t.emailLabel, c.person.email])
  if (rows.length) {
    w.sectionHeader(t.personal)
    for (const [label, value] of rows) w.row(label, value)
    w.space(5)
  }

  // Profile
  if (c.profilParas.length) {
    w.sectionHeader(t.profile)
    for (const para of c.profilParas) {
      w.paragraph(para, { size: 10, leading: 1.5 })
      w.space(2)
    }
    w.space(3)
  }

  // Experience / education
  const entrySection = (title: string, entries: CVEntry[]) => {
    if (!entries.length) return
    w.sectionHeader(title)
    for (const entry of entries) {
      w.ensure(15)
      w.paragraph(entry.zeitraum, { size: 9.5, style: 'bold' })
      w.paragraph(entry.beschreibung, { size: 10 })
      w.space(3.5)
    }
    w.space(2)
  }
  entrySection(t.experience, c.berufserfahrung)
  entrySection(t.education, c.ausbildung)

  // Languages
  if (c.sprachkenntnisse.length) {
    w.sectionHeader(t.languages)
    for (const s of c.sprachkenntnisse) {
      w.inlinePair(s.sprache, s.niveau, 55)
    }
    w.space(4)
  }

  // Skills
  if (c.kompetenzen.length) {
    w.sectionHeader(t.skills)
    w.paragraph(c.kompetenzen.join(' · '), { size: 10, leading: 1.5 })
    w.space(4)
  }

  // Signature block (kept together on one page)
  w.ensure(42)
  w.space(10)
  const cityDate = c.person.city ? `${c.person.city}, ${c.dateStr}` : c.dateStr
  w.paragraph(cityDate, { size: 10 })
  w.space(16)
  w.rule(0.3, MID, 60)
  w.space(4.5)
  if (c.person.name) {
    w.paragraph(c.person.name, { size: 9, color: MID, leading: 1.3 })
  } else {
    w.paragraph(`(${t.signature})`, { size: 8.5, style: 'italic', color: MID, leading: 1.3 })
  }
}

// ─── Cover letter page(s), DIN 5008 ──────────────────────────────────────────

function renderLetter(doc: jsPDF, c: PreparedContent, lang: PdfLang, drawn: string[]) {
  const t = L10N[lang]
  const w = new PageWriter(doc, drawn)

  // Strictly sequential layout: w.y only ever advances by measured text heights
  // (text-dimension API) or by blank lines expressed in those same units, so each
  // block starts exactly where the previous block's rendered extent ended and no
  // two blocks can share a y-range.
  const BODY = { size: 10.5, leading: 1.5 } as const
  const bodyLine = w.lineAdvance(BODY.size, BODY.leading)
  const senderLine = w.lineAdvance(9, 1.4)

  // Sender block, top-left
  const senderLines = [c.person.name, c.person.street, c.person.postalCity, c.person.phone, c.person.email].filter(
    (l): l is string => Boolean(l),
  )
  for (const line of senderLines) {
    w.paragraph(line, { size: 9, color: MID, leading: 1.4 })
  }
  if (senderLines.length) w.space(senderLine)

  // Date, right-aligned — starts below the sender block, never beside it
  const dateLine = c.person.city ? `${c.person.city}, ${c.dateStr}` : c.dateStr
  w.lineRight(dateLine, { size: 10, leading: 1.5 })
  w.space(bodyLine * 1.5)

  // Recipient block — only if we actually know the recipient
  const recipientLines = [c.company, c.companyAddress].filter((l): l is string => Boolean(l))
  for (const line of recipientLines) {
    w.paragraph(line, { size: 10, leading: 1.5 })
  }
  if (recipientLines.length) w.space(bodyLine * 2)

  // Subject — bold, no "Betreff:" label per DIN 5008
  w.paragraph(c.subject, { ...BODY, style: 'bold' })
  w.space(bodyLine * 1.5)

  // Salutation
  w.paragraph(c.salutation, BODY)
  w.space(bodyLine)

  // Body — one blank line between paragraphs
  c.letterParas.forEach((para, i) => {
    w.paragraph(para, BODY)
    if (i < c.letterParas.length - 1) w.space(bodyLine)
  })

  // Exactly one closing, kept together with the signature area
  w.space(bodyLine)
  w.ensure(bodyLine * 6)
  w.paragraph(t.closing, BODY)
  w.space(bodyLine * 3)
  if (c.signatureName) {
    w.paragraph(c.signatureName, BODY)
  }
}

// ─── Public API ───────────────────────────────────────────────────────────────

export async function buildApplicationPdf(input: ApplicationPdfInput): Promise<jsPDF> {
  const content = prepareContent(input)

  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })

  // Every string that reaches the PDF is collected here (PageWriter.draw is the
  // sole text sink), so the placeholder guard below scans the FULL final text
  // of both documents — not a hand-maintained field list.
  const drawn: string[] = []
  renderCv(doc, content, input.lang, drawn)
  // Hard separation: the letter always starts on a fresh page with fresh margins.
  doc.addPage()
  renderLetter(doc, content, input.lang, drawn)

  const remaining = new Set<string>()
  for (const m of drawn.join('\n').matchAll(PLACEHOLDER_RE)) remaining.add(`[${m[1]}]`)
  if (remaining.size > 0) throw new PlaceholderError([...remaining])

  return doc
}

export async function downloadApplicationPdf(input: ApplicationPdfInput, filename: string): Promise<void> {
  const doc = await buildApplicationPdf(input)
  doc.save(filename)
}
