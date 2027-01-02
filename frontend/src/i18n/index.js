// புதிய மொழி சேர்க்க: இங்கே ஒரு object சேர்த்து, languages பட்டியலில் ready: true செய்யுங்கள்.
export const strings = {
  en: {
    welcome: 'Welcome back. What would you like to do?', recent: 'Recent files', remove: 'Remove', search: 'Search tools', free: 'Free Tools', editor: 'Premium Editor',
    none: 'No tools found.', soon: 'This will be built in Phase {n}.', close: 'Close',
    premiumSub: 'Unlock every PDF editing tool', perMonth: 'per month', isPremium: '{name} is a Premium feature.',
    payLater: 'Payments will be added in Phase 7.', later: 'Maybe later',
    benefits: ['Merge and split PDF', 'Add or remove passwords', 'Signature and watermark', 'Edit, annotate, highlight', 'Compress, crop, rotate'],
    settings: 'Settings', language: 'Language', chooseLang: 'Choose your app language', comingSoon: 'Coming soon', selected: 'Selected', back: 'Back',
    nav: { home: 'Home', premium: 'Premium', scan: 'Scan', files: 'Files', profile: 'Profile' },
    pages: { premium: 'Premium', scan: 'Book Scanner', files: 'My Files', profile: 'Profile & Settings', editor: 'Text Editor', notepad: 'Notepad', reminder: 'Reminder' },
    tools: {},
  },
  ta: {
    recent: 'சமீபத்திய files', remove: 'நீக்கு', welcome: 'வணக்கம்! இன்று என்ன செய்யலாம்?', search: 'Tool தேடுங்கள்', free: 'இலவச Tools', editor: 'Premium எடிட்டர்',
    none: 'எந்த tool-ம் கிடைக்கவில்லை.', soon: 'இது Phase {n}-ல் உருவாக்கப்படும்.', close: 'மூடு',
    premiumSub: 'எல்லா PDF editing tools-ம் திறக்கும்', perMonth: 'ஒரு மாதத்திற்கு', isPremium: '{name} ஒரு Premium வசதி.',
    payLater: 'Payment வசதி Phase 7-ல் சேர்க்கப்படும்.', later: 'பிறகு பார்க்கலாம்',
    benefits: ['PDF இணைத்தல், பிரித்தல்', 'Password சேர்க்க / நீக்க', 'கையொப்பம், watermark', 'திருத்தம், குறிப்பு, highlight', 'சுருக்குதல், வெட்டுதல், சுழற்றுதல்'],
    settings: 'அமைப்புகள்', language: 'மொழி', chooseLang: 'App மொழியைத் தேர்ந்தெடுக்கவும்', comingSoon: 'விரைவில்', selected: 'தேர்வு', back: 'பின்செல்',
    nav: { home: 'முகப்பு', premium: 'Premium', scan: 'ஸ்கேன்', files: 'கோப்புகள்', profile: 'கணக்கு' },
    pages: { premium: 'Premium', scan: 'புத்தக ஸ்கேனர்', files: 'என் கோப்புகள்', profile: 'கணக்கு & அமைப்புகள்', editor: 'Text Editor', notepad: 'Notepad', reminder: 'Reminder' },
    tools: { 'PDF to Word': 'PDF → Word', 'Word to PDF': 'Word → PDF', 'Page Numbers': 'பக்க எண்', 'Open PDF': 'PDF திற', 'PDF to Image': 'PDF → படம்', 'PDF to Text': 'PDF → உரை', 'Image to PDF': 'படம் → PDF', 'Text to PDF': 'உரை → PDF', Scanner: 'ஸ்கேனர்', 'Share PDF': 'PDF பகிர்', 'PDF Info': 'PDF விவரம்', 'Merge PDF': 'PDF இணை', 'Split PDF': 'PDF பிரி', Compress: 'சுருக்கு', Rotate: 'சுழற்று', Crop: 'வெட்டு' },
  },
}
export const languages = [
  ['en', 'English', 'English', true], ['ta', 'தமிழ்', 'Tamil', true], ['hi', 'हिन्दी', 'Hindi'], ['te', 'తెలుగు', 'Telugu'],
  ['ml', 'മലയാളം', 'Malayalam'], ['kn', 'ಕನ್ನಡ', 'Kannada'], ['bn', 'বাংলা', 'Bengali'], ['mr', 'मराठी', 'Marathi'],
  ['gu', 'ગુજરાતી', 'Gujarati'], ['pa', 'ਪੰਜਾਬੀ', 'Punjabi'], ['ur', 'اردو', 'Urdu'], ['ar', 'العربية', 'Arabic'],
  ['es', 'Español', 'Spanish'], ['fr', 'Français', 'French'], ['de', 'Deutsch', 'German'], ['pt', 'Português', 'Portuguese'],
  ['zh', '中文', 'Chinese'], ['ja', '日本語', 'Japanese'],
]
