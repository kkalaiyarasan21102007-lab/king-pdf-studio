# cap add android-க்குப் பிறகு: camera permission + ScannerPermission plugin (CI-ல் ஓடும்)
import pathlib, shutil
app = pathlib.Path('android/app/src/main')
shutil.copy('native/ScannerPermissionPlugin.java', app / 'java/com/kingcreation/pdfstudio')
manifest = app / 'AndroidManifest.xml'
text = manifest.read_text()
assert '</manifest>' in text
manifest.write_text(text.replace('</manifest>', '''    <uses-permission android:name="android.permission.CAMERA" />
    <uses-feature android:name="android.hardware.camera" android:required="false" />
    <uses-feature android:name="android.hardware.camera.autofocus" android:required="false" />
    <uses-feature android:name="android.hardware.camera.flash" android:required="false" />
</manifest>'''))
