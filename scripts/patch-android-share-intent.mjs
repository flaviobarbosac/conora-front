import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const manifestPath = join(root, 'mobile/android/app/src/main/AndroidManifest.xml')
if (!existsSync(manifestPath)) {
  console.warn('[patch-android-share-intent] AndroidManifest ainda nao existe.')
  process.exit(0)
}

let xml = readFileSync(manifestPath, 'utf8')

/** send-intent requires its own activity; MainActivity alone does not consume SEND. */
const sendIntentActivity = `        <activity
            android:name="de.mindlib.sendIntent.SendIntentActivity"
            android:label="@string/app_name"
            android:exported="true"
            android:theme="@style/AppTheme.NoActionBar"
            android:launchMode="singleTask">
            <intent-filter>
                <action android:name="android.intent.action.SEND" />
                <category android:name="android.intent.category.DEFAULT" />
                <data android:mimeType="image/*" />
            </intent-filter>
            <intent-filter>
                <action android:name="android.intent.action.SEND_MULTIPLE" />
                <category android:name="android.intent.category.DEFAULT" />
                <data android:mimeType="image/*" />
            </intent-filter>
            <intent-filter>
                <action android:name="android.intent.action.SEND" />
                <category android:name="android.intent.category.DEFAULT" />
                <data android:mimeType="application/pdf" />
                <data android:mimeType="text/csv" />
                <data android:mimeType="text/comma-separated-values" />
                <data android:mimeType="application/x-ofx" />
                <data android:mimeType="application/ofx" />
                <data android:mimeType="application/vnd.intu.qfx" />
            </intent-filter>
        </activity>
`

if (!xml.includes('de.mindlib.sendIntent.SendIntentActivity')) {
  if (xml.includes('</application>')) {
    xml = xml.replace('</application>', `${sendIntentActivity}\n    </application>`)
  } else {
    console.warn('[patch-android-share-intent] </application> nao encontrado.')
  }
}

if (!xml.includes('android.permission.CAMERA')) {
  xml = xml.replace(
    '</manifest>',
    `    <uses-permission android:name="android.permission.CAMERA" />
    <uses-feature android:name="android.hardware.camera" android:required="false" />
</manifest>`,
  )
}

if (!xml.includes('android:scheme="conora"')) {
  xml = xml.replace(
    '</activity>',
    `            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="conora" />
            </intent-filter>

        </activity>`,
  )
}

if (!xml.includes('usesCleartextTraffic')) {
  xml = xml.replace('<application', '<application android:usesCleartextTraffic="true"')
}

writeFileSync(manifestPath, xml)
console.log('[patch-android-share-intent] Manifest atualizado (SendIntentActivity)')
