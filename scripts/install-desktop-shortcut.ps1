$ErrorActionPreference = 'Stop'

$projectRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$launcher = Join-Path $PSScriptRoot 'start-frog-study.ps1'
$desktop = [Environment]::GetFolderPath('Desktop')
$shortcutName = (-join @([char]0x86D9, [char]0x5728, [char]0x5B66, [char]0x4E60)) + '.lnk'
$shortcutPath = Join-Path $desktop $shortcutName
$iconPath = Join-Path $projectRoot 'public\icons\frog-study-cutout.ico'

$shell = New-Object -ComObject WScript.Shell
$shortcut = $shell.CreateShortcut($shortcutPath)
$shortcut.TargetPath = (Get-Command powershell.exe).Source
$shortcut.Arguments = "-NoProfile -ExecutionPolicy Bypass -File `"$launcher`""
$shortcut.WorkingDirectory = $projectRoot
$shortcut.Description = 'Frog Study'
if (Test-Path -LiteralPath $iconPath) { $shortcut.IconLocation = "$iconPath,0" }
$shortcut.Save()

Write-Output $shortcutPath
