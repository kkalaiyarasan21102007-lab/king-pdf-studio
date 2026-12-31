import { supabase } from './supabase.js'

// Subscription-ஐ server மட்டுமே எழுதும் (RLS). இங்கே படிக்க மட்டும்.
export async function premiumUntil(uid) {
  if (!supabase || !uid) return null
  const { data, error } = await supabase.from('subscriptions').select('expires_at')
    .eq('user_id', uid).eq('status', 'active').gt('expires_at', new Date().toISOString())
    .order('expires_at', { ascending: false }).limit(1)
  if (error) throw error
  return data[0]?.expires_at || null
}
