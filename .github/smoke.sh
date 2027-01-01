# ஒவ்வொரு APK-ஐயும் திறந்து, மூடிவிடுகிறதா என்று பார்க்கும்
pkg=com.kingcreation.pdfstudio
status=0
for name in King-PDF-Studio King-PDF-Studio-amazon; do
  adb uninstall $pkg >/dev/null 2>&1
  adb install "$name.apk" || { echo "$name: INSTALL FAILED"; status=1; continue; }
  adb logcat -c
  adb shell am start -W -n $pkg/.MainActivity
  sleep 25
  adb exec-out screencap -p > "smoke-$name-1.png"
  # notification permission கேட்டால் அனுமதித்தபின் மீண்டும் பார்
  adb shell pm grant $pkg android.permission.POST_NOTIFICATIONS
  adb shell input keyevent KEYCODE_BACK
  adb shell am start -W -n $pkg/.MainActivity
  sleep 10
  adb exec-out screencap -p > "smoke-$name-2.png"
  adb logcat -d | grep -E "FATAL EXCEPTION|AndroidRuntime|Capacitor|chromium.*CONSOLE|Process $pkg" | tail -80 > "smoke-$name.txt"
  if [ -z "$(adb shell pidof $pkg)" ]; then echo "$name: CLOSED"; status=1; else echo "$name: RUNNING"; fi
  cat "smoke-$name.txt"
done
exit $status
