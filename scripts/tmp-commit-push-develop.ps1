$ErrorActionPreference = 'Stop'
Set-Location 'D:\Projetos\Onra\Conora-frontEnd'

git add -A -- . `
  ':!scripts/tmp-guard-token.mjs' `
  ':!scripts/tmp-publish-26.118.ps1' `
  ':!scripts/tmp-commit-push-develop.ps1'

git status --short

git commit -m @"
feat: in-app YouTube help and onboarding videos (26.118)

Play welcome, instructions and help tutorials inside Conora, polish help center UX, and bump version for store release.
"@

git push origin develop
git status -sb
git log -1 --oneline
