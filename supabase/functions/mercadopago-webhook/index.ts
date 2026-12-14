// Recebe as notificações de assinatura do Mercado Pago e atualiza public.subscriptions.
// O status não vem da notificação: a função consulta a assinatura na API do Mercado Pago,
// com o token guardado como segredo. Assim, um aviso falso não libera acesso.
//
// Segredos necessários (Supabase > Edge Functions > Secrets):
//   MP_ACCESS_TOKEN            token de produção do Mercado Pago
// SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY já existem nas funções.

import { createClient } from 'npm:@supabase/supabase-js@2'

const MP_TOKEN = Deno.env.get('MP_ACCESS_TOKEN')!
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
})

// Status do Mercado Pago -> status do BEAUTIFY
const STATUS: Record<string, 'active' | 'past_due' | 'canceled'> = {
  authorized: 'active',
  paused: 'past_due',
  cancelled: 'canceled',
}

Deno.serve(async (req) => {
  const url = new URL(req.url)
  let body: { type?: string; data?: { id?: string } } = {}
  try {
    body = await req.json()
  } catch {
    // notificações por query string não têm corpo
  }
  const topic = body.type ?? url.searchParams.get('type') ?? url.searchParams.get('topic') ?? ''
  const id = body.data?.id ?? url.searchParams.get('data.id') ?? url.searchParams.get('id')

  // Só nos interessam as notificações de assinatura (preapproval)
  if (!id || !topic.includes('preapproval')) {
    return new Response('ignorado', { status: 200 })
  }

  try {
    const res = await fetch(`https://api.mercadopago.com/preapproval/${id}`, {
      headers: { Authorization: `Bearer ${MP_TOKEN}` },
    })
    if (!res.ok) throw new Error(`Mercado Pago respondeu ${res.status}`)
    const pre = (await res.json()) as { status: string; payer_email?: string }

    const status = STATUS[pre.status]
    const email = pre.payer_email?.trim().toLowerCase()
    if (!status || !email) return new Response('sem alteração', { status: 200 })

    // O e-mail que pagou precisa ser o e-mail da conta do BEAUTIFY
    const { data, error } = await admin
      .from('subscriptions')
      .update({ status, mp_preapproval_id: id, updated_at: new Date().toISOString() })
      .eq('owner_email', email)
      .select('business_id')
    if (error) throw error
    if (!data || data.length === 0) {
      console.warn('[mp] pagamento sem conta correspondente', email)
    }
    return new Response('ok', { status: 200 })
  } catch (err) {
    console.error('[mp] falha ao processar', err)
    // 500 faz o Mercado Pago tentar de novo
    return new Response('erro', { status: 500 })
  }
})
