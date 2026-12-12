-- Página pública: devolve só o necessário para mostrar o catálogo e calcular horários livres.
-- Nenhum nome, telefone ou observação de cliente sai daqui.
-- (SECURITY DEFINER de propósito: é a única porta para quem não tem login.)
create or replace function public.get_public_catalog(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with b as (
    select id, data from public.businesses where slug = p_slug limit 1
  ), today as (
    select (now() at time zone 'America/Sao_Paulo')::date as d
  )
  select case when not exists (select 1 from b) then null else jsonb_build_object(
    'business', (select (data - 'ownerId') || jsonb_build_object('id', b.id, 'ownerId', '') from b),
    'appointments', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', a.id, 'businessId', a.business_id, 'clientId', '', 'serviceId', a.data->>'serviceId',
        'date', a.data->>'date', 'time', a.data->>'time',
        'duration', (a.data->>'duration')::int, 'prepTime', coalesce((a.data->>'prepTime')::int, 0),
        'price', 0, 'paymentExpected', '', 'notes', '', 'status', a.data->>'status',
        'technical', '{}'::jsonb, 'history', '[]'::jsonb, 'createdAt', a.data->>'createdAt'))
      from public.appointments a, b, today
      where a.business_id = b.id
        and a.data->>'status' in ('pendente', 'confirmado', 'concluido')
        and (a.data->>'date') >= today.d::text
        and (a.data->>'date') <= (today.d + 60)::text
    ), '[]'::jsonb),
    'blocks', coalesce((
      select jsonb_agg(jsonb_build_object('id', k.id, 'businessId', k.business_id, 'date', k.data->>'date',
        'start', k.data->>'start', 'end', k.data->>'end', 'reason', '', 'createdAt', k.data->>'createdAt'))
      from public.blocks k, b, today
      where k.business_id = b.id and (k.data->>'date') >= today.d::text
    ), '[]'::jsonb),
    'reviews', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'businessId', r.business_id, 'appointmentId', '', 'clientId', '',
        'rating', (r.data->>'rating')::int, 'comment', coalesce(r.data->>'comment', ''),
        'response', coalesce(r.data->>'response', ''), 'createdAt', r.data->>'createdAt'))
      from public.reviews r, b
      where r.business_id = b.id
    ), '[]'::jsonb)
  ) end
$$;

