import { registerPlugin } from '@capacitor/core'
import { api } from './pay.js'

const AmazonIap = registerPlugin('AmazonIap')
export const SKU = 'com.kingcreation.pdfstudio.premium.monthly'

async function confirm(userId, receiptId) {
  const out = await api('amazon-verify', { userId, receiptId })
  await AmazonIap.fulfill({ receiptId })
  return out
}
// Amazon account-ல் ஏற்கனவே உள்ள subscription-ஐ மீட்டல் / புதுப்பித்தல்
export async function restore() {
  await api('amazon-verify', { check: true })
  const { userId, receiptIds } = await AmazonIap.restore()
  let active = false
  for (const receiptId of receiptIds) active = (await confirm(userId, receiptId)).active || active
  return active
}
export async function buy() {
  // Server தயாராக இல்லையென்றால் பணம் வசூலிக்கவே கூடாது
  await api('amazon-verify', { check: true })
  try {
    const { userId, receiptId } = await AmazonIap.purchase({ sku: SKU })
    await confirm(userId, receiptId)
  } catch (e) {
    if (e.message !== 'ALREADY_PURCHASED' || !(await restore())) throw e
  }
}
