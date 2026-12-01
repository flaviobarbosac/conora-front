# Conora mobile (Android / iOS)

Capacitor empacota o mesmo front PWA. Bundle: `br.com.conora.app`.

## Preparar

1. Copiar `.env.android.example` → `.env.android` e `.env.ios.example` → `.env.ios`.
2. Android Studio + SDK. iOS: macOS + Xcode + Apple Team em `IOS_DEVELOPMENT_TEAM`.
3. `npm install`

## Android (Play Store)

```
npm run cap:sync
npm run cap:open
npm run android:keystore
npm run android:bundle
```

AAB em `mobile/android/app/build/outputs/bundle/release/`. SHA-1: `npm run android:sha1` (cadastrar no Google Cloud, cliente Android).

## iOS (App Store)

```
npm run cap:sync:ios
npm run cap:open:ios
```

No Xcode: Team, Archive, TestFlight. O script `ensure-ios-share-extension.mjs` (rodado no `cap:sync:ios`) liga o target `ShareExtension` e o App Group `group.br.com.conora.app`. No Apple Developer: App ID `br.com.conora.app.share` + App Group no app e na extensão; perfil de provisioning da extensão no secret `IOS_SHARE_PROVISION_PROFILE_BASE64` (CI).

Google Sign-In: plugin `@capgo/capacitor-social-login` (SPM no iOS). `Info.plist` precisa do URL scheme `REVERSED_CLIENT_ID` e `GIDClientID`; o script `scripts/sync-ios-google-auth.mjs` escreve isso a partir de `VITE_GOOGLE_IOS_CLIENT_ID`. O workflow **iOS TestFlight** falha se o secret estiver vazio. Em Google Cloud, o cliente iOS deve ter Bundle ID `br.com.conora.app`. Arquivo `mobile/ios/App/App/GoogleService-Info.plist` entra no target App.

## Meta SDK (iOS)

Plugin local `mobile/plugins/conora-meta-sdk` (SPM, `FacebookCore` 19.x). Inicia o SDK da Meta ao abrir o app para medir instalações de campanhas de app iOS 14+ (AEM/SKAdNetwork). Sem IDFA e sem prompt de rastreamento (ATT); metadados de tela e amostragem de layout desligados no `Info.plist`.

- `FacebookAppID` = 1091193193739341 (app Meta "Conora").
- `FacebookClientToken` = `$(FACEBOOK_CLIENT_TOKEN)`, resolvido no build. No CI vem do secret `META_CLIENT_TOKEN` (Meta Developers → app Conora → Configurações → Avançado → Token do cliente). O workflow **iOS TestFlight** falha se o secret estiver vazio.
- Build local sem o token roda normalmente, só sem medição da Meta.

## Meta SDK (Android)

`com.facebook.android:facebook-core` 19.x em `app/build.gradle`; meta-data no `AndroidManifest.xml`. Mesmo App ID e mesmo secret `META_CLIENT_TOKEN` (lido pelo Gradle via env ou `-PmetaClientToken=`); o workflow **Android Google Play** falha se ele estiver vazio. Sem token o SDK não inicia (`AutoInitEnabled=false`). Atribuição pelo Install Referrer do Google Play: as permissões de ID de publicidade (`AD_ID`, `ACCESS_ADSERVICES_AD_ID`, `_TOPICS`, `_CUSTOM_AUDIENCE`) são removidas no manifest; metadados de tela e amostragem de layout desligados.

## Share Target (galeria → Conora)

Dois caminhos em iOS e Android:

1. **Dentro do app:** Início → Escanear → Galeria ou Câmera.
2. **De fora:** Fotos/Galeria → Compartilhar → Conora.

- **Android:** activity `de.mindlib.sendIntent.SendIntentActivity` com `SEND`/`SEND_MULTIPLE` de imagem (patch após `cap sync`).
- **iOS:** Share Extension embutida no app + App Group; aparece na folha de compartilhar (às vezes em Mais).
- PWA: share_target em `/app/compartilhar`.

## Web vs nativo

- Web/PWA: `base=/app/`
- Android/iOS: `vite build --mode android|ios` com `base=/`
