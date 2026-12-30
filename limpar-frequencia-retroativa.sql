-- Apaga somente lançamentos de frequência e fechamentos anteriores a hoje.
-- Mantém colaboradores, acessos, contratos, previsões e os lançamentos de hoje.
-- Execute este arquivo no SQL Editor do Supabase.

begin;

do $$
declare
  hoje_sp date := (now() at time zone 'America/Sao_Paulo')::date;
  registros_removidos bigint;
  envios_removidos bigint;
begin
  raise notice 'Data de corte (America/Sao_Paulo): %', hoje_sp;

  delete from public.envios_lideres
  where data_referencia < hoje_sp;
  get diagnostics envios_removidos = row_count;

  delete from public.registros_frequencia
  where data_referencia < hoje_sp;
  get diagnostics registros_removidos = row_count;

  raise notice 'Fechamentos anteriores removidos: %', envios_removidos;
  raise notice 'Apontamentos de frequência anteriores removidos: %', registros_removidos;
end
$$;

commit;
