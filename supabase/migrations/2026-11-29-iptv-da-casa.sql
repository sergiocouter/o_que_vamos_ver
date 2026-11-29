-- IPTV da casa: o provedor (Xtream) que os links "Assistir no IPTV" levam para o app Stream, para
-- quem é da casa não precisar cadastrar a lista no próprio aparelho.
-- Só quem é da casa lê; ninguém grava pelo app (cadastro e troca de provedor são feitos por SQL).
-- A função iptv-sync (selo "Tem no IPTV") também lê daqui, com a chave de serviço.
-- Execute uma vez no SQL Editor do Supabase (o conteúdo também está no final de schema.sql).

create table public.household_iptv (
  household_id uuid primary key references public.households(id) on delete cascade,
  server text not null,
  username text not null,
  password text not null,
  updated_at timestamptz not null default now()
);

alter table public.household_iptv enable row level security;

revoke all on table public.household_iptv from anon, authenticated;
grant select on table public.household_iptv to authenticated;

create policy "iptv: members read" on public.household_iptv for select to authenticated using (public.is_household_member(household_id));
