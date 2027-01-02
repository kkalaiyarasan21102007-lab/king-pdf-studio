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

// பயனர் தானே வைக்கும் நினைவூட்டல்கள் (id 1 = premium, அதனால் 100-க்கு மேல்)
export async function addReminder(body, at) {
  if (!(await LocalNotifications.requestPermissions().then((r) => r.display === 'granted'))) throw new Error('DENIED')
  const id = 100 + (Math.floor(Date.now() / 1000) % 1000000000)
  await LocalNotifications.schedule({ notifications: [{ id, title: 'King PDF Studio', body, schedule: { at, allowWhileIdle: true }, extra: { at: at.toISOString() } }] })
}
export async function listReminders() {
  if (!isNative) return []
  const { notifications } = await LocalNotifications.getPending()
  return notifications.filter((n) => n.id >= 100).map((n) => ({ id: n.id, body: n.body, at: n.extra?.at || n.schedule?.at })).sort((a, b) => new Date(a.at) - new Date(b.at))
}
export const cancelReminder = (id) => LocalNotifications.cancel({ notifications: [{ id }] })
