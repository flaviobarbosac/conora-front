export type HelpTutorial = {
  slug: string
  videoId: string
  title: string
  blurb: string
  /** Help module key that shows the “Ver tutorial” link. */
  moduleKey: string
}

/** In-app help tutorials (YouTube Shorts played inside Conora). */
export const HELP_TUTORIALS: readonly HelpTutorial[] = [
  {
    slug: 'dividas',
    videoId: 'JhqjVyqzKAE',
    title: 'Tutorial: Dívidas',
    blurb: 'Clara mostra como tratar dívidas no Conora.',
    moduleKey: 'dividas',
  },
  {
    slug: 'whatsapp',
    videoId: 'ZXoziJ_6UDo',
    title: 'Tutorial: WhatsApp',
    blurb: 'Ian mostra como conectar e usar o WhatsApp.',
    moduleKey: 'whatsapp',
  },
  {
    slug: 'convidar-conjuge',
    videoId: 'rwqPg34jujM',
    title: 'Tutorial: Convidar o cônjuge',
    blurb: 'Clara mostra como convidar o cônjuge para o grupo familiar.',
    moduleKey: 'membros',
  },
] as const

export function helpTutorialBySlug(slug: string | undefined): HelpTutorial | undefined {
  if (!slug) return undefined
  return HELP_TUTORIALS.find((item) => item.slug === slug)
}

export function helpTutorialByModule(moduleKey: string): HelpTutorial | undefined {
  const direct = HELP_TUTORIALS.find((item) => item.moduleKey === moduleKey)
  if (direct) return direct
  // Debt video also answers património passivo how-tos.
  if (moduleKey === 'patrimonio') return HELP_TUTORIALS.find((item) => item.slug === 'dividas')
  return undefined
}
