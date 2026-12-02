// Copy for the public pages (home, employers) and the site shell.
// Candidates read English, German, Spanish, French or Portuguese.
// The company parts are German in `de` and English elsewhere.
import type { Lang } from './translations'

/** 30-minute Cal Video call for training companies. */
export const PILOT_CALL_URL = process.env.NEXT_PUBLIC_PILOT_CALL_URL ?? 'https://cal.com/lucas-barrios/klar-pilot-call'

type Stop = { name: string; who: string; pays: string; text: string; fee?: boolean }
type Faq = { q: string; a: string }

const en = {
  nav: {
    howItWorks: 'How it works',
    forCompanies: 'For companies',
    questions: 'Questions',
    cta: 'Start your free check',
    menu: 'Menu',
    close: 'Close',
    language: 'Language',
  },
  hero: {
    title: 'From anywhere to a training contract in Germany.',
    lead: 'Klar checks where you stand, shows you every stop on the way, and introduces you to German companies that will train and pay you. Candidates never pay. Companies pay only when a trainee signs, starts and stays.',
    cta: 'Start your free check',
    company: 'I train apprentices',
    demo: 'See an example result',
  },
  board: {
    title: 'Arrivals',
    from: 'From',
    to: 'To',
    training: 'Training',
    status: 'Status',
    pause: 'Pause board',
    resume: 'Resume board',
    tableLabel: 'Example candidate routes',
    footnote: 'Example routes, not real people. Candidates stay anonymous until they agree to meet a company.',
    stages: ['Reviewed', 'Shortlisted', 'Interview', 'Contract signed', 'Visa granted', 'Arrived', 'Probation passed'],
  },
  route: {
    title: 'Eight stops from first check to staying on.',
    intro: 'Pick a stop to see who acts there and who pays. For candidates the answer is always nothing.',
    whoActs: 'Who acts',
    whoPays: 'Who pays here',
    companyFee: 'Company fee',
    stop: 'Stop',
    stops: [
      {
        name: 'Free check',
        who: 'You',
        pays: 'Nobody. It is free.',
        text: 'Answer a few questions about your German, school, field and timing. It takes about 3 minutes.',
      },
      {
        name: 'Human review',
        who: 'A Klar consultant',
        pays: 'Nobody',
        text: 'A consultant reads your score and month-by-month plan before you see it, and fixes anything that does not fit your situation.',
      },
      {
        name: 'Shortlist',
        who: 'A Klar consultant',
        pays: 'Nobody',
        text: 'If you said yes to introductions, we propose you for places that match your German level, field and start date. The company sees your first name, never your email.',
      },
      {
        name: 'Interview',
        who: 'You and the company, arranged by Klar',
        pays: 'Nobody',
        text: 'We set up a video interview across time zones and help you prepare.',
      },
      {
        name: 'Contract',
        who: 'You and the company',
        pays: 'The company, first fee',
        fee: true,
        text: 'You sign a training contract (Ausbildungsvertrag) with the company. You never pay Klar.',
      },
      {
        name: 'Visa',
        who: 'You, the embassy and the immigration office',
        pays: 'Visa fees go to the authorities, never to Klar',
        text: 'You apply with your contract. We track documents and dates with you; the authorities decide.',
      },
      {
        name: 'Day one',
        who: 'You and the company',
        pays: 'The company, second fee',
        fee: true,
        text: 'You arrive and start: paid training at the company and classes at vocational school.',
      },
      {
        name: 'Probation',
        who: 'You and the company',
        pays: 'The company, third fee',
        fee: true,
        text: 'The first months are probation. We stay in touch with both sides so the place stays filled.',
      },
    ] as Stop[],
  },
  tickets: {
    title: 'Two tickets, one route.',
    candKicker: 'For candidates, from any country',
    candTitle: 'Free. Every stop.',
    candItems: [
      'Readiness check and a month-by-month plan, read by a person',
      'German CV and cover letter (Lebenslauf, Anschreiben)',
      'Introductions to companies, only if you say yes',
      'Interview, contract and visa steps tracked with you',
    ],
    candLegal:
      'Under German law (§ 296a SGB III), fees for apprenticeship placement can only be charged to employers. If anyone asks you to pay for a Klar introduction, don’t.',
    compKicker: 'For training companies in Germany',
    compTitle: 'Pay at three stops.',
    compItems: ['When the training contract is signed', 'When your trainee starts', 'When probation is passed'],
    compNote:
      'No retainer. You only meet candidates a consultant has reviewed, who chose your field and meet your German requirement. Pilot pricing on request.',
    compCta: 'Book a pilot call',
  },
  privacy: {
    title: 'A person decides. You stay in control.',
    p1: 'Software sorts by German level, field and start date. A consultant reads every result and chooses who to introduce. Nobody is shortlisted by an algorithm alone.',
    p2: 'Say yes to introductions in the check, and change your mind any time from your results page. Withdrawing stops every introduction that hasn’t reached a contract.',
    sees: 'What a company sees',
    example: 'Ana, Philippines',
    rows: [
      ['German', 'B1, in a course'],
      ['Field', 'Hotels and gastronomy'],
      ['Readiness', '78, reviewed'],
      ['Can start', 'Within a year'],
    ],
    stays: 'What stays with Klar',
    staysItems: ['Surname', 'Email and phone', 'Passport details', 'Savings and finances', 'Notes from your review'],
  },
  who: {
    title: 'Open to people from every country.',
    intro:
      'Where you come from doesn’t change the route. What matters is what German training companies ask for. The check tells you which of these you already have and what to do about the rest.',
    items: [
      { t: '18 or older', d: 'Most training starts in August or September.' },
      { t: 'Secondary school finished', d: 'Your school-leaving certificate, translated.' },
      { t: 'German at A2, working towards B1', d: 'Most companies want B1 by your first day.' },
      { t: 'Ready within 6 to 24 months', d: 'Language, contract and visa take time. The plan shows how much.' },
    ],
    langs: 'The check is available in English, German, Spanish, French and Portuguese.',
  },
  faq: {
    title: 'Questions',
    items: [
      {
        q: 'Do I have to pay anything?',
        a: 'No. The check, the review, your documents and introductions are free. Companies pay Klar when they hire. Fees for apprenticeship placement can only be charged to employers under German law.',
      },
      {
        q: 'Which countries can I apply from?',
        a: 'Any. If you are not an EU citizen you will need a visa for training. The check tells you which one and what it requires.',
      },
      {
        q: 'What German level do I need?',
        a: 'You can join the employer pool at A2 while you study. Most companies ask for B1 by your first day; the plan shows how long that may take you.',
      },
      {
        q: 'What is an Ausbildung?',
        a: 'Paid vocational training, usually two to three and a half years. You work at the company and learn at a vocational school, and you earn a monthly training salary from the start.',
      },
      {
        q: 'Who sees my information?',
        a: 'Only Klar, until you say yes to introductions. Then a company sees a profile without your surname, email, phone or finances. You can withdraw at any time.',
      },
      {
        q: 'We are a company. When do we pay?',
        a: 'At three stops: training contract signed, trainee started, probation passed. Nothing before a contract, and no retainer.',
      },
    ] as Faq[],
  },
  pilot: {
    title: 'Places to fill this year?',
    intro:
      'Tell us about your training places. We reply by email with how the pilot works for your field and region, and when we could share first reviewed candidates.',
    company: 'Company',
    name: 'Your name',
    email: 'Work email',
    field: 'Field',
    fields: [
      ['hospitality', 'Hotels and gastronomy'],
      ['trades', 'Skilled trades'],
      ['logistics', 'Logistics'],
      ['care', 'Care'],
      ['other', 'Something else'],
    ],
    places: 'Places to fill',
    placesOptions: [
      ['1', '1'],
      ['2-5', '2 to 5'],
      ['6+', '6 or more'],
    ],
    submit: 'Send my places',
    callLead: 'Rather talk it through?',
    callCta: 'Book a 30-minute video call',
    errCompany: 'Enter your company name.',
    errName: 'Enter your name so we know who to reply to.',
    errEmail: 'Enter an email address with an @, like name@company.de',
    successTitle: 'Email ready to send.',
    successBody:
      'Your email app opened with your request to {to}. Send it and we’ll reply to {email} about the pilot for {company}.',
    successFallback: 'Nothing opened? Write to {to} directly.',
    successCall: 'Want to talk sooner? Book a 30-minute video call.',
  },
  footer: {
    note: 'Klar is not a law firm and does not give legal advice. Visa decisions are made by German missions abroad and the immigration authorities.',
    privacy: 'Privacy',
    terms: 'Terms',
    portal: 'Company portal',
  },
}

