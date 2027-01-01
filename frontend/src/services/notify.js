import { LocalNotifications } from '@capacitor/local-notifications'
import { isNative } from './native.js'

const DAY = 86400000
// Android 13+ இல் app முதலில் திறக்கும்போது permission கேட்கும்
let permission
export const askNotifications = () => {
  if (!isNative) return Promise.resolve(false)
  permission ||= LocalNotifications.requestPermissions().then((r) => r.display === 'granted').catch(() => false)
  return permission
}
// Premium முடிவதற்கு 3 நாள் முன் phone-லேயே நினைவூட்டல்
export async function remindExpiry(until, a) {
  if (!until || !(await askNotifications())) return
  const at = new Date(new Date(until).getTime() - 3 * DAY)
  try {
    await LocalNotifications.cancel({ notifications: [{ id: 1 }] })
    if (at > new Date()) await LocalNotifications.schedule({ notifications: [{ id: 1, title: 'King PDF Premium', body: a.remind, schedule: { at } }] })
  } catch { /* notification இல்லையென்றாலும் app தொடரும் */ }
}
