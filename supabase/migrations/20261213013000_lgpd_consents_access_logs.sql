-- LGPD e Marco Civil: prova do aceite, registro de acessos e exclusão da conta pela própria titular.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- Aceites dos documentos legais. Sem chave estrangeira de propósito:
-- a prova do aceite continua guardada mesmo depois que a conta é excluída (LGPD art. 8º, §2º e art. 16, I).
create table public.consents (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  email text,
  document text not null check (document in ('termos', 'privacidade')),
  version text not null,
  accepted_at timestamptz not null default now(),
  source text not null default 'cadastro'
);
create index consents_user_id_idx on public.consents (user_id);
alter table public.consents enable row level security;
create policy "titular vê os próprios aceites" on public.consents for select
  to authenticated using ((select auth.uid()) = user_id);
grant select on public.consents to authenticated;

-- Registros de acesso à aplicação (Marco Civil da Internet, art. 15: guarda mínima de 6 meses).
-- Fica num schema que não é exposto pela API: ninguém lê pelo app.
create table private.access_logs (
  id bigint generated always as identity primary key,
  user_id uuid,
  event text not null,
  ip text,
  user_agent text,
  at timestamptz not null default now()
);
create index access_logs_at_idx on private.access_logs (at);
create index access_logs_user_idx on private.access_logs (user_id);
alter table private.access_logs enable row level security;

-- Todo cadastro precisa trazer o aceite dos Termos e da Política (versões) nos metadados.
-- Sem isso, o banco recusa a criação da conta.
create or replace function private.require_terms_on_signup()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_terms text := new.raw_user_meta_data->>'terms_version';
  v_privacy text := new.raw_user_meta_data->>'privacy_version';
begin
  if coalesce(v_terms, '') = '' or coalesce(v_privacy, '') = '' then
    raise exception 'É obrigatório aceitar os Termos de Uso e a Política de Privacidade para criar a conta.';
  end if;
  insert into public.consents (user_id, email, document, version, source)
  values (new.id, new.email, 'termos', v_terms, 'cadastro'),
         (new.id, new.email, 'privacidade', v_privacy, 'cadastro');
  return new;
end $$;

create trigger require_terms_on_signup
  after insert on auth.users
  for each row execute function private.require_terms_on_signup();

-- Chamada pelo app ao entrar, ao criar a conta e ao abrir com sessão salva.
create or replace function public.log_access(p_event text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_headers json := nullif(current_setting('request.headers', true), '')::json;
begin
  if v_uid is null then raise exception 'Sessão inválida.'; end if;
  if p_event not in ('login', 'cadastro', 'sessao') then raise exception 'Evento inválido.'; end if;
  insert into private.access_logs (user_id, event, ip, user_agent)
  values (
    v_uid,
    p_event,
    btrim(split_part(coalesce(v_headers->>'x-forwarded-for', v_headers->>'x-real-ip', ''), ',', 1)),
    left(v_headers->>'user-agent', 400)
  );
end $$;

-- Exclusão da conta pela própria profissional (LGPD art. 18, VI).
-- Apaga o login e, em cascata, o negócio e todos os registros dele.
-- Ficam só a prova do aceite e os registros de acesso exigidos por lei.
create or replace function public.delete_my_account()
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_headers json := nullif(current_setting('request.headers', true), '')::json;
begin
  if v_uid is null then raise exception 'Sessão inválida.'; end if;
  insert into private.access_logs (user_id, event, ip, user_agent)
  values (v_uid, 'exclusao_conta',
    btrim(split_part(coalesce(v_headers->>'x-forwarded-for', v_headers->>'x-real-ip', ''), ',', 1)),
    left(v_headers->>'user-agent', 400));
  delete from auth.users where id = v_uid;
end $$;

revoke execute on function private.require_terms_on_signup() from public, anon, authenticated;
revoke execute on function public.log_access(text) from public, anon;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.log_access(text) to authenticated;
grant execute on function public.delete_my_account() to authenticated;
