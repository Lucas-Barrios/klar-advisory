import type { Lang } from './translations'

/** Occupation names in French and Portuguese. English and Spanish come from the
 *  trades table (label_en, label_es); German uses the official Beruf name. */
const LABELS: Record<'fr' | 'pt', Record<string, string>> = {
  fr: {
    hotelfachmann: 'Spécialiste en hôtellerie',
    koch: 'Cuisinier / cuisinière',
    restaurantfachmann: 'Spécialiste restauration et événements',
    anlagenmechaniker_shk: 'Technicien plomberie, chauffage et climatisation',
    elektroniker: 'Technicien en électronique',
    mechatroniker: 'Technicien en mécatronique',
    kfz_mechatroniker: 'Mécatronicien automobile',
    fachkraft_lagerlogistik: 'Spécialiste en logistique d’entrepôt',
    berufskraftfahrer: 'Conducteur professionnel',
    pflegefachmann: 'Professionnel des soins infirmiers',
  },
  pt: {
    hotelfachmann: 'Especialista em hotelaria',
    koch: 'Cozinheiro(a)',
    restaurantfachmann: 'Especialista em restaurantes e eventos',
    anlagenmechaniker_shk: 'Técnico(a) em hidráulica, aquecimento e climatização',
    elektroniker: 'Técnico(a) em eletrônica',
    mechatroniker: 'Técnico(a) em mecatrônica',
    kfz_mechatroniker: 'Mecatrônico(a) automotivo(a)',
    fachkraft_lagerlogistik: 'Especialista em logística de armazém',
    berufskraftfahrer: 'Motorista profissional',
    pflegefachmann: 'Profissional de enfermagem',
  },
}

type TradeLike = { slug: string; beruf: string; label_en: string; label_es: string }

export function tradeLabel(trade: TradeLike, lang: Lang): string {
  if (lang === 'es') return trade.label_es
  if (lang === 'de') return trade.beruf
  if (lang === 'fr' || lang === 'pt') return LABELS[lang][trade.slug] ?? trade.label_en
  return trade.label_en
}

/** Make it in Germany language versions we link to. */
export function makeItInGermanyUrl(lang: Lang): string {
  const supported: Partial<Record<Lang, string>> = { de: 'de', es: 'es', fr: 'fr' }
  return `https://www.make-it-in-germany.com/${supported[lang] ?? 'en'}/`
}
