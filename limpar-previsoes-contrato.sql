-- Reinicia todas as previsões manuais de efetivo por contrato e turno.
-- Não apaga colaboradores, cadastros de contrato, frequência ou fechamentos.
-- Execute no SQL Editor do Supabase antes de começar o novo preenchimento.

begin;

do $$
declare
  previsoes_removidas bigint;
begin
  delete from public.efetivo_previsto_contratos;
  get diagnostics previsoes_removidas = row_count;
  raise notice 'Previsões de efetivo removidas: %', previsoes_removidas;
end
$$;

notify pgrst, 'reload schema';

commit;
