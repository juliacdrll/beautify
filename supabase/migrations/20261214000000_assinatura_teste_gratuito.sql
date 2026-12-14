-- Assinatura e teste gratuito de 7 dias.
-- Cada negócio tem uma linha em subscriptions. O app só lê. A ativação é manual:
-- o SQL está em supabase/ops/assinaturas_manual.sql (rodado no SQL Editor).
-- Acesso liberado: assinatura ativa, ou teste dentro do prazo.

create table public.subscriptions (
  business_id uuid primary key references public.businesses (id) on delete cascade,
  owner_email text,
  status text not null default 'trial' check (status in ('trial', 'active', 'past_due', 'canceled')),
  trial_ends_at timestamptz not null,
  mp_preapproval_id text unique,
  updated_at timestamptz not null default now()
);

alter table public.subscriptions enable row level security;

create policy "dona lê a própria assinatura" on public.subscriptions for select to authenticated
  using (business_id in (select b.id from public.businesses b where b.owner_id = (select auth.uid())));

grant select on public.subscriptions to authenticated;

-- Novo negócio ganha o teste de 7 dias automaticamente
create or replace function public.create_subscription_for_business()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.subscriptions (business_id, owner_email, trial_ends_at)
  values (
    new.id,
    (select lower(u.email) from auth.users u where u.id = new.owner_id),
    now() + interval '7 days'
  )
  on conflict (business_id) do nothing;
  return new;
end;
$$;

create trigger businesses_create_subscription
  after insert on public.businesses
  for each row execute function public.create_subscription_for_business();

-- Contas que já existem ganham 7 dias a partir da publicação
insert into public.subscriptions (business_id, owner_email, trial_ends_at)
select b.id, (select lower(u.email) from auth.users u where u.id = b.owner_id), now() + interval '7 days'
from public.businesses b
on conflict (business_id) do nothing;

-- Regra central: o acesso aos dados depende da assinatura
create or replace function public.business_has_access(p_business uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.subscriptions s
     where s.business_id = p_business
       and (s.status = 'active' or (s.status = 'trial' and s.trial_ends_at > now()))
  );
$$;

revoke execute on function public.business_has_access(uuid) from public, anon;
grant execute on function public.business_has_access(uuid) to authenticated;

-- Coleções do negócio: leitura e escrita só com acesso liberado
do $$
declare
  t text;
begin
  foreach t in array array['clients','appointments','payments','blocks','expenses','reviews','loyalty_movements','members','automations'] loop
    execute format('drop policy "dona lê" on public.%I', t);
    execute format('drop policy "dona cria" on public.%I', t);
    execute format('drop policy "dona altera" on public.%I', t);
    execute format('drop policy "dona apaga" on public.%I', t);

    execute format($f$
      create policy "dona lê" on public.%1$I for select to authenticated
        using (business_id in (select b.id from public.businesses b where b.owner_id = (select auth.uid()))
               and public.business_has_access(business_id));
      create policy "dona cria" on public.%1$I for insert to authenticated
        with check (business_id in (select b.id from public.businesses b where b.owner_id = (select auth.uid()))
                    and public.business_has_access(business_id));
      create policy "dona altera" on public.%1$I for update to authenticated
        using (business_id in (select b.id from public.businesses b where b.owner_id = (select auth.uid()))
               and public.business_has_access(business_id))
        with check (business_id in (select b.id from public.businesses b where b.owner_id = (select auth.uid()))
                    and public.business_has_access(business_id));
      create policy "dona apaga" on public.%1$I for delete to authenticated
        using (business_id in (select b.id from public.businesses b where b.owner_id = (select auth.uid()))
               and public.business_has_access(business_id));
    $f$, t);
  end loop;
end
$$;
