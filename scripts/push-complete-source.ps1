param(
  [Parameter(Mandatory = $true)]
  [string]$SourceDirectory,
  [string]$RepositoryUrl = 'https://github.com/sofbflt-cloud/takhayat-moha.git',
  [string]$BaseBranch = 'feature/selected-vehicle-road-hud-systems',
  [string]$UploadBranch = 'feature/full-project-source'
)

$ErrorActionPreference = 'Stop'
$source = (Resolve-Path $SourceDirectory).Path
if (-not (Test-Path (Join-Path $source 'package.json'))) {
  throw "SourceDirectory must point to the extracted Tekhyat-main project root."
}
if (-not (Test-Path (Join-Path $source 'game/index.html'))) {
  throw "The source directory is missing game/index.html."
}

$work = Join-Path ([System.IO.Path]::GetTempPath()) ("tekhyat-github-" + [guid]::NewGuid().ToString('N'))
try {
  git clone --no-checkout $RepositoryUrl $work
  if ($LASTEXITCODE -ne 0) { throw 'git clone failed. Check Git installation, network and GitHub sign-in.' }

  git -C $work fetch origin $BaseBranch
  if ($LASTEXITCODE -ne 0) { throw "Could not fetch base branch $BaseBranch." }

  git -C $work checkout -b $UploadBranch "origin/$BaseBranch"
  if ($LASTEXITCODE -ne 0) { throw "Could not create upload branch $UploadBranch." }

  # Copy the complete extracted project, including game assets and models.
  # Preserve the clone's .git folder and exclude only local build/cache outputs.
  robocopy $source $work /E /XD .git node_modules release dist /XF *.log
  if ($LASTEXITCODE -gt 7) { throw "robocopy failed with exit code $LASTEXITCODE." }

  git -C $work add -A
  if ($LASTEXITCODE -ne 0) { throw 'git add failed.' }

  git -C $work diff --cached --quiet
  if ($LASTEXITCODE -eq 0) {
    Write-Host 'No changes to upload; branch already matches this source tree.'
  } else {
    git -C $work commit -m 'Import complete TEKHYAT N11 project source and assets'
    if ($LASTEXITCODE -ne 0) { throw 'git commit failed. Configure git user.name and git user.email.' }
  }

  git -C $work push --set-upstream origin $UploadBranch
  if ($LASTEXITCODE -ne 0) { throw 'git push failed. Complete GitHub authentication and retry.' }

  Write-Host "Source uploaded to $RepositoryUrl on branch $UploadBranch"
  Write-Host "Review branch: https://github.com/sofbflt-cloud/takhayat-moha/tree/$UploadBranch"
}
finally {
  if (Test-Path $work) { Remove-Item $work -Recurse -Force }
}
