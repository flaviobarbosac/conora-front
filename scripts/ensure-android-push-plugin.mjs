/**
 * After `npx cap sync android`, confirm PushNotifications is registered.
 * Android loads plugins from capacitor.plugins.json (not iOS packageClassList),
 * but a missing entry would cause the same silent hang on Ativar avisos.
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const pluginsPath = join(root, 'mobile/android/app/src/main/assets/capacitor.plugins.json')

if (!existsSync(pluginsPath)) {
  console.error('[ensure-android-push-plugin] capacitor.plugins.json ausente.')
  process.exit(1)
}

const list = JSON.parse(readFileSync(pluginsPath, 'utf8'))
const ok = Array.isArray(list) && list.some((entry) => entry?.pkg === '@capacitor/push-notifications')
if (!ok) {
  console.error('[ensure-android-push-plugin] @capacitor/push-notifications missing from capacitor.plugins.json')
  process.exit(1)
}
console.log('[ensure-android-push-plugin] PushNotifications ok')
