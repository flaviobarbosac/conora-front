# One-shot publish helper for 26.118 — run from Conora-frontEnd when agent shell is down.
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot\..

git status -sb
git add `
  package.json `
  src/lib/releaseNotes.ts `
  src/lib/releaseNotes.test.ts `
  src/lib/youtubeEmbed.ts `
  src/lib/youtubeEmbed.test.ts `
  src/lib/helpTutorials.ts `
  src/lib/helpTutorials.test.ts `
  src/components/YoutubeEmbed.tsx `
  src/components/YoutubeEmbed.module.css `
  src/pages/HelpPage.tsx `
  src/pages/HelpPage.module.css `
  src/pages/HelpTutorialPage.tsx `
  src/pages/OnboardingPage.tsx `
  src/pages/onboarding/onboarding.module.css `
  src/App.tsx `
  e2e/fiel-da-balanca.spec.ts `
  capacitor.config.ts `
  mobile/android/app/src/main/java/br/com/conora/app/MainActivity.java `
  mobile/android/app/src/main/assets/capacitor.config.json `
  mobile/ios/App/App/capacitor.config.json `
  public/onboarding/welcome.mp4 `
  public/onboarding/instructions.mp4

git status -sb

git commit -m @"
feat: in-app YouTube help and onboarding videos (26.118)

Play welcome, instructions and help tutorials inside Conora, polish the help center UX, and bump to 26.118 for store release.
"@

git push origin develop

gh pr create --base main --head develop --title "26.118 — vídeos na Central de ajuda e no onboarding" --body @"
26.118

- No primeiro acesso, o vídeo de boas-vindas e o de instruções abrem dentro do Conora.
- Na Central de ajuda, a Visão geral e os tutoriais de Dívidas, WhatsApp e Convidar o cônjuge abrem em vídeo dentro do app.
- Na Central de ajuda, os assuntos ficam em ordem mais clara, com busca e atalho de vídeo nos temas que têm tutorial.
"@

$pr = gh pr list --base main --head develop --json number --jq '.[0].number'
if ($pr) {
  gh pr merge $pr --merge
  Write-Host "Merged PR #$pr"
}

gh run list --repo flaviobarbosac/conora-front --limit 8
