// Android APK-க்குள் மட்டும் தேவையானவை
import { Capacitor } from '@capacitor/core'
import { Directory, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { App } from '@capacitor/app'

export const isNative = Capacitor.isNativePlatform()
// Android back button: முந்தைய திரை இருந்தால் அங்கே; இல்லையென்றால் app-லிருந்து வெளியேறு
if (isNative) App.addListener('backButton', ({ canGoBack }) => (canGoBack ? window.history.back() : App.exitApp()))
export const WEB_URL = 'https://king-pdf-studio.vercel.app'
export const siteUrl = () => (isNative ? WEB_URL : window.location.origin)

// WebView-ல் download link வேலை செய்யாது; file-ஐ எழுதி Android share sheet-ஐத் திறக்கிறோம்
export async function saveNative(file) {
  const data = await new Promise((ok, fail) => {
    const reader = new FileReader()
    reader.onload = () => ok(String(reader.result).split(',')[1])
    reader.onerror = () => fail(reader.error)
    reader.readAsDataURL(file)
  })
  const { uri } = await Filesystem.writeFile({ path: file.name, data, directory: Directory.Cache })
  try { await Share.share({ files: [uri] }) } catch (e) { if (!/cancel/i.test(e.message)) throw e }
}
