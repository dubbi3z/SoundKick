$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if (-not (Test-Path 'node_modules/@retconned/kick-js')) {
    npm install --ignore-scripts
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}
npm run check
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npm test
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
if (Test-Path '.env') { node --env-file=.env server/main.js } else { node server/main.js }
