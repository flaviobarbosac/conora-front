// Voice regression smoke: POSTs spoken phrases to the local API and checks the classified result.
// Token: VOICE_SMOKE_TOKEN (set by guard-rail.mjs) or the output of scripts/tmp-guard-token.mjs.
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const apiBase = process.env.VOICE_SMOKE_API ?? 'http://127.0.0.1:5081'
const OFF_TOPIC = 'Só posso ajudar com a sua conta no Conora.'

function readToken() {
  if (process.env.VOICE_SMOKE_TOKEN) return process.env.VOICE_SMOKE_TOKEN
  const result = spawnSync(process.execPath, [path.join(root, 'scripts', 'tmp-guard-token.mjs')], {
    cwd: root,
    encoding: 'utf8',
  })
  const token = (result.stdout ?? '').trim()
  if (result.status !== 0 || !token) {
    throw new Error(`Não consegui gerar o token local: ${(result.stderr ?? '').trim() || `exit ${result.status}`}`)
  }
  return token
}

const cases = [
  {
    phrase: 'abre o orçamento',
    check: (r) => (r.intent === 'navigate' && r.route === '/orcamento'
      ? null
      : `esperava navigate /orcamento, veio ${r.intent} ${r.route ?? 'sem rota'}`),
  },
  {
    phrase: 'quanto gastei neste mês',
    check: (r) => (r.intent === 'ask' && String(r.reply ?? '').includes('R$')
      ? null
      : `esperava ask com R$ na resposta, veio ${r.intent}: "${r.reply ?? ''}"`),
  },
  {
    phrase: 'como marco dívida no fechamento',
    check: (r) => {
      const reply = String(r.reply ?? '').trim()
      if (r.intent !== 'ask') return `esperava ask, veio ${r.intent}`
      if (!reply) return 'resposta vazia'
      if (reply === OFF_TOPIC) return 'caiu na resposta de fora do assunto em vez da ajuda'
      return null
    },
  },
  {
    phrase: 'fecha o mês',
    check: (r) => (r.intent === 'action' && r.action === 'close-month'
      ? null
      : `esperava action close-month, veio ${r.intent} ${r.action ?? 'sem ação'}`),
  },
]

let failures = 0
try {
  const token = readToken()
  for (const { phrase, check } of cases) {
    let problem
    try {
      const response = await fetch(`${apiBase}/ai/voice`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ transcript: phrase, history: [] }),
      })
      if (!response.ok) {
        problem = `HTTP ${response.status}`
      } else {
        problem = check(await response.json())
      }
    } catch (error) {
      problem = error instanceof Error ? error.message : String(error)
    }
    if (problem) {
      failures += 1
      console.log(`FAIL "${phrase}": ${problem}`)
    } else {
      console.log(`PASS "${phrase}"`)
    }
  }
} catch (error) {
  failures += 1
  console.log(`FAIL voice-smoke: ${error instanceof Error ? error.message : String(error)}`)
}

if (failures > 0) {
  console.log(`voice-smoke: ${failures} falha(s)`)
  process.exit(1)
}
console.log('voice-smoke: ok')