export type LandingCopy = typeof en

const es: LandingCopy = {
  nav: {
    howItWorks: 'Cómo funciona',
    forCompanies: 'Para empresas',
    questions: 'Preguntas',
    cta: 'Haz tu evaluación gratis',
    menu: 'Menú',
    close: 'Cerrar',
    language: 'Idioma',
  },
  hero: {
    title: 'Desde cualquier país a un contrato de formación en Alemania.',
    lead: 'Klar revisa dónde estás, te muestra cada parada del camino y te presenta a empresas alemanas que te forman y te pagan. Los candidatos nunca pagan. Las empresas pagan solo cuando el aprendiz firma, empieza y se queda.',
    cta: 'Haz tu evaluación gratis',
    company: 'Formo aprendices',
    demo: 'Ver un resultado de ejemplo',
  },
  board: {
    title: 'Llegadas',
    from: 'Desde',
    to: 'Hacia',
    training: 'Formación',
    status: 'Estado',
    pause: 'Pausar tablero',
    resume: 'Reanudar tablero',
    tableLabel: 'Rutas de ejemplo de candidatos',
    footnote:
      'Rutas de ejemplo, no personas reales. Los candidatos siguen anónimos hasta que aceptan conocer a una empresa.',
    stages: [
      'Revisado',
      'Preseleccionado',
      'Entrevista',
      'Contrato firmado',
      'Visa otorgada',
      'En Alemania',
      'Prueba superada',
    ],
  },
  route: {
    title: 'Ocho paradas, de la primera evaluación a quedarte.',
    intro: 'Elige una parada para ver quién actúa y quién paga. Para los candidatos la respuesta siempre es nadie.',
    whoActs: 'Quién actúa',
    whoPays: 'Quién paga aquí',
    companyFee: 'Pago de la empresa',
    stop: 'Parada',
    stops: [
      {
        name: 'Evaluación gratis',
        who: 'Tú',
        pays: 'Nadie. Es gratis.',
        text: 'Responde unas preguntas sobre tu alemán, estudios, área y tiempos. Toma unos 3 minutos.',
      },
      {
        name: 'Revisión humana',
        who: 'Un consultor de Klar',
        pays: 'Nadie',
        text: 'Un consultor lee tu puntaje y tu plan mes a mes antes de que lo veas, y corrige lo que no encaje con tu situación.',
      },
      {
        name: 'Preselección',
        who: 'Un consultor de Klar',
        pays: 'Nadie',
        text: 'Si aceptaste presentaciones, te proponemos para plazas que encajan con tu nivel de alemán, área y fecha de inicio. La empresa ve tu nombre, nunca tu correo.',
      },
      {
        name: 'Entrevista',
        who: 'Tú y la empresa, organizada por Klar',
        pays: 'Nadie',
        text: 'Organizamos una entrevista por video entre husos horarios y te ayudamos a prepararte.',
      },
      {
        name: 'Contrato',
        who: 'Tú y la empresa',
        pays: 'La empresa, primer pago',
        fee: true,
        text: 'Firmas un contrato de formación (Ausbildungsvertrag) con la empresa. Nunca le pagas a Klar.',
      },
      {
        name: 'Visa',
        who: 'Tú, la embajada y la oficina de extranjería',
        pays: 'Las tasas de visa van a las autoridades, nunca a Klar',
        text: 'Solicitas la visa con tu contrato. Seguimos contigo documentos y fechas; las autoridades deciden.',
      },
      {
        name: 'Primer día',
        who: 'Tú y la empresa',
        pays: 'La empresa, segundo pago',
        fee: true,
        text: 'Llegas y empiezas: formación pagada en la empresa y clases en la escuela profesional.',
      },
      {
        name: 'Periodo de prueba',
        who: 'Tú y la empresa',
        pays: 'La empresa, tercer pago',
        fee: true,
        text: 'Los primeros meses son de prueba. Seguimos en contacto con ambas partes para que la plaza siga ocupada.',
      },
    ],
  },
  tickets: {
    title: 'Dos boletos, una ruta.',
    candKicker: 'Para candidatos de cualquier país',
    candTitle: 'Gratis. En cada parada.',
    candItems: [
      'Evaluación y plan mes a mes, revisados por una persona',
      'CV y carta de motivación en alemán (Lebenslauf, Anschreiben)',
      'Presentaciones a empresas, solo si dices que sí',
      'Entrevista, contrato y visa, con seguimiento contigo',
    ],
    candLegal:
      'Según la ley alemana (§ 296a SGB III), los honorarios por colocación en formación solo pueden cobrarse al empleador. Si alguien te pide pagar por una presentación de Klar, no lo hagas.',
    compKicker: 'For training companies in Germany',
    compTitle: 'Pay at three stops.',
    compItems: ['When the training contract is signed', 'When your trainee starts', 'When probation is passed'],
    compNote:
      'No retainer. You only meet candidates a consultant has reviewed, who chose your field and meet your German requirement. Pilot pricing on request.',
    compCta: 'Book a pilot call',
  },
  privacy: {
    title: 'Decide una persona. Tú tienes el control.',
    p1: 'El software ordena por nivel de alemán, área y fecha de inicio. Un consultor lee cada resultado y elige a quién presentar. Nadie es preseleccionado solo por un algoritmo.',
    p2: 'Acepta presentaciones en la evaluación y cambia de opinión cuando quieras desde tu página de resultados. Retirarte detiene toda presentación que no haya llegado a contrato.',
    sees: 'Lo que ve una empresa',
    example: 'Ana, Filipinas',
    rows: [
      ['Alemán', 'B1, en curso'],
      ['Área', 'Hotelería y gastronomía'],
      ['Preparación', '78, revisado'],
      ['Puede empezar', 'En menos de un año'],
    ],
    stays: 'Lo que se queda en Klar',
    staysItems: ['Apellido', 'Correo y teléfono', 'Datos del pasaporte', 'Ahorros y finanzas', 'Notas de tu revisión'],
  },
  who: {
    title: 'Abierto a personas de todos los países.',
    intro:
      'De dónde vienes no cambia la ruta. Lo que importa es lo que piden las empresas formadoras alemanas. La evaluación te dice cuáles de estos ya tienes y qué hacer con el resto.',
    items: [
      { t: '18 años o más', d: 'La mayoría de las formaciones empieza en agosto o septiembre.' },
      { t: 'Secundaria terminada', d: 'Tu certificado de egreso, traducido.' },
      { t: 'Alemán A2, camino a B1', d: 'La mayoría de las empresas pide B1 para tu primer día.' },
      { t: 'Listo en 6 a 24 meses', d: 'Idioma, contrato y visa toman tiempo. El plan muestra cuánto.' },
    ],
    langs: 'La evaluación está en inglés, alemán, español, francés y portugués.',
  },
  faq: {
    title: 'Preguntas',
    items: [
      {
        q: '¿Tengo que pagar algo?',
        a: 'No. La evaluación, la revisión, tus documentos y las presentaciones son gratis. Las empresas le pagan a Klar cuando contratan. Por ley alemana, los honorarios de colocación en formación solo se cobran al empleador.',
      },
      {
        q: '¿Desde qué países puedo aplicar?',
        a: 'Desde cualquiera. Si no eres ciudadano de la UE necesitarás una visa de formación. La evaluación te dice cuál y qué requisitos tiene.',
      },
      {
        q: '¿Qué nivel de alemán necesito?',
        a: 'Puedes entrar al grupo de candidatos con A2 mientras estudias. La mayoría de las empresas pide B1 para tu primer día; el plan muestra cuánto te puede tomar.',
      },
      {
        q: '¿Qué es una Ausbildung?',
        a: 'Formación profesional pagada, normalmente de dos a tres años y medio. Trabajas en la empresa, estudias en una escuela profesional y recibes un salario mensual desde el inicio.',
      },
      {
        q: '¿Quién ve mi información?',
        a: 'Solo Klar, hasta que aceptes presentaciones. Entonces una empresa ve un perfil sin tu apellido, correo, teléfono ni finanzas. Puedes retirarte en cualquier momento.',
      },
      {
        q: 'Somos una empresa. ¿Cuándo pagamos?',
        a: 'En tres paradas: contrato firmado, aprendiz empezó, periodo de prueba superado. Nada antes de un contrato y sin anticipos.',
      },
    ],
  },
  pilot: en.pilot,
  footer: {
    note: 'Klar no es un despacho de abogados y no da asesoría legal. Las decisiones de visa las toman las misiones alemanas en el exterior y las autoridades de extranjería.',
    privacy: 'Privacidad',
    terms: 'Términos',
    portal: 'Portal de empresas',
  },
}

