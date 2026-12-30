-- Execute no SQL Editor do Supabase para habilitar o quadro de efetivo previsto.
create table if not exists public.efetivo_previsto_contratos (
  contrato text not null,
  turno text not null check (turno in ('1º', '2º', '3º')),
  efetivo_previsto integer not null check (efetivo_previsto >= 0),
  atualizado_por text,
  updated_at timestamptz not null default now(),
  primary key (contrato, turno)
);

alter table public.efetivo_previsto_contratos enable row level security;

-- O painel usa o cliente Supabase anon e sua autenticação própria no navegador.
-- O controle de Claudia/Angela é aplicado pela interface; para impor a restrição
-- também na API, a aplicação precisa migrar para Supabase Auth/RPC validado no servidor.
grant select, insert, update, delete on public.efetivo_previsto_contratos to anon, authenticated;
drop policy if exists "Leitura de efetivo previsto" on public.efetivo_previsto_contratos;
drop policy if exists "Alteração de efetivo previsto" on public.efetivo_previsto_contratos;
create policy "Leitura de efetivo previsto"
  on public.efetivo_previsto_contratos for select to anon, authenticated using (true);
create policy "Alteração de efetivo previsto"
  on public.efetivo_previsto_contratos for all to anon, authenticated using (true) with check (true);
