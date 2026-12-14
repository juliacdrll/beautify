-- Liberação manual de assinaturas (rodar no SQL Editor do Supabase, depois de conferir o pagamento no Mercado Pago).
-- Troque o e-mail pelo da conta da cliente (é o e-mail do cadastro no BEAUTIFY).

-- 1) Ver a situação da conta
select s.owner_email, s.status, s.trial_ends_at
  from public.subscriptions s
 where s.owner_email = 'email@cliente.com';

-- 2) Liberar assinatura (pagamento confirmado)
update public.subscriptions
   set status = 'active', updated_at = now()
 where owner_email = 'email@cliente.com';

-- 3) Suspender (pagamento atrasado ou cancelado)
update public.subscriptions
   set status = 'canceled', updated_at = now()
 where owner_email = 'email@cliente.com';

-- 4) Dar mais tempo de teste (ex.: mais 7 dias)
update public.subscriptions
   set trial_ends_at = trial_ends_at + interval '7 days', updated_at = now()
 where owner_email = 'email@cliente.com';
