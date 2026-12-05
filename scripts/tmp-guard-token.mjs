import { createHmac } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const backend = path.resolve(root, '..', 'Conora-backEnd')
const email = 'flavio.barbosa.vix@gmail.com'
const settings = JSON.parse(
  readFileSync(path.join(backend, 'src', 'Conora.Api', 'appsettings.Development.json'), 'utf8'),
)
const id = execFileSync(
  'docker',
  [
    'exec',
    'conora-postgres',
    'psql',
    '-U',
    'conora',
    '-d',
    'conora',
    '-t',
    '-A',
    '-c',
    `SELECT "Id" FROM users WHERE lower("Email") = '${email}' AND "DeletedAt" IS NULL`,
  ],
  { encoding: 'utf8' },
).trim()
if (!id) throw new Error(`Usuário ${email} não está no Postgres local.`)
const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')
const now = Math.floor(Date.now() / 1000)
const payload = Buffer.from(
  JSON.stringify({
    sub: id,
    email,
    iss: 'conora-api',
    aud: 'conora-app',
    iat: now,
    nbf: now,
    exp: now + 20 * 60,
  }),
).toString('base64url')
const data = `${header}.${payload}`
const signature = createHmac('sha256', settings.Jwt.Key).update(data).digest('base64url')
process.stdout.write(`${data}.${signature}`)
