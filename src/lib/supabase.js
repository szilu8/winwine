import { createClient } from '@supabase/supabase-js'

// 🔧 Replace these with your actual Supabase project values
const SUPABASE_URL = 'https://nqfaiuvitarhnilwmmem.supabase.co'
const SUPABASE_ANON_KEY = 'sb_publishable_U8foC1IO3pts5t92QKaCvA_5ceEa7Ho'

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
