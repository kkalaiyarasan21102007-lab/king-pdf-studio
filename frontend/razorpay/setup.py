# cap add android-க்குப் பிறகு Razorpay native checkout சேர்த்தல் (CI-ல் ஓடும்)
import pathlib, shutil
app = pathlib.Path('android/app')
java = app / 'src/main/java/com/kingcreation/pdfstudio'
for name in ['RazorpayPayPlugin.java', 'MainActivity.java']:
    shutil.copy(f'razorpay/{name}', java / name)
gradle = app / 'build.gradle'
text = gradle.read_text()
assert 'dependencies {' in text
gradle.write_text(text.replace('dependencies {', "dependencies {\n    implementation 'com.razorpay:checkout:1.6.41'", 1))
