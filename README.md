# King PDF Studio — Phase 1 (Mobile மூலம்)

## தேவையானவை (இலவசம்)
- GitHub account
- Phone browser (Chrome)

## Folder அமைப்பு
- frontend/  → React app (components, pages, data, services, utils/pdf, utils/ocr)
- backend/   → Express API (Phase 2 முதல்)
- database/  → Supabase SQL (Phase 2)
- docs/      → ஆவணங்கள்
- android/   → Phase 9-ல் Capacitor தானாக உருவாக்கும்

## படிகள்
1. github.com-ல் account உருவாக்கி login செய்யுங்கள்.
2. "New repository" → பெயர்: king-pdf-studio → "Add a README" tick செய்து Create.
3. Repository-ல் Code → Codespaces → "Create codespace on main".
4. இடது பக்க Explorer-ல் long-press → Upload → king-pdf-studio-phase1-v2.zip.
5. கீழே Terminal-ல் ஒவ்வொரு வரியாக:

       unzip -o king-pdf-studio-phase1-v2.zip
       cp -r king-pdf-studio/. .
       cd frontend
       npm install
       npm run dev

6. "Open in Browser" வந்தால் அழுத்துங்கள் (அல்லது Ports → 5173).

## குறிப்புகள்
- Codespaces-க்கு மாதாந்திர இலவச வரம்பு உண்டு. வேலை முடிந்ததும் Stop செய்யுங்கள்.
- Error வந்தால் screenshot அனுப்புங்கள்.

## Phase 2 — Login + Database
1. supabase.com → project → SQL Editor → `database/001_init.sql` paste → Run. பிறகு `database/002_storage.sql` → Run.
2. Project Settings → API → Project URL, anon/publishable key copy செய்யுங்கள்.
3. Terminal (frontend folder-ல்): `cp .env.example .env` → .env-ல் இரண்டையும் paste செய்யுங்கள். service_role key-ஐ இங்கே ஒருபோதும் போடாதீர்கள்.
4. Supabase → Authentication → URL Configuration → Site URL மற்றும் Redirect URLs-ல் உங்கள் Codespaces app address சேர்க்கவும்.
5. `npm install` → `npm run dev`
(Supabase இலவச email அனுப்புதலுக்கு மணிநேர வரம்பு உண்டு. வெளியீட்டுக்கு முன் சொந்த SMTP சேர்க்க வேண்டும்.)

## Phase 3 — PDF tools
Viewer, PDF to Image/Text/ZIP, Image to PDF, Text to PDF, Share, Info. எல்லாம் browser-லேயே நடக்கும். Supabase key இல்லாமலும் வேலை செய்யும்.

## Phase 4 — Scanner + OCR
Camera/Gallery -> 4 மூலை crop -> நிழல் நீக்கம் -> Tamil+English OCR (tesseract.js) -> திருத்தம் -> DOCX/TXT/PDF.
முதல் OCR-க்கு இணையம் தேவை (language data பதிவிறக்கம்).

## Phase 5-9
- Text Editor, Notepad, Premium editing tools, My Files, Admin panel, Android APK.
- Database: `database/003_payments_admin.sql` (Supabase project-ல் ஏற்கனவே apply ஆகியது).
- Payment: Vercel → Settings → Environment Variables: `SUPABASE_SERVICE_ROLE_KEY`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`; பிறகு Redeploy.
- Razorpay webhook URL: `https://king-pdf-studio.vercel.app/api/webhook` (events: payment.captured, payment.failed).
- Admin ஆக: Supabase SQL editor-ல் `insert into public.admins select id from auth.users where email = 'உங்கள்-email';`
- APK: GitHub → Releases (Actions தானாக உருவாக்கும்). இது test (debug) APK; Play Store-க்கு signed AAB தேவை.
- Premium பூட்டு app-க்குள் நடக்கிறது; PDF வேலை phone-லேயே நடப்பதால் தொழில்நுட்பம் தெரிந்தவர் அதைத் தாண்ட முடியும். Payment உறுதிப்படுத்துதல் server-ல் நடக்கிறது.

## Amazon In-App Purchase (Premium ₹5)
- Amazon console: subscription SKU `com.kingcreation.pdfstudio.premium.monthly` (parent `com.kingcreation.pdfstudio.premium`).
- Console-ன் Public Key → `frontend/amazon/AppstoreAuthenticationKey.pem`.
- Vercel env: `SUPABASE_SERVICE_ROLE_KEY`, `AMAZON_SHARED_SECRET` (chat/GitHub-ல் போடாதீர்கள்).
- Database: `database/005_amazon_iap.sql`. சோதனைக்கு Amazon App Tester + Fire device தேவை.

## App-க்குள் Razorpay payment (Android APK)
- `frontend/razorpay/` native checkout-ஐ test APK-ல் சேர்க்கிறது (Amazon APK-ல் நீக்கப்படும்).
- Vercel env: `SUPABASE_SERVICE_ROLE_KEY`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` சேர்த்து Redeploy. புதிய APK தேவையில்லை.
- சோதனைக்கு `rzp_test_` keys; உண்மையான பணத்துக்கு `rzp_live_` keys (Razorpay KYC தேவை).

## Scanner, signing
- docs/SCANNER.md, docs/RELEASE-SIGNING.md
- Amazon-க்கு King-PDF-Studio-amazon.apk மட்டும் upload செய்யவும்.

## King Redeem
- Premium பக்கத்தில் redeem code / gift card. அமைப்பு: database/006_redeem.sql.
- புதிய code-ஐ Supabase SQL editor-ல் சேர்க்கவும்; repo public என்பதால் code-களை file-ல் எழுதாதீர்கள்.
