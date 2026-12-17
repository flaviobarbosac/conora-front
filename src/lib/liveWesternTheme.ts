/** Western palette keyed off the live theme text. Base is always faroeste. */

export type LiveWesternPalette = {
  id: string
  skyTop: string
  skyMid: string
  earth: string
  dust: string
  ink: string
  paper: string
  accent: string
  accentDeep: string
  rope: string
  glow: string
}

const PALETTES: Record<string, LiveWesternPalette> = {
  debt: {
    id: 'debt',
    skyTop: '#1a0f0a',
    skyMid: '#5c2410',
    earth: '#2a1810',
    dust: '#c4a574',
    ink: '#1c120c',
    paper: '#f3e6c8',
    accent: '#d4551a',
    accentDeep: '#8a2e0c',
    rope: '#8b6914',
    glow: 'rgba(212, 85, 26, 0.45)',
  },
  budget: {
    id: 'budget',
    skyTop: '#0f1a12',
    skyMid: '#1e4d32',
    earth: '#142418',
    dust: '#b8c9a3',
    ink: '#0e1a12',
    paper: '#e8f0d8',
    accent: '#c9a227',
    accentDeep: '#6b5a12',
    rope: '#7a8f4a',
    glow: 'rgba(201, 162, 39, 0.4)',
  },
  family: {
    id: 'family',
    skyTop: '#1a1008',
    skyMid: '#7a3b18',
    earth: '#2c1a0e',
    dust: '#e0b87a',
    ink: '#1a1008',
    paper: '#f7e8c9',
    accent: '#e8a317',
    accentDeep: '#9a5a0a',
    rope: '#a67c3d',
    glow: 'rgba(232, 163, 23, 0.4)',
  },
  snow: {
    id: 'snow',
    skyTop: '#0c1218',
    skyMid: '#3a4a5c',
    earth: '#1a222c',
    dust: '#b8c4d0',
    ink: '#101820',
    paper: '#e8eef4',
    accent: '#c4783a',
    accentDeep: '#7a3e18',
    rope: '#8a9aaa',
    glow: 'rgba(196, 120, 58, 0.35)',
  },
  classic: {
    id: 'classic',
    skyTop: '#120c08',
    skyMid: '#8b3a12',
    earth: '#24160e',
    dust: '#d2b48c',
    ink: '#1a1008',
    paper: '#f0e0c0',
    accent: '#e85d04',
    accentDeep: '#9a3412',
    rope: '#a07828',
    glow: 'rgba(232, 93, 4, 0.4)',
  },
}

export function liveWesternPalette(theme: string): LiveWesternPalette {
  const t = theme
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
  if (/divida|juros|bola de neve|parcel|cartao|minimo/.test(t)) return PALETTES.debt
  if (/orcamento|2027|controle|dinheiro some|sobra/.test(t)) return PALETTES.budget
  if (/familia|casa|juntos/.test(t)) return PALETTES.family
  if (/inverno|frio|gelo/.test(t)) return PALETTES.snow
  return PALETTES.classic
}

export function liveWesternCssVars(palette: LiveWesternPalette): Record<string, string> {
  return {
    '--lw-sky-top': palette.skyTop,
    '--lw-sky-mid': palette.skyMid,
    '--lw-earth': palette.earth,
    '--lw-dust': palette.dust,
    '--lw-ink': palette.ink,
    '--lw-paper': palette.paper,
    '--lw-accent': palette.accent,
    '--lw-accent-deep': palette.accentDeep,
    '--lw-rope': palette.rope,
    '--lw-glow': palette.glow,
  }
}
