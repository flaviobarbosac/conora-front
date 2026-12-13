/**
 * After `npx cap sync ios`, packageClassList only has node_modules plugins.
 * Local App plugins (ConoraShare, ConoraPush) must be listed or JS calls hang
 * with no native handler — and the iOS notification dialog never appears.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const configPath = join(root, 'mobile/ios/App/App/capacitor.config.json')
const required = ['ConoraSharePlugin', 'ConoraPushPlugin']

if (!existsSync(configPath)) {
  console.warn('[ensure-ios-local-plugins] capacitor.config.json ausente.')
  process.exit(0)
}

const config = JSON.parse(readFileSync(configPath, 'utf8'))
const list = Array.isArray(config.packageClassList) ? [...config.packageClassList] : []
let changed = false
for (const name of required) {
  if (!list.includes(name)) {
    list.push(name)
    changed = true
  }
}
if (!changed) {
  console.log('[ensure-ios-local-plugins] packageClassList já tem', required.join(', '))
  process.exit(0)
}
config.packageClassList = list
writeFileSync(configPath, `${JSON.stringify(config, null, '\t')}\n`)
console.log('[ensure-ios-local-plugins] Adicionado:', required.join(', '))
