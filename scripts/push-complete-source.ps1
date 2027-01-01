param(
  [Parameter(Mandatory = $true)]
  [string]$SourceDirectory,
  [string]$RepositoryUrl = 'https://github.com/sofbflt-cloud/takhayat-moha.git',
  [string]$BaseBranch = 'main',
  [string]$UploadBranch = 'feature/full-project-source'
)

$ErrorActionPreference = 'Stop'
$source = (Resolve-Path $SourceDirectory).Path
$required = @(
  'package.json',
  'game/index.html',
  'game/assets/index-BKADp_PW.js',
  'game/map/algiers.bin',
  'game/models/cars/manifest.json',
  'mobile/android/app/build.gradle.kts'
)
$missing = @($required | Where-Object { -not (Test-Path (Join-Path $source $_)) })
if ($missing.Count -gt 0) {
  throw "SourceDirectory is not the complete TEKHYAT N11 Android project. Missing: $($missing -join ', ')"
}

$oversized = @(Get-ChildItem $source -File -Recurse | Where-Object { $_.Length -ge 100MB })
if ($oversized.Count -gt 0) {
  throw "GitHub rejects individual files at or above 100 MB. Split or move these files to Git LFS: $($oversized.FullName -join ', ')"
}

$work = Join-Path ([System.IO.Path]::GetTempPath()) ("tekhyat-github-" + [guid]::NewGuid().ToString('N'))
try {
  git clone --no-checkout $RepositoryUrl $work
  if ($LASTEXITCODE -ne 0) { throw 'git clone failed. Check Git installation, network and GitHub sign-in.' }

  git -C $work fetch origin $BaseBranch
  if ($LASTEXITCODE -ne 0) { throw "Could not fetch base branch $BaseBranch." }

  $existingRemoteBranch = git -C $work ls-remote --heads origin $UploadBranch
  if ($LASTEXITCODE -ne 0) { throw 'Could not query the upload branch on GitHub.' }
  if ($existingRemoteBranch) {
    git -C $work fetch origin $UploadBranch
    if ($LASTEXITCODE -ne 0) { throw "Could not fetch existing upload branch $UploadBranch." }
    git -C $work checkout -B $UploadBranch "origin/$UploadBranch"
  } else {
    git -C $work checkout -b $UploadBranch "origin/$BaseBranch"
  }
  if ($LASTEXITCODE -ne 0) { throw "Could not prepare upload branch $UploadBranch." }

  # Copy the complete project tree, including binary maps, GLB models, audio and WASM.
  robocopy $source $work /E /XD .git node_modules release dist build .gradle /XF *.log
  if ($LASTEXITCODE -gt 7) { throw "robocopy failed with exit code $LASTEXITCODE." }

  git -C $work add -A
  if ($LASTEXITCODE -ne 0) { throw 'git add failed.' }

  git -C $work diff --cached --quiet
  if ($LASTEXITCODE -eq 0) {
    Write-Host 'No changes to upload; the complete-source branch already matches this project.'
  } else {
    git -C $work commit -m 'Import complete TEKHYAT N11 Android and game source'
    if ($LASTEXITCODE -ne 0) { throw 'git commit failed. Configure git user.name and git user.email.' }
  }

  git -C $work push --set-upstream origin $UploadBranch
  if ($LASTEXITCODE -ne 0) { throw 'git push failed. Complete GitHub authentication and retry.' }

  Write-Host "Complete project uploaded to $RepositoryUrl on branch $UploadBranch"
  Write-Host "Create/review PR: https://github.com/sofbflt-cloud/takhayat-moha/compare/main...$UploadBranch"
  Write-Host 'The Android GitHub Actions workflow will build and publish a debug APK artifact if all checks pass.'
}
finally {
  if (Test-Path $work) { Remove-Item $work -Recurse -Force }
}
