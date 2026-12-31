import { supabase } from './supabase.js'

// Local-first: முதலில் phone-ல் சேமிப்பு, login இருந்தால் cloud-க்கு sync.
// ஒவ்வொரு user-க்கும் தனி சேமிப்பு.
const key = (uid) => `notes:${uid || 'guest'}`
export function readNotes(uid) { try { return JSON.parse(localStorage.getItem(key(uid))) || [] } catch { return [] } }
export function writeNotes(uid, notes) { localStorage.setItem(key(uid), JSON.stringify(notes)) }

export function adoptGuestNotes(uid) {
  const guest = readNotes()
  if (!uid || !guest.length) return
  writeNotes(uid, [...readNotes(uid), ...guest.map((n) => ({ ...n, dirty: true }))])
  localStorage.removeItem(key())
}

const COLUMNS = 'id,title,body,category,pinned,updated_at'

async function run(uid) {
  const pending = readNotes(uid).filter((n) => n.dirty)
  const gone = pending.filter((n) => n.deleted).map((n) => n.id)
  const changed = pending.filter((n) => !n.deleted).map(({ dirty, deleted, ...n }) => n)
  if (gone.length) { const { error } = await supabase.from('notes').delete().in('id', gone); if (error) throw error }
  if (changed.length) { const { error } = await supabase.from('notes').upsert(changed); if (error) throw error }
  const { data, error } = await supabase.from('notes').select(COLUMNS)
  if (error) throw error
  // Sync நடக்கும்போது செய்த மாற்றங்கள் அழியாமல் வைத்திருத்தல்
  const sent = new Map(pending.map((n) => [n.id, n.updated_at]))
  const newer = readNotes(uid).filter((n) => n.dirty && sent.get(n.id) !== n.updated_at)
  const merged = new Map(data.map((n) => [n.id, n]))
  newer.forEach((n) => merged.set(n.id, n))
  const notes = [...merged.values()]
  writeNotes(uid, notes)
  return notes
}

let queue = Promise.resolve()
export function syncNotes(uid) {
  const next = queue.then(() => run(uid))
  queue = next.catch(() => {})
  return next
}
