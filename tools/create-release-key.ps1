# King PDF Studio - release key (Windows PowerShell)
# Password-ஐ keytool உங்களிடமே கேட்கும். இந்த script அதைச் சேமிக்காது, காட்டாது.
$ErrorActionPreference = 'Stop'
$dir = Join-Path $env:USERPROFILE 'KingKeys'
$ks = Join-Path $dir 'king-release.jks'

$found = Get-Command keytool -ErrorAction SilentlyContinue
$keytool = if ($found) { $found.Source } else {
  @("$env:JAVA_HOME\bin\keytool.exe", "$env:ProgramFiles\Android\Android Studio\jbr\bin\keytool.exe") +
  @(Get-ChildItem "$env:ProgramFiles\Eclipse Adoptium\*\bin\keytool.exe" -ErrorAction SilentlyContinue | ForEach-Object FullName) |
  Where-Object { Test-Path $_ } | Select-Object -First 1
}
if (-not $keytool) { throw 'keytool இல்லை. https://adoptium.net -ல் JDK 21 install செய்து PowerShell-ஐ மீண்டும் திறக்கவும்.' }

if (Test-Path $ks) {
  Write-Host "Key ஏற்கனவே உள்ளது: $ks (அதையே பயன்படுத்துகிறோம்; அழிக்காதீர்கள்)"
} else {
  New-Item -ItemType Directory -Force $dir | Out-Null
  & $keytool -genkeypair -v -storetype PKCS12 -keystore $ks -alias king -keyalg RSA -keysize 4096 -validity 10000 -dname 'CN=King Creation, O=King Creation, C=IN'
  if ($LASTEXITCODE -ne 0) { throw 'Key உருவாகவில்லை' }
}

[Convert]::ToBase64String([IO.File]::ReadAllBytes($ks)) | Set-Clipboard
Write-Host ''
Write-Host "Key: $ks"
Write-Host 'Keystore (base64) clipboard-ல் copy ஆகிவிட்டது.'
Write-Host 'GitHub-ல் ANDROID_KEYSTORE_BASE64 என்ற secret-ல் paste செய்யுங்கள்.'
Write-Host 'பிறகு ANDROID_KEYSTORE_PASSWORD secret-ல் நீங்கள் கொடுத்த password-ஐ type செய்யுங்கள்.'
Write-Host 'KingKeys folder-ஐயும் password-ஐயும் பாதுகாப்பான இடத்தில் backup எடுங்கள்.'