const de: LandingCopy = {
  nav: {
    howItWorks: 'So funktioniert’s',
    forCompanies: 'Für Betriebe',
    questions: 'Fragen',
    cta: 'Kostenlosen Check starten',
    menu: 'Menü',
    close: 'Schließen',
    language: 'Sprache',
  },
  hero: {
    title: 'Von überall zum Ausbildungs\u00ADvertrag in Deutschland.',
    lead: 'Klar prüft, wo du stehst, zeigt dir jede Station auf dem Weg und stellt dich deutschen Betrieben vor, die dich ausbilden und bezahlen. Bewerberinnen und Bewerber zahlen nie. Betriebe zahlen nur, wenn Azubis unterschreiben, anfangen und bleiben.',
    cta: 'Kostenlosen Check starten',
    company: 'Wir bilden aus',
    demo: 'Beispielergebnis ansehen',
  },
  board: {
    title: 'Ankunft',
    from: 'Von',
    to: 'Nach',
    training: 'Ausbildung',
    status: 'Status',
    pause: 'Tafel anhalten',
    resume: 'Tafel fortsetzen',
    tableLabel: 'Beispielwege von Bewerberinnen und Bewerbern',
    footnote:
      'Beispielwege, keine echten Personen. Bewerberinnen und Bewerber bleiben anonym, bis sie einem Kennenlernen zustimmen.',
    stages: [
      'Geprüft',
      'Vorgeschlagen',
      'Gespräch',
      'Unterschrieben',
      'Visum erteilt',
      'Angekommen',
      'Probezeit durch',
    ],
  },
  route: {
    title: 'Acht Stationen vom ersten Check bis zum Bleiben.',
    intro:
      'Wähle eine Station und sieh, wer dort handelt und wer zahlt. Für Bewerberinnen und Bewerber lautet die Antwort immer: niemand.',
    whoActs: 'Wer handelt',
    whoPays: 'Wer hier zahlt',
    companyFee: 'Gebühr für den Betrieb',
    stop: 'Station',
    stops: [
      {
        name: 'Kostenloser Check',
        who: 'Du',
        pays: 'Niemand. Er ist kostenlos.',
        text: 'Beantworte ein paar Fragen zu deinem Deutsch, deiner Schule, deinem Bereich und deinem Zeitplan. Das dauert etwa 3 Minuten.',
      },
      {
        name: 'Prüfung durch einen Menschen',
        who: 'Jemand aus dem Klar-Team',
        pays: 'Niemand',
        text: 'Bevor du dein Ergebnis siehst, liest jemand deine Punktzahl und deinen Monatsplan und korrigiert, was nicht zu deiner Situation passt.',
      },
      {
        name: 'Vorschlag',
        who: 'Jemand aus dem Klar-Team',
        pays: 'Niemand',
        text: 'Wenn du Vorstellungen zugestimmt hast, schlagen wir dich für Plätze vor, die zu deinem Deutschniveau, Bereich und Starttermin passen. Der Betrieb sieht deinen Vornamen, nie deine E-Mail.',
      },
      {
        name: 'Vorstellungsgespräch',
        who: 'Du und der Betrieb, organisiert von Klar',
        pays: 'Niemand',
        text: 'Wir organisieren ein Videogespräch über Zeitzonen hinweg und helfen dir bei der Vorbereitung.',
      },
      {
        name: 'Vertrag',
        who: 'Du und der Betrieb',
        pays: 'Der Betrieb, erste Gebühr',
        fee: true,
        text: 'Du unterschreibst einen Ausbildungsvertrag mit dem Betrieb. Du zahlst Klar nie etwas.',
      },
      {
        name: 'Visum',
        who: 'Du, die Botschaft und die Ausländerbehörde',
        pays: 'Visagebühren gehen an die Behörden, nie an Klar',
        text: 'Du beantragst das Visum mit deinem Vertrag. Wir verfolgen Unterlagen und Termine mit dir; entscheiden tun die Behörden.',
      },
      {
        name: 'Erster Tag',
        who: 'Du und der Betrieb',
        pays: 'Der Betrieb, zweite Gebühr',
        fee: true,
        text: 'Du kommst an und fängst an: bezahlte Ausbildung im Betrieb und Unterricht an der Berufsschule.',
      },
      {
        name: 'Probezeit',
        who: 'Du und der Betrieb',
        pays: 'Der Betrieb, dritte Gebühr',
        fee: true,
        text: 'Die ersten Monate sind Probezeit. Wir bleiben mit beiden Seiten in Kontakt, damit der Platz besetzt bleibt.',
      },
    ],
  },
  tickets: {
    title: 'Zwei Tickets, eine Strecke.',
    candKicker: 'Für Bewerberinnen und Bewerber aus jedem Land',
    candTitle: 'Kostenlos. An jeder Station.',
    candItems: [
      'Readiness-Check und Plan Monat für Monat, von einem Menschen geprüft',
      'Lebenslauf und Anschreiben auf Deutsch',
      'Vorstellung bei Betrieben, nur wenn du zustimmst',
      'Gespräch, Vertrag und Visum gemeinsam im Blick',
    ],
    candLegal:
      'Nach deutschem Recht (§ 296a SGB III) dürfen Vermittlungsgebühren für eine Ausbildung nur Arbeitgebern berechnet werden. Wenn jemand von dir Geld für eine Vorstellung durch Klar verlangt: nicht zahlen.',
    compKicker: 'Für Ausbildungsbetriebe in Deutschland',
    compTitle: 'Zahlen an drei Stationen.',
    compItems: [
      'Wenn der Ausbildungsvertrag unterschrieben ist',
      'Wenn Ihr Azubi anfängt',
      'Wenn die Probezeit bestanden ist',
    ],
    compNote:
      'Keine Grundgebühr. Sie lernen nur Bewerberinnen und Bewerber kennen, die geprüft wurden, Ihren Bereich gewählt haben und Ihre Deutschanforderung erfüllen. Pilotpreise auf Anfrage.',
    compCta: 'Pilotgespräch buchen',
  },
  privacy: {
    title: 'Ein Mensch entscheidet. Du behältst die Kontrolle.',
    p1: 'Software sortiert nach Deutschniveau, Bereich und Starttermin. Ein Mensch liest jedes Ergebnis und entscheidet, wer vorgestellt wird. Niemand wird allein von einem Algorithmus ausgewählt.',
    p2: 'Stimme im Check Vorstellungen zu und ändere deine Meinung jederzeit auf deiner Ergebnisseite. Ein Widerruf stoppt jede Vorstellung, die noch nicht zu einem Vertrag geführt hat.',
    sees: 'Was ein Betrieb sieht',
    example: 'Ana, Philippinen',
    rows: [
      ['Deutsch', 'B1, im Kurs'],
      ['Bereich', 'Hotel und Gastronomie'],
      ['Readiness', '78, geprüft'],
      ['Start möglich', 'Innerhalb eines Jahres'],
    ],
    stays: 'Was bei Klar bleibt',
    staysItems: [
      'Nachname',
      'E-Mail und Telefon',
      'Passdaten',
      'Ersparnisse und Finanzen',
      'Notizen aus deiner Prüfung',
    ],
  },
  who: {
    title: 'Offen für Menschen aus jedem Land.',
    intro:
      'Woher du kommst, ändert den Weg nicht. Entscheidend ist, was deutsche Ausbildungsbetriebe verlangen. Der Check zeigt dir, was du davon schon hast und was du für den Rest tun kannst.',
    items: [
      { t: '18 oder älter', d: 'Die meisten Ausbildungen beginnen im August oder September.' },
      { t: 'Schulabschluss', d: 'Dein Abschlusszeugnis, übersetzt.' },
      { t: 'Deutsch A2, auf dem Weg zu B1', d: 'Die meisten Betriebe wollen B1 ab dem ersten Tag.' },
      { t: 'Bereit in 6 bis 24 Monaten', d: 'Sprache, Vertrag und Visum brauchen Zeit. Der Plan zeigt, wie viel.' },
    ],
    langs: 'Den Check gibt es auf Deutsch, Englisch, Spanisch, Französisch und Portugiesisch.',
  },
  faq: {
    title: 'Fragen',
    items: [
      {
        q: 'Muss ich etwas bezahlen?',
        a: 'Nein. Check, Prüfung, Unterlagen und Vorstellungen sind kostenlos. Betriebe bezahlen Klar, wenn sie einstellen. Nach deutschem Recht dürfen Vermittlungsgebühren für eine Ausbildung nur Arbeitgebern berechnet werden.',
      },
      {
        q: 'Aus welchen Ländern kann ich mich bewerben?',
        a: 'Aus allen. Wenn du keine EU-Staatsangehörigkeit hast, brauchst du ein Visum für die Ausbildung. Der Check zeigt dir, welches und was dafür nötig ist.',
      },
      {
        q: 'Welches Deutschniveau brauche ich?',
        a: 'Mit A2 kannst du während des Lernens in den Pool. Die meisten Betriebe wollen B1 ab dem ersten Tag; der Plan zeigt, wie lange das bei dir dauern kann.',
      },
      {
        q: 'Was ist eine Ausbildung?',
        a: 'Eine bezahlte Berufsausbildung, meist zwei bis dreieinhalb Jahre. Du arbeitest im Betrieb, lernst an der Berufsschule und bekommst von Anfang an eine monatliche Ausbildungsvergütung.',
      },
      {
        q: 'Wer sieht meine Daten?',
        a: 'Nur Klar, bis du Vorstellungen zustimmst. Dann sieht ein Betrieb ein Profil ohne Nachname, E-Mail, Telefon oder Finanzen. Du kannst jederzeit widerrufen.',
      },
      {
        q: 'Wir sind ein Betrieb. Wann zahlen wir?',
        a: 'An drei Stationen: Ausbildungsvertrag unterschrieben, Azubi gestartet, Probezeit bestanden. Nichts vor einem Vertrag und keine Grundgebühr.',
      },
    ],
  },
  pilot: {
    title: 'Dieses Jahr Plätze zu besetzen?',
    intro:
      'Erzählen Sie uns von Ihren Ausbildungsplätzen. Wir antworten per E-Mail, wie der Pilot für Ihren Bereich und Ihre Region funktioniert und wann wir erste geprüfte Bewerberinnen und Bewerber vorstellen könnten.',
    company: 'Betrieb',
    name: 'Ihr Name',
    email: 'Geschäftliche E-Mail',
    field: 'Bereich',
    fields: [
      ['hospitality', 'Hotel und Gastronomie'],
      ['trades', 'Handwerk'],
      ['logistics', 'Logistik'],
      ['care', 'Pflege'],
      ['other', 'Etwas anderes'],
    ],
    places: 'Offene Plätze',
    placesOptions: [
      ['1', '1'],
      ['2-5', '2 bis 5'],
      ['6+', '6 oder mehr'],
    ],
    submit: 'Plätze senden',
    callLead: 'Lieber persönlich besprechen?',
    callCta: '30-minütiges Videogespräch buchen',
    errCompany: 'Geben Sie den Namen Ihres Betriebs ein.',
    errName: 'Geben Sie Ihren Namen ein, damit wir wissen, wem wir antworten.',
    errEmail: 'Geben Sie eine E-Mail-Adresse mit @ ein, z. B. name@betrieb.de',
    successTitle: 'E-Mail ist bereit zum Senden.',
    successBody:
      'Ihr E-Mail-Programm hat sich mit Ihrer Anfrage an {to} geöffnet. Senden Sie sie ab, und wir antworten an {email} zum Pilot für {company}.',
    successFallback: 'Nichts geöffnet? Schreiben Sie direkt an {to}.',
    successCall: 'Lieber früher sprechen? Buchen Sie ein 30-minütiges Videogespräch.',
  },
  footer: {
    note: 'Klar ist keine Anwaltskanzlei und gibt keine Rechtsberatung. Über Visa entscheiden die deutschen Auslandsvertretungen und die Ausländerbehörden.',
    privacy: 'Datenschutz',
    terms: 'AGB',
    portal: 'Portal für Betriebe',
  },
}

