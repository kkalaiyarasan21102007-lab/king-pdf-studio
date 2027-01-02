# ஒவ்வொரு APK-ஐயும் திறந்து, மூடிவிடுகிறதா என்று பார்க்கும்
pkg=com.kingcreation.pdfstudio
status=0
# திரையில் உள்ள எழுத்தைத் தேடி அழுத்தும்
tap() {
  for i in 1 2 3 4 5; do
    adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1
    xy=$(adb exec-out cat /sdcard/ui.xml | python3 .github/find.py "$1")
    if [ -n "$xy" ]; then adb shell input tap $xy; sleep 4; return 0; fi
    sleep 3
  done
  echo "tap: '$1' not found"; return 1
}
shot() { adb exec-out screencap -p > "smoke-$name-$1.png"; }

for name in King-PDF-Studio-TEST-debug King-PDF-Studio-amazon; do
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
  # Scanner: permission மறுத்தால் விளக்கத் திரை; அனுமதித்தால் app-க்குள் camera
  tap "Use free tools without login" && tap "Scan" && tap "Scan with camera" && {
    tap "Don.t allow"; shot 3-denied
    tap "Cancel"; tap "Try again"; tap "While using the app"; sleep 6; shot 4-camera
    tap "Book"; shot 5-book; tap "OK"; shot 6-book
    tap "QR Scan"; shot 7-qr
    adb shell input keyevent KEYCODE_BACK; sleep 4; shot 8-back
  }
  # Android back: tab-லிருந்து Home-க்கு வர வேண்டும்; app மூடக்கூடாது
  for tab in Premium Profile; do
    tap "$tab" && { adb shell input keyevent KEYCODE_BACK; sleep 4; shot "9-back-$tab"
      [ -n "$(adb shell pidof $pkg)" ] && adb shell dumpsys activity activities | grep -E "ResumedActivity" | grep -q $pkg \
        && echo "$name: BACK FROM $tab STAYED IN APP" || { echo "$name: BACK FROM $tab LEFT APP"; status=1; }; }
  done
  adb logcat -d | grep -E "FATAL EXCEPTION|AndroidRuntime|Capacitor|chromium.*CONSOLE|Process $pkg" | tail -80 > "smoke-$name.txt"
  if [ -z "$(adb shell pidof $pkg)" ]; then echo "$name: CLOSED"; status=1; else echo "$name: RUNNING"; fi
  cat "smoke-$name.txt"
done
exit $status
