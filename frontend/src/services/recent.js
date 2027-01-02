// சமீபத்தில் செய்த files: இந்தச் சாதனத்தில் மட்டும் (IndexedDB). account வாரியாகத் தனித்தனி
const MAX_COUNT = 8
const MAX_TOTAL = 60 * 1024 * 1024

const db = () => new Promise((ok, fail) => {
  const request = indexedDB.open('kps-recent', 1)
  request.onupgradeneeded = () => request.result.createObjectStore('files', { keyPath: 'id' })
  request.onsuccess = () => ok(request.result)
  request.onerror = () => fail(request.error)
})
async function run(mode, action) {
  const base = await db()
  return new Promise((ok, fail) => {
    const tx = base.transaction('files', mode)
    const request = action(tx.objectStore('files'))
    tx.oncomplete = () => { base.close(); ok(request?.result) }
    tx.onerror = tx.onabort = () => { base.close(); fail(tx.error) }
  })
}
const all = async () => (await run('readonly', (s) => s.getAll())).sort((a, b) => b.time - a.time)

export const listRecent = async (owner) => (await all()).filter((r) => r.owner === owner)
export const removeRecent = (id) => run('readwrite', (s) => s.delete(id))

export async function addRecent(file, owner) {
  if (file.size > MAX_TOTAL) return
  const id = `${owner}|${file.name}|${file.size}|${file.lastModified}`
  await run('readwrite', (s) => s.put({ id, owner, name: file.name, type: file.type, size: file.size, time: Date.now(), blob: file }))
  // பழையவற்றை நீக்கி இடம் கட்டுப்படுத்துதல்
  let total = 0
  const old = (await all()).filter((r, i) => (total += r.size) > MAX_TOTAL || i >= MAX_COUNT)
  for (const r of old) await removeRecent(r.id)
}
