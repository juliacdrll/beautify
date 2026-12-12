-- Negócio de cada profissional (1 por conta). Os dados do app ficam em jsonb,
-- no mesmo formato dos tipos TypeScript (src/lib/types.ts).
create table public.businesses (
  id uuid primary key,
  owner_id uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  slug text not null unique,
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.businesses enable row level security;

create policy "dona lê o próprio negócio" on public.businesses for select
  to authenticated using ((select auth.uid()) = owner_id);
create policy "dona cria o próprio negócio" on public.businesses for insert
  to authenticated with check ((select auth.uid()) = owner_id);
create policy "dona altera o próprio negócio" on public.businesses for update
  to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "dona apaga o próprio negócio" on public.businesses for delete
  to authenticated using ((select auth.uid()) = owner_id);

grant select, insert, update, delete on public.businesses to authenticated;

-- Coleções do negócio: mesma estrutura em todas as tabelas
do $$
declare
  t text;
begin
  foreach t in array array['clients','appointments','payments','blocks','expenses','reviews','loyalty_movements','members','automations'] loop
    execute format($f$
      create table public.%1$I (
        business_id uuid not null references public.businesses (id) on delete cascade,
        id text not null,
        data jsonb not null,
        updated_at timestamptz not null default now(),
        primary key (business_id, id)
      );
      alter table public.%1$I enable row level security;
      create policy "dona lê" on public.%1$I for select to authenticated
        using (business_id in (select b.id from public.businesses b where b.owner_id = (select auth.uid())));
      create policy "dona cria" on public.%1$I for insert to authenticated
        with check (business_id in (select b.id from public.businesses b where b.owner_id = (select auth.uid())));
      create policy "dona altera" on public.%1$I for update to authenticated
        using (business_id in (select b.id from public.businesses b where b.owner_id = (select auth.uid())))
        with check (business_id in (select b.id from public.businesses b where b.owner_id = (select auth.uid())));
      create policy "dona apaga" on public.%1$I for delete to authenticated
        using (business_id in (select b.id from public.businesses b where b.owner_id = (select auth.uid())));
      grant select, insert, update, delete on public.%1$I to authenticated;
    $f$, t);
  end loop;
end $$;

-- Mantém updated_at em dia
create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

do $$
declare
  t text;
begin
  foreach t in array array['businesses','clients','appointments','payments','blocks','expenses','reviews','loyalty_movements','members','automations'] loop
    execute format('create trigger touch before update on public.%I for each row execute function public.touch_updated_at()', t);
  end loop;
end $$;

revoke execute on function public.touch_updated_at() from public, anon, authenticated;
