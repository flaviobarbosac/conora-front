import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

export type Box = { name: string; x: number; y: number; w: number; h: number }

// Official exceptions, never compared:
// - the version stamp (sidebar/footer text vYEAR.x, marked data-app-version)
// - the operator Console shortcut and alerts bell (marked data-guard-ignore)
// - alerts bell labels still present in older baselines ("Alertas, N não lidos")
// - Raio-X tree filter radiogroup label added after the geometry baselines
// - Raio-X period slider (Diminuir/Aumentar meses and marks 1, 3, 6, 12, 24),
//   now inside the accordion that stays closed on the default screen
// Screenshots mask the same elements in e2e/guard-rail/screenshot.ts.
const VERSION_STAMP = /^v\d+(?:\.\d+)*$/
const ALERTS_BELL = /^Alertas(?:, \d+ não lidos)?(?: #\d+)?$/
const RAIOX_TREE_FILTER = /^Filtro da árvore(?: #\d+)?$/
const RAIOX_PERIOD_CONTROL = /^(?:Diminuir meses|Aumentar meses|1|3|6|12|24)$/

export function isVersionStamp(name: string): boolean {
  return VERSION_STAMP.test(name)
}

export function isAlertsBell(name: string): boolean {
  return ALERTS_BELL.test(name)
}

export function isRaioXTreeFilter(name: string): boolean {
  return RAIOX_TREE_FILTER.test(name)
}

export function isRaioXPeriodControl(name: string): boolean {
  return RAIOX_PERIOD_CONTROL.test(name)
}

/** The header portrait became the talk button. Same control, stable name. */
function companionName(name: string): string {
  const talk = name.match(/^Falar com (Ian|Clara)$/)
  if (talk) return `Falar com ${talk[1]}`
  const portrait = name.match(/^(Ian|Clara) · /)
  if (portrait) return `Falar com ${portrait[1]}`
  return name
}

function withoutIgnoredBoxes(boxes: Box[]): Box[] {
  return boxes
    .filter(
      (box) =>
        !isVersionStamp(box.name) &&
        !isAlertsBell(box.name) &&
        !isRaioXTreeFilter(box.name) &&
        !isRaioXPeriodControl(box.name),
    )
    .map((box) => ({ ...box, name: companionName(box.name) }))
}

export function geometryPath(surface: string, screen: string): string {
  return path.join(process.cwd(), 'e2e', 'guard-rail', 'baselines', surface, `${screen}-geometry.json`)
}

export function readGeometry(file: string): Box[] | null {
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as Box[]
  } catch {
    return null
  }
}

export function writeGeometry(file: string, boxes: Box[]): void {
  mkdirSync(path.dirname(file), { recursive: true })
  writeFileSync(file, `${JSON.stringify(boxes, null, 2)}\n`)
}

export function diffGeometry(before: Box[], after: Box[]): string[] {
  const problems: string[] = []
  const prior = new Map(withoutIgnoredBoxes(before).map((box) => [box.name, box]))
  const next = new Map(withoutIgnoredBoxes(after).map((box) => [box.name, box]))
  for (const [name, box] of next) {
    const old = prior.get(name)
    if (!old) {
      problems.push(`${name} apareceu em x=${box.x} y=${box.y}`)
      continue
    }
    if (old.x !== box.x || old.y !== box.y || old.w !== box.w || old.h !== box.h) {
      problems.push(
        `${name} estava em x=${old.x} y=${old.y} ${old.w}x${old.h} e agora está em x=${box.x} y=${box.y} ${box.w}x${box.h}`,
      )
    }
  }
  for (const [name, box] of prior) {
    if (!next.has(name)) problems.push(`${name} sumiu de x=${box.x} y=${box.y}`)
  }
  return problems
}

export function collectGeometry(): Box[] {
  const nodes = [...document.querySelectorAll('h1, h2, button, a, [aria-label]')]
  const boxes: Box[] = []
  const seen = new Map<string, number>()
  for (const node of nodes) {
    const element = node as HTMLElement
    const rect = element.getBoundingClientRect()
    if (rect.width < 1 || rect.height < 1) continue
    if (rect.bottom < 0 || rect.top > window.innerHeight || rect.right < 0 || rect.left > window.innerWidth) continue
    if (element.closest('[data-app-version], [data-guard-ignore]')) continue
    const label = (element.getAttribute('aria-label') || element.innerText || '').replace(/\s+/g, ' ').trim()
    if (
      !label ||
      /^v\d+(?:\.\d+)*$/.test(label) ||
      /^Alertas(?:, \d+ não lidos)?(?: #\d+)?$/.test(label) ||
      /^Filtro da árvore(?: #\d+)?$/.test(label) ||
      /^(?:Diminuir meses|Aumentar meses|1|3|6|12|24)$/.test(label)
    ) {
      continue
    }
    const base = label.slice(0, 80)
    const index = (seen.get(base) ?? 0) + 1
    seen.set(base, index)
    boxes.push({
      name: index === 1 ? base : `${base} #${index}`,
      x: Math.round(rect.x),
      y: Math.round(rect.y),
      w: Math.round(rect.width),
      h: Math.round(rect.height),
    })
  }
  boxes.sort((a, b) => a.y - b.y || a.x - b.x || a.name.localeCompare(b.name))
  return boxes
}
