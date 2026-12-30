-- Execute todo este arquivo no SQL Editor do Supabase para habilitar os imputes
-- de efetivo previsto por contrato/centro de custo.
-- Os nomes dos contratos são carregados de parametros_contrato; esta tabela
-- guarda apenas o total previsto informado manualmente para cada contrato.
create table if not exists public.efetivo_previsto_contratos (
  contrato text not null,
  efetivo_previsto integer not null check (efetivo_previsto >= 0),
  atualizado_por text,
  updated_at timestamptz not null default now(),
  primary key (contrato)
);

comment on table public.efetivo_previsto_contratos is
  'Efetivo previsto imputado manualmente por contrato/centro de custo.';
comment on column public.efetivo_previsto_contratos.contrato is
  'Nome do contrato/centro de custo cadastrado em parametros_contrato.';
comment on column public.efetivo_previsto_contratos.efetivo_previsto is
  'Quantidade prevista de colaboradores para o contrato.';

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

-- Atualiza o cache do PostgREST usado pelo cliente web do Supabase.
notify pgrst, 'reload schema';