const fr: LandingCopy = {
  nav: {
    howItWorks: 'Comment ça marche',
    forCompanies: 'Pour les entreprises',
    questions: 'Questions',
    cta: 'Faire mon test gratuit',
    menu: 'Menu',
    close: 'Fermer',
    language: 'Langue',
  },
  hero: {
    title: 'De n’importe où vers un contrat de formation en Allemagne.',
    lead: 'Klar vérifie où tu en es, te montre chaque étape du parcours et te présente à des entreprises allemandes qui te forment et te paient. Les candidats ne paient jamais. Les entreprises paient seulement quand l’apprenti signe, commence et reste.',
    cta: 'Faire mon test gratuit',
    company: 'Je forme des apprentis',
    demo: 'Voir un exemple de résultat',
  },
  board: {
    title: 'Arrivées',
    from: 'De',
    to: 'Vers',
    training: 'Formation',
    status: 'Statut',
    pause: 'Mettre le tableau en pause',
    resume: 'Relancer le tableau',
    tableLabel: 'Exemples de parcours de candidats',
    footnote:
      'Exemples de parcours, pas de vraies personnes. Les candidats restent anonymes jusqu’à ce qu’ils acceptent de rencontrer une entreprise.',
    stages: ['Vérifié', 'Présélectionné', 'Entretien', 'Contrat signé', 'Visa accordé', 'Arrivé', 'Essai validé'],
  },
  route: {
    title: 'Huit étapes, du premier test jusqu’à rester.',
    intro: 'Choisis une étape pour voir qui agit et qui paie. Pour les candidats, la réponse est toujours : personne.',
    whoActs: 'Qui agit',
    whoPays: 'Qui paie ici',
    companyFee: 'Frais pour l’entreprise',
    stop: 'Étape',
    stops: [
      {
        name: 'Test gratuit',
        who: 'Toi',
        pays: 'Personne. C’est gratuit.',
        text: 'Réponds à quelques questions sur ton allemand, ta scolarité, ton domaine et ton calendrier. Ça prend environ 3 minutes.',
      },
      {
        name: 'Vérification humaine',
        who: 'Une personne de Klar',
        pays: 'Personne',
        text: 'Une personne lit ton score et ton plan mois par mois avant que tu les voies, et corrige ce qui ne correspond pas à ta situation.',
      },
      {
        name: 'Présélection',
        who: 'Une personne de Klar',
        pays: 'Personne',
        text: 'Si tu as accepté les présentations, on te propose pour des places qui correspondent à ton niveau d’allemand, ton domaine et ta date de début. L’entreprise voit ton prénom, jamais ton e-mail.',
      },
      {
        name: 'Entretien',
        who: 'Toi et l’entreprise, organisé par Klar',
        pays: 'Personne',
        text: 'On organise un entretien vidéo malgré le décalage horaire et on t’aide à te préparer.',
      },
      {
        name: 'Contrat',
        who: 'Toi et l’entreprise',
        pays: 'L’entreprise, premier paiement',
        fee: true,
        text: 'Tu signes un contrat de formation (Ausbildungsvertrag) avec l’entreprise. Tu ne paies jamais Klar.',
      },
      {
        name: 'Visa',
        who: 'Toi, l’ambassade et le service des étrangers',
        pays: 'Les frais de visa vont aux autorités, jamais à Klar',
        text: 'Tu demandes le visa avec ton contrat. On suit avec toi les documents et les dates ; les autorités décident.',
      },
      {
        name: 'Premier jour',
        who: 'Toi et l’entreprise',
        pays: 'L’entreprise, deuxième paiement',
        fee: true,
        text: 'Tu arrives et tu commences : formation rémunérée dans l’entreprise et cours à l’école professionnelle.',
      },
      {
        name: 'Période d’essai',
        who: 'Toi et l’entreprise',
        pays: 'L’entreprise, troisième paiement',
        fee: true,
        text: 'Les premiers mois sont une période d’essai. On reste en contact avec les deux côtés pour que la place reste occupée.',
      },
    ],
  },
  tickets: {
    title: 'Deux billets, un trajet.',
    candKicker: 'Pour les candidats de tous les pays',
    candTitle: 'Gratuit. À chaque étape.',
    candItems: [
      'Test et plan mois par mois, lus par une personne',
      'CV et lettre de motivation en allemand (Lebenslauf, Anschreiben)',
      'Présentations aux entreprises, seulement si tu dis oui',
      'Entretien, contrat et visa suivis avec toi',
    ],
    candLegal:
      'Selon la loi allemande (§ 296a SGB III), les frais de placement en formation ne peuvent être facturés qu’aux employeurs. Si quelqu’un te demande de payer pour une présentation Klar, ne paie pas.',
    compKicker: 'For training companies in Germany',
    compTitle: 'Pay at three stops.',
    compItems: ['When the training contract is signed', 'When your trainee starts', 'When probation is passed'],
    compNote:
      'No retainer. You only meet candidates a consultant has reviewed, who chose your field and meet your German requirement. Pilot pricing on request.',
    compCta: 'Book a pilot call',
  },
  privacy: {
    title: 'Une personne décide. Tu gardes le contrôle.',
    p1: 'Le logiciel trie par niveau d’allemand, domaine et date de début. Une personne lit chaque résultat et choisit qui présenter. Personne n’est présélectionné par un algorithme seul.',
    p2: 'Accepte les présentations dans le test et change d’avis quand tu veux depuis ta page de résultats. Te retirer arrête toute présentation qui n’a pas abouti à un contrat.',
    sees: 'Ce que voit une entreprise',
    example: 'Ana, Philippines',
    rows: [
      ['Allemand', 'B1, en cours'],
      ['Domaine', 'Hôtellerie et restauration'],
      ['Préparation', '78, vérifié'],
      ['Peut commencer', 'D’ici un an'],
    ],
    stays: 'Ce qui reste chez Klar',
    staysItems: [
      'Nom de famille',
      'E-mail et téléphone',
      'Données du passeport',
      'Économies et finances',
      'Notes de ta vérification',
    ],
  },
  who: {
    title: 'Ouvert aux personnes de tous les pays.',
    intro:
      'D’où tu viens ne change pas le parcours. Ce qui compte, c’est ce que demandent les entreprises formatrices allemandes. Le test te dit ce que tu as déjà et quoi faire pour le reste.',
    items: [
      { t: '18 ans ou plus', d: 'La plupart des formations commencent en août ou en septembre.' },
      { t: 'Études secondaires terminées', d: 'Ton diplôme de fin d’études, traduit.' },
      { t: 'Allemand A2, en route vers B1', d: 'La plupart des entreprises veulent B1 dès le premier jour.' },
      { t: 'Prêt dans 6 à 24 mois', d: 'La langue, le contrat et le visa prennent du temps. Le plan montre combien.' },
    ],
    langs: 'Le test existe en français, anglais, allemand, espagnol et portugais.',
  },
  faq: {
    title: 'Questions',
    items: [
      {
        q: 'Est-ce que je dois payer quelque chose ?',
        a: 'Non. Le test, la vérification, tes documents et les présentations sont gratuits. Les entreprises paient Klar quand elles embauchent. Selon la loi allemande, les frais de placement en formation ne peuvent être facturés qu’aux employeurs.',
      },
      {
        q: 'Depuis quels pays puis-je postuler ?',
        a: 'Depuis tous. Si tu n’es pas citoyen de l’UE, il te faudra un visa de formation. Le test te dit lequel et ce qu’il demande.',
      },
      {
        q: 'Quel niveau d’allemand faut-il ?',
        a: 'Tu peux rejoindre le vivier avec un A2 pendant que tu apprends. La plupart des entreprises demandent B1 dès le premier jour ; le plan montre combien de temps ça peut te prendre.',
      },
      {
        q: 'Qu’est-ce qu’une Ausbildung ?',
        a: 'Une formation professionnelle rémunérée, en général de deux à trois ans et demi. Tu travailles dans l’entreprise, tu suis des cours à l’école professionnelle et tu reçois un salaire de formation mensuel dès le début.',
      },
      {
        q: 'Qui voit mes informations ?',
        a: 'Seulement Klar, jusqu’à ce que tu acceptes les présentations. Ensuite, une entreprise voit un profil sans ton nom de famille, ton e-mail, ton téléphone ni tes finances. Tu peux te retirer à tout moment.',
      },
      {
        q: 'Nous sommes une entreprise. Quand payons-nous ?',
        a: 'À trois étapes : contrat de formation signé, apprenti arrivé, période d’essai validée. Rien avant un contrat, et pas d’acompte.',
      },
    ],
  },
  pilot: en.pilot,
  footer: {
    note: 'Klar n’est pas un cabinet d’avocats et ne donne pas de conseil juridique. Les décisions de visa sont prises par les représentations allemandes à l’étranger et les services des étrangers.',
    privacy: 'Confidentialité',
    terms: 'Conditions',
    portal: 'Portail entreprises',
  },
}

