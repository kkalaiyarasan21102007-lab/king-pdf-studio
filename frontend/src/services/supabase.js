import { createClient } from '@supabase/supabase-js'
const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY
// key இல்லையென்றால் null: free tools பக்கம் தொடர்ந்து வேலை செய்யும்
export const supabase = url && key ? createClient(url, key) : null
