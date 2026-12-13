-- Cartão fidelidade: a cliente consulta o próprio cartão com um token pessoal.
-- A função devolve só os dados desse cartão (sem telefone, e-mail, CPF ou outras clientes).
-- A regra de saldo espelha src/lib/loyalty.ts (loyaltyBalance): acúmulos vencidos não contam,
-- resgates são subtraídos e o saldo nunca fica negativo.

create or replace function public.get_loyalty_card(p_slug text, p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  b record;
  c record;
  cfg jsonb;
  model text;
  target numeric;
  validity int;
  today date;
  cutoff text;
  earned numeric := 0;
  redeemed numeric := 0;
  balance numeric := 0;
  movs jsonb := '[]'::jsonb;
begin
  if p_slug is null or p_token is null or length(p_token) < 16 then
    return null;
  end if;

  select id, data into b from public.businesses where slug = p_slug limit 1;
  if not found then
    return null;
  end if;

  select id, data into c
    from public.clients
   where business_id = b.id and data->>'loyaltyToken' = p_token
   limit 1;
  if not found then
    return null;
  end if;

  cfg := coalesce(b.data->'loyalty', '{}'::jsonb);
  model := coalesce(cfg->>'model', 'off');
  target := coalesce(nullif(cfg->>'target', '')::numeric, 10);
  validity := coalesce(nullif(cfg->>'validityDays', '')::int, 0);
  today := (now() at time zone 'America/Sao_Paulo')::date;
  cutoff := case when validity > 0 then (today - validity)::text else null end;

  if model <> 'off' then
    select
      coalesce(sum((m.data->>'units')::numeric) filter (
        where m.data->>'kind' = 'acumulo'
          and (cutoff is null or left(m.data->>'at', 10) >= cutoff)), 0),
      coalesce(sum((m.data->>'units')::numeric) filter (where m.data->>'kind' = 'resgate'), 0)
    into earned, redeemed
    from public.loyalty_movements m
   where m.business_id = b.id and m.data->>'clientId' = c.id;

    balance := greatest(0, earned - redeemed);

    select coalesce(jsonb_agg(s.x), '[]'::jsonb) into movs
      from (
        select jsonb_build_object(
                 'at', m.data->>'at',
                 'kind', m.data->>'kind',
                 'units', (m.data->>'units')::numeric,
                 'description', m.data->>'description') as x
          from public.loyalty_movements m
         where m.business_id = b.id and m.data->>'clientId' = c.id
         order by m.data->>'at' desc
         limit 10
      ) s;
  end if;

  return jsonb_build_object(
    'cardName', coalesce(nullif(cfg->>'cardName', ''), 'Cartão fidelidade'),
    'icon', coalesce(cfg->>'icon', 'scissors'),
    'accent', coalesce(cfg->>'accent', 'rose'),
    'model', model,
    'target', target,
    'reward', coalesce(cfg->>'reward', ''),
    'validityDays', validity,
    'firstName', split_part(coalesce(c.data->>'name', ''), ' ', 1),
    'balance', case when model = 'off' then null else balance end,
    'ready', case when model = 'off' then false else balance >= target end,
    'progress', case when model = 'off' then 0 else least(100, round(balance * 100 / greatest(1, target))) end,
    'movements', movs
  );
end;
$$;

revoke execute on function public.get_loyalty_card(text, text) from public;
grant execute on function public.get_loyalty_card(text, text) to anon, authenticated;
