# cap add android-க்குப் பிறகு Amazon In-App Purchase-ஐச் சேர்த்தல் (CI-ல் ஓடும்)
import pathlib, shutil
app = pathlib.Path('android/app')
java = app / 'src/main/java/com/kingcreation/pdfstudio'
# Amazon build-ல் Razorpay இருக்கக் கூடாது (Amazon தன் IAP மட்டுமே அனுமதிக்கும்)
(java / 'RazorpayPayPlugin.java').unlink(missing_ok=True)
gradle = app / 'build.gradle'
gradle.write_text(gradle.read_text().replace("    implementation 'com.razorpay:checkout:1.6.41'\n", ''))
for name in ['AmazonIapPlugin.java', 'MainActivity.java']:
    shutil.copy(f'amazon/{name}', java / name)

def edit(path, old, new):
    text = path.read_text()
    assert old in text, f'{old!r} not found in {path}'
    path.write_text(text.replace(old, new, 1))

edit(app / 'build.gradle', 'dependencies {', "dependencies {\n    implementation 'com.amazon.device:amazon-appstore-sdk:3.0.9'")
edit(app / 'src/main/AndroidManifest.xml', '</application>', '''    <receiver android:name="com.amazon.device.iap.ResponseReceiver" android:exported="true"
            android:permission="com.amazon.inapp.purchasing.Permission.NOTIFY">
            <intent-filter><action android:name="com.amazon.inapp.purchasing.NOTIFY" /></intent-filter>
        </receiver>
    </application>''')

key = pathlib.Path('amazon/AppstoreAuthenticationKey.pem')
if key.exists():
    assets = app / 'src/main/assets'
    assets.mkdir(parents=True, exist_ok=True)
    shutil.copy(key, assets / key.name)
else:
    print('::warning::AppstoreAuthenticationKey.pem இல்லை - Amazon purchase வேலை செய்யாமல் போகலாம்')
