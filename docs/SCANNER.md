# App-க்குள் Document & Book Scanner

## அமைப்பு
`pages/Scanner.jsx` (பக்கங்கள், crop, filter, PDF/JPG/PNG, OCR) → `components/CameraScanner.jsx` (live preview: `getUserMedia`, Capacitor WebView-க்குள்ளேயே) → `utils/ocr/image.js` (விளிம்பு கண்டறிதல், perspective, filters).
- `services/scanStore.js`: IndexedDB-ல் சேமித்த scan-கள்.
- `services/camera.js` + `native/ScannerPermissionPlugin.java`: camera permission, "Open App Settings".
- `hooks.js`: Android back button.

## Dependencies
`@capacitor/app` (back button), `jsqr` (QR படித்தல், phone-லேயே) புதியவை. ML Kit Document Scanner பயன்படுத்தவில்லை: அது Google-ன் தனித் திரையைத் திறக்கும், Fire device-ல் கிடைக்காது, book mode இல்லை.

## Permissions
AndroidManifest (`native/setup.py` சேர்க்கிறது):

    <uses-permission android:name="android.permission.CAMERA" />
    <uses-feature android:name="android.hardware.camera" android:required="false" />
    <uses-feature android:name="android.hardware.camera.autofocus" android:required="false" />
    <uses-feature android:name="android.hardware.camera.flash" android:required="false" />

Storage/Photos permission தேவையில்லை: import-க்கு system picker, சேமிப்பு app-க்குள், export-க்கு share sheet.

iOS (project இன்னும் உருவாக்கப்படவில்லை; Mac தேவை). Info.plist:

    <key>NSCameraUsageDescription</key><string>Scan documents and book pages.</string>
    <key>NSPhotoLibraryUsageDescription</key><string>Import pictures to scan.</string>

## வரம்புகள்
வளைந்த புத்தகப் பக்கங்கள் நேராக்கப்படாது. Flash, முழுத் தெளிவு photo சில phone-களில் கிடைக்காமல் போகலாம்.

## Modes
- ID Card: முன், பின் இரண்டும் ஒரே A4 பக்கத்தில்.
- Document, Book: auto processing தேர்வு (விளிம்பு + filter / filter மட்டும் / எதுவும் இல்லை).
- Signature: பின்னணி இல்லாத PNG.
- QR Scan: உரை / link. Link தானாகத் திறக்காது; "Open link" அழுத்த வேண்டும்.

## PDF முழுத்திரை viewer
`components/FullViewer.jsx`: swipe, pinch/double tap zoom, பக்கத்துக்குத் தாவ slider, இரவு mode, share, விட்ட பக்கத்திலிருந்து தொடர்தல்.
