// Scan-கள் app-ன் சொந்த storage-ல் (IndexedDB). Storage permission தேவையில்லை.
const db = () => new Promise((ok, fail) => {
  const request = indexedDB.open('kps-scans', 1)
  request.onupgradeneeded = () => request.result.createObjectStore('scans', { keyPath: 'id' })
  request.onsuccess = () => ok(request.result)
  request.onerror = () => fail(request.error)
})
async function run(mode, action) {
  const base = await db()
  return new Promise((ok, fail) => {
    const tx = base.transaction('scans', mode)
    const request = action(tx.objectStore('scans'))
    tx.oncomplete = () => { base.close(); ok(request.result) }
    tx.onerror = tx.onabort = () => { base.close(); fail(tx.error) }
  })
}
export const saveScan = (scan) => run('readwrite', (s) => s.put(scan))
export const removeScan = (id) => run('readwrite', (s) => s.delete(id))
export const listScans = async () => (await run('readonly', (s) => s.getAll())).sort((a, b) => b.updated - a.updated)
