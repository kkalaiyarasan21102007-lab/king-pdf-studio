import { registerPlugin } from '@capacitor/core'
import { isNative } from './native.js'

const Permission = registerPlugin('ScannerPermission')
// Android-ல் permission கேட்டல்; website-ல் getUserMedia-வே கேட்கும்
export async function askCamera() {
  if (!isNative) return true
  let { camera } = await Permission.checkPermissions()
  if (camera !== 'granted') ({ camera } = await Permission.requestPermissions({ permissions: ['camera'] }))
  return camera === 'granted'
}
export const openSettings = () => Permission.openSettings()