const pt: LandingCopy = {
  nav: {
    howItWorks: 'Como funciona',
    forCompanies: 'Para empresas',
    questions: 'Perguntas',
    cta: 'Fazer meu teste grátis',
    menu: 'Menu',
    close: 'Fechar',
    language: 'Idioma',
  },
  hero: {
    title: 'De qualquer lugar a um contrato de formação na Alemanha.',
    lead: 'A Klar verifica onde você está, mostra cada parada do caminho e apresenta você a empresas alemãs que vão formar e pagar você. Candidatos nunca pagam. As empresas pagam só quando o aprendiz assina, começa e fica.',
    cta: 'Fazer meu teste grátis',
    company: 'Formo aprendizes',
    demo: 'Ver um resultado de exemplo',
  },
  board: {
    title: 'Chegadas',
    from: 'De',
    to: 'Para',
    training: 'Formação',
    status: 'Status',
    pause: 'Pausar painel',
    resume: 'Retomar painel',
    tableLabel: 'Exemplos de rotas de candidatos',
    footnote: 'Rotas de exemplo, não pessoas reais. Os candidatos ficam anônimos até aceitarem conhecer uma empresa.',
    stages: ['Revisado', 'Pré-selecionado', 'Entrevista', 'Contrato feito', 'Visto concedido', 'Chegou', 'Efetivado'],
  },
  route: {
    title: 'Oito paradas, do primeiro teste até ficar.',
    intro: 'Escolha uma parada para ver quem age e quem paga. Para os candidatos, a resposta é sempre: ninguém.',
    whoActs: 'Quem age',
    whoPays: 'Quem paga aqui',
    companyFee: 'Taxa da empresa',
    stop: 'Parada',
    stops: [
      {
        name: 'Teste grátis',
        who: 'Você',
        pays: 'Ninguém. É grátis.',
        text: 'Responda a algumas perguntas sobre seu alemão, estudos, área e prazos. Leva uns 3 minutos.',
      },
      {
        name: 'Revisão humana',
        who: 'Uma pessoa da Klar',
        pays: 'Ninguém',
        text: 'Uma pessoa lê sua pontuação e seu plano mês a mês antes de você ver, e corrige o que não combina com sua situação.',
      },
      {
        name: 'Pré-seleção',
        who: 'Uma pessoa da Klar',
        pays: 'Ninguém',
        text: 'Se você aceitou apresentações, indicamos você para vagas que combinam com seu nível de alemão, área e data de início. A empresa vê seu primeiro nome, nunca seu e-mail.',
      },
      {
        name: 'Entrevista',
        who: 'Você e a empresa, organizada pela Klar',
        pays: 'Ninguém',
        text: 'Organizamos uma entrevista por vídeo entre fusos horários e ajudamos você a se preparar.',
      },
      {
        name: 'Contrato',
        who: 'Você e a empresa',
        pays: 'A empresa, primeira taxa',
        fee: true,
        text: 'Você assina um contrato de formação (Ausbildungsvertrag) com a empresa. Você nunca paga a Klar.',
      },
      {
        name: 'Visto',
        who: 'Você, a embaixada e o órgão de imigração',
        pays: 'As taxas do visto vão para as autoridades, nunca para a Klar',
        text: 'Você pede o visto com seu contrato. Acompanhamos documentos e datas com você; quem decide são as autoridades.',
      },
      {
        name: 'Primeiro dia',
        who: 'Você e a empresa',
        pays: 'A empresa, segunda taxa',
        fee: true,
        text: 'Você chega e começa: formação remunerada na empresa e aulas na escola profissional.',
      },
      {
        name: 'Período de experiência',
        who: 'Você e a empresa',
        pays: 'A empresa, terceira taxa',
        fee: true,
        text: 'Os primeiros meses são de experiência. Ficamos em contato com os dois lados para que a vaga continue preenchida.',
      },
    ],
  },
  tickets: {
    title: 'Duas passagens, uma rota.',
    candKicker: 'Para candidatos de qualquer país',
    candTitle: 'Grátis. Em cada parada.',
    candItems: [
      'Teste e plano mês a mês, lidos por uma pessoa',
      'Currículo e carta de apresentação em alemão (Lebenslauf, Anschreiben)',
      'Apresentações a empresas, só se você disser sim',
      'Entrevista, contrato e visto acompanhados com você',
    ],
    candLegal:
      'Pela lei alemã (§ 296a SGB III), taxas de colocação em formação só podem ser cobradas do empregador. Se alguém pedir para você pagar por uma apresentação da Klar, não pague.',
    compKicker: 'For training companies in Germany',
    compTitle: 'Pay at three stops.',
    compItems: ['When the training contract is signed', 'When your trainee starts', 'When probation is passed'],
    compNote:
      'No retainer. You only meet candidates a consultant has reviewed, who chose your field and meet your German requirement. Pilot pricing on request.',
    compCta: 'Book a pilot call',
  },
  privacy: {
    title: 'Uma pessoa decide. Você mantém o controle.',
    p1: 'O software ordena por nível de alemão, área e data de início. Uma pessoa lê cada resultado e escolhe quem apresentar. Ninguém é pré-selecionado só por um algoritmo.',
    p2: 'Aceite apresentações no teste e mude de ideia quando quiser na sua página de resultados. Sair interrompe toda apresentação que ainda não virou contrato.',
    sees: 'O que uma empresa vê',
    example: 'Ana, Filipinas',
    rows: [
      ['Alemão', 'B1, em curso'],
      ['Área', 'Hotelaria e gastronomia'],
      ['Preparo', '78, revisado'],
      ['Pode começar', 'Dentro de um ano'],
    ],
    stays: 'O que fica com a Klar',
    staysItems: [
      'Sobrenome',
      'E-mail e telefone',
      'Dados do passaporte',
      'Economias e finanças',
      'Notas da sua revisão',
    ],
  },
  who: {
    title: 'Aberto a pessoas de todos os países.',
    intro:
      'De onde você vem não muda a rota. O que importa é o que as empresas formadoras alemãs pedem. O teste mostra o que você já tem e o que fazer com o resto.',
    items: [
      { t: '18 anos ou mais', d: 'A maioria das formações começa em agosto ou setembro.' },
      { t: 'Ensino médio completo', d: 'Seu certificado de conclusão, traduzido.' },
      { t: 'Alemão A2, rumo ao B1', d: 'A maioria das empresas quer B1 no primeiro dia.' },
      { t: 'Pronto em 6 a 24 meses', d: 'Idioma, contrato e visto levam tempo. O plano mostra quanto.' },
    ],
    langs: 'O teste está em português, inglês, alemão, espanhol e francês.',
  },
  faq: {
    title: 'Perguntas',
    items: [
      {
        q: 'Preciso pagar alguma coisa?',
        a: 'Não. O teste, a revisão, seus documentos e as apresentações são grátis. As empresas pagam a Klar quando contratam. Pela lei alemã, taxas de colocação em formação só podem ser cobradas do empregador.',
      },
      {
        q: 'De quais países posso me candidatar?',
        a: 'De qualquer um. Se você não é cidadão da UE, vai precisar de um visto de formação. O teste mostra qual e o que ele exige.',
      },
      {
        q: 'Que nível de alemão eu preciso?',
        a: 'Você pode entrar no grupo com A2 enquanto estuda. A maioria das empresas pede B1 no primeiro dia; o plano mostra quanto tempo isso pode levar para você.',
      },
      {
        q: 'O que é uma Ausbildung?',
        a: 'Uma formação profissional remunerada, em geral de dois a três anos e meio. Você trabalha na empresa, estuda numa escola profissional e recebe um salário de formação mensal desde o início.',
      },
      {
        q: 'Quem vê meus dados?',
        a: 'Só a Klar, até você aceitar apresentações. Aí uma empresa vê um perfil sem seu sobrenome, e-mail, telefone ou finanças. Você pode sair a qualquer momento.',
      },
      {
        q: 'Somos uma empresa. Quando pagamos?',
        a: 'Em três paradas: contrato de formação assinado, aprendiz começou, período de experiência concluído. Nada antes de um contrato e sem adiantamento.',
      },
    ],
  },
  pilot: en.pilot,
  footer: {
    note: 'A Klar não é um escritório de advocacia e não dá aconselhamento jurídico. As decisões sobre visto são das representações alemãs no exterior e das autoridades de imigração.',
    privacy: 'Privacidade',
    terms: 'Termos',
    portal: 'Portal das empresas',
  },
}

export const landingCopy: Record<Lang, LandingCopy> = { en, es, de, fr, pt }

/** Example routes on the arrivals board. Training titles stay German on purpose. */
export const BOARD_ROUTES = [
  { from: 'Manila', to: 'München', training: 'Hotelfachmann/-frau', stage: 3 },
  { from: 'Bogotá', to: 'Stuttgart', training: 'Mechatroniker/in', stage: 2 },
  { from: 'Hanoi', to: 'Leipzig', training: 'Koch/Köchin', stage: 5 },
  { from: 'Casablanca', to: 'Hamburg', training: 'Elektroniker/in', stage: 4 },
  { from: 'Nairobi', to: 'Köln', training: 'Fachkraft für Lagerlogistik', stage: 0 },
  { from: 'Kochi', to: 'Berlin', training: 'Anlagenmechaniker/in SHK', stage: 1 },
  { from: 'São Paulo', to: 'Dresden', training: 'Kaufmann/-frau für Hotelmanagement', stage: 6 },
  { from: 'Tbilisi', to: 'Nürnberg', training: 'Berufskraftfahrer/in', stage: 2 },
]
