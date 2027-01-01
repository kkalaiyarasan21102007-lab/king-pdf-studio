# Release signing (Amazon Appstore)

## எந்த file-ஐ upload செய்வது
- `King-PDF-Studio-amazon.apk` → Amazon Appstore.
- `King-PDF-Studio-TEST-debug.apk` → சோதனைக்கு மட்டும். Upload செய்தால் debug certificate என்று நிராகரிக்கப்படும்.

## சொந்த release key (ஒருமுறை மட்டும், Windows)
1. GitHub-ல் இருந்து `tools/create-release-key.ps1` download செய்யவும்.
2. அந்த folder-ல் PowerShell திறந்து: `powershell -ExecutionPolicy Bypass -File .\create-release-key.ps1`
3. Password கேட்கும் (6+ எழுத்துகள்). நீங்களே type செய்யவும்; யாருக்கும் அனுப்ப வேண்டாம்.
4. https://github.com/kkalaiyarasan21102007-lab/king-pdf-studio/settings/secrets/actions → New repository secret:
   - `ANDROID_KEYSTORE_BASE64` → Ctrl+V
   - `ANDROID_KEYSTORE_PASSWORD` → அதே password
5. Actions → Android APK → Run workflow. Release-ல் வரும் amazon APK உங்கள் key-யால் sign ஆகியிருக்கும்.

Key file-ஐ repo-வில் போடக் கூடாது (repo public). `C:\Users\<நீங்கள்>\KingKeys`-ஐயும் password-ஐயும் backup எடுக்கவும்; தொலைந்தால் மீட்க முடியாது.
Secrets இல்லாவிட்டால் ஒருமுறை பயன்படும் தற்காலிக release key-யால் sign ஆகும் (debug அல்ல).

## சரிபார்த்தல்
`keytool -printcert -jarfile King-PDF-Studio-amazon.apk` → `Owner: CN=King Creation...` வர வேண்டும்; `Android Debug` வரக் கூடாது.
Build-ல் debug certificate அல்லது debuggable APK இருந்தால் workflow தோல்வியடையும்.

## Amazon upload
1. developer.amazon.com/apps-and-games/console → King PDF Studio.
2. நிராகரிக்கப்பட்ட release-ஐத் திறக்கவும் (அல்லது புதிய version).
3. APK பகுதியில் பழைய file-ஐ நீக்கி `King-PDF-Studio-amazon.apk` upload செய்யவும்.
4. Release notes, device support சரிபார்த்து Submit.