-- Agendamento feito pela cliente na página pública. Valida tudo no servidor:
-- serviço do catálogo, expediente, intervalo, bloqueios e choque com outros horários.
create or replace function public.book_public(
  p_slug text, p_service_id text, p_date date, p_time text,
  p_name text, p_phone text, p_consent boolean
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_biz record;
  v_service jsonb;
  v_day jsonb;
  v_today date := (now() at time zone 'America/Sao_Paulo')::date;
  v_name text := btrim(coalesce(p_name, ''));
  v_phone text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  v_start int;
  v_duration int;
  v_prep int;
  v_client_id text;
  v_appt jsonb;
  v_now text := to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
  v_weekday text := (array['dom','seg','ter','qua','qui','sex','sab'])[extract(dow from p_date)::int + 1];
begin
  select id, data into v_biz from public.businesses where slug = p_slug;
  if not found then raise exception 'Página não encontrada.'; end if;

  select s into v_service from jsonb_array_elements(v_biz.data->'services') s where s->>'id' = p_service_id;
  if v_service is null then raise exception 'Escolha um serviço.'; end if;
  if v_name = '' or length(v_name) > 120 then raise exception 'Informe seu nome.'; end if;
  if length(v_phone) < 10 or length(v_phone) > 13 then raise exception 'Informe um telefone válido com DDD.'; end if;
  if not coalesce(p_consent, false) then raise exception 'Autorize o contato pelo WhatsApp para confirmar o agendamento.'; end if;
  if p_date < v_today or p_date > v_today + 60 then raise exception 'Escolha uma data dentro dos próximos dias.'; end if;
  if p_time !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then raise exception 'Horário inválido.'; end if;

  v_start := split_part(p_time, ':', 1)::int * 60 + split_part(p_time, ':', 2)::int;
  v_duration := (v_service->>'duration')::int;
  v_prep := coalesce((v_service->>'prepTime')::int, 0);
  v_day := v_biz.data->'schedule'->v_weekday;

  if v_day is null or not coalesce((v_day->>'open')::boolean, false) then
    raise exception 'Este horário não está mais disponível. O estabelecimento não atende neste dia.';
  end if;
  if v_start < split_part(v_day->>'start', ':', 1)::int * 60 + split_part(v_day->>'start', ':', 2)::int
     or v_start + v_duration > split_part(v_day->>'end', ':', 1)::int * 60 + split_part(v_day->>'end', ':', 2)::int then
    raise exception 'Este horário não está mais disponível. Fora do horário de atendimento.';
  end if;
  if coalesce(v_day->>'breakStart', '') <> '' and coalesce(v_day->>'breakEnd', '') <> ''
     and v_start < split_part(v_day->>'breakEnd', ':', 1)::int * 60 + split_part(v_day->>'breakEnd', ':', 2)::int
     and v_start + v_duration > split_part(v_day->>'breakStart', ':', 1)::int * 60 + split_part(v_day->>'breakStart', ':', 2)::int then
    raise exception 'Este horário não está mais disponível. Conflito com o intervalo.';
  end if;

  -- Trava o negócio para dois pedidos simultâneos não pegarem o mesmo horário
  perform 1 from public.businesses where id = v_biz.id for update;

  if exists (
    select 1 from public.blocks k
    where k.business_id = v_biz.id and k.data->>'date' = p_date::text
      and split_part(k.data->>'start', ':', 1)::int * 60 + split_part(k.data->>'start', ':', 2)::int < v_start + v_duration + v_prep
      and split_part(k.data->>'end', ':', 1)::int * 60 + split_part(k.data->>'end', ':', 2)::int > v_start
  ) or exists (
    select 1 from public.appointments a
    where a.business_id = v_biz.id and a.data->>'date' = p_date::text
      and a.data->>'status' in ('pendente', 'confirmado', 'concluido')
      and split_part(a.data->>'time', ':', 1)::int * 60 + split_part(a.data->>'time', ':', 2)::int < v_start + v_duration + v_prep
      and split_part(a.data->>'time', ':', 1)::int * 60 + split_part(a.data->>'time', ':', 2)::int
          + (a.data->>'duration')::int + coalesce((a.data->>'prepTime')::int, 0) > v_start
  ) then
    raise exception 'Este horário não está mais disponível. Escolha outro.';
  end if;

  select c.id into v_client_id from public.clients c
  where c.business_id = v_biz.id and regexp_replace(coalesce(c.data->>'phone', ''), '\D', '', 'g') = v_phone
  limit 1;

  if v_client_id is null then
    v_client_id := gen_random_uuid()::text;
    insert into public.clients (business_id, id, data) values (v_biz.id, v_client_id, jsonb_build_object(
      'id', v_client_id, 'businessId', v_biz.id, 'name', v_name, 'phone', v_phone, 'notes', '',
      'preferredDays', '[]'::jsonb, 'preferredPeriod', '', 'contactConsent', true, 'createdAt', v_now));
  end if;

  v_appt := jsonb_build_object(
    'id', gen_random_uuid()::text, 'businessId', v_biz.id, 'clientId', v_client_id, 'serviceId', p_service_id,
    'date', p_date::text, 'time', p_time, 'duration', v_duration, 'prepTime', v_prep,
    'price', (v_service->>'price')::numeric, 'paymentExpected', '', 'notes', '', 'status', 'pendente',
    'technical', '{}'::jsonb,
    'history', jsonb_build_array(jsonb_build_object('at', v_now, 'action', 'Solicitado pela cliente pela página pública', 'by', 'cliente')),
    'createdAt', v_now);

  insert into public.appointments (business_id, id, data) values (v_biz.id, v_appt->>'id', v_appt);

  -- Para a página pública, devolve só o que ela precisa
  return v_appt - 'clientId' || jsonb_build_object('clientId', '');
end $$;

revoke execute on function public.get_public_catalog(text) from public;
revoke execute on function public.book_public(text, text, date, text, text, text, boolean) from public;
grant execute on function public.get_public_catalog(text) to anon, authenticated;
grant execute on function public.book_public(text, text, date, text, text, text, boolean) to anon, authenticated;
