import { supabase } from './supabase.js'

const KINDS = {
  pdf: ['pdf', 'application/pdf'], docx: ['docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  txt: ['txt', 'text/plain'], jpg: ['image', 'image/jpeg'], jpeg: ['image', 'image/jpeg'], png: ['image', 'image/png'],
}
export const MAX = 25 * 1024 * 1024
const extension = (name) => name.split('.').pop().toLowerCase()
export const canSave = (file) => Boolean(KINDS[extension(file.name)]) && file.size <= MAX

export async function saveFile(uid, file) {
  if (!canSave(file)) throw new Error('BADFILE')
  const ext = extension(file.name)
  const [kind, contentType] = KINDS[ext]
  const path = `${uid}/${crypto.randomUUID()}.${ext}`
  const bucket = supabase.storage.from('documents')
  const upload = await bucket.upload(path, file, { contentType })
  if (upload.error) throw upload.error
  const { error } = await supabase.from('user_documents').insert({ name: file.name.slice(-200), kind, storage_path: path, size_bytes: file.size })
  if (error) { await bucket.remove([path]); throw error }
}
export async function listFiles() {
  const { data, error } = await supabase.from('user_documents').select('id,name,storage_path,size_bytes,created_at').order('created_at', { ascending: false })
  if (error) throw error
  return data
}
export async function fileUrl(doc) {
  const { data, error } = await supabase.storage.from('documents').createSignedUrl(doc.storage_path, 60, { download: doc.name })
  if (error) throw error
  return data.signedUrl
}
export async function deleteFile(doc) {
  const removed = await supabase.storage.from('documents').remove([doc.storage_path])
  if (removed.error) throw removed.error
  const { error } = await supabase.from('user_documents').delete().eq('id', doc.id)
  if (error) throw error
}
