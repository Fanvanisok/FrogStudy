$ErrorActionPreference = 'Stop'

$projectRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$appUrl = 'http://127.0.0.1:4173/timer'
$healthUrl = 'http://127.0.0.1:4173/'

function Test-FrogStudyServer {
  try {
    $response = Invoke-WebRequest -Uri $healthUrl -UseBasicParsing -TimeoutSec 1
    return $response.StatusCode -eq 200
  } catch {
    return $false
  }
}

if (-not (Test-Path -LiteralPath (Join-Path $projectRoot 'dist\index.html'))) {
  $npmCommand = Get-Command npm.cmd -ErrorAction SilentlyContinue
  if (-not $npmCommand) {
    Add-Type -AssemblyName PresentationFramework
    [Windows.MessageBox]::Show('Node.js was not found. Frog Study cannot be built.', 'Frog Study') | Out-Null
    exit 1
  }
  $build = Start-Process -FilePath $npmCommand.Source -ArgumentList @('run', 'build') -WorkingDirectory $projectRoot -WindowStyle Hidden -Wait -PassThru
  if ($build.ExitCode -ne 0) {
    Add-Type -AssemblyName PresentationFramework
    [Windows.MessageBox]::Show('Build failed. Run npm run build in the project folder for details.', 'Frog Study') | Out-Null
    exit $build.ExitCode
  }
}

if (-not (Test-FrogStudyServer)) {
  $npmCommand = Get-Command npm.cmd -ErrorAction SilentlyContinue
  if (-not $npmCommand) {
    Add-Type -AssemblyName PresentationFramework
    [Windows.MessageBox]::Show('Node.js was not found. Frog Study cannot start.', 'Frog Study') | Out-Null
    exit 1
  }
  Start-Process -FilePath $npmCommand.Source -ArgumentList @('run', 'preview', '--', '--host', '127.0.0.1', '--port', '4173') -WorkingDirectory $projectRoot -WindowStyle Hidden | Out-Null
  $ready = $false
  for ($attempt = 0; $attempt -lt 48; $attempt += 1) {
    Start-Sleep -Milliseconds 250
    if (Test-FrogStudyServer) { $ready = $true; break }
  }
  if (-not $ready) {
    Add-Type -AssemblyName PresentationFramework
    [Windows.MessageBox]::Show('The local server did not start. Please try again.', 'Frog Study') | Out-Null
    exit 1
  }
}

$edgeCandidates = @(@(
    (Join-Path ${env:ProgramFiles(x86)} 'Microsoft\Edge\Application\msedge.exe'),
    (Join-Path $env:ProgramFiles 'Microsoft\Edge\Application\msedge.exe')
  ) | Where-Object { $_ -and (Test-Path -LiteralPath $_) })

if ($edgeCandidates.Count -gt 0) {
  Start-Process -FilePath $edgeCandidates[0] -ArgumentList @("--app=$appUrl", '--window-size=1280,820') | Out-Null
} else {
  Start-Process $appUrl | Out-Null
}
