import { createClient } from '@supabase/supabase-js'

// A chave "publishable" é pública por definição: ela vai para o navegador de qualquer jeito.
// Quem protege os dados são as regras de acesso (RLS) do banco, em supabase/migrations.
// Para apontar para outro projeto, defina VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY.
const url = import.meta.env.VITE_SUPABASE_URL || 'https://xvpmedxgxzlfacuitnze.supabase.co'
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_D4N5CQjyV8iVAu9ecacdxg_bHMEUSKG'

export const supabase = createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
})
