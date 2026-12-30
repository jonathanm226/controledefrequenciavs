-- RESET COMPLETO DOS DADOS OPERACIONAIS DO APLICATIVO.
-- Remove colaboradores, acessos próprios do app, contratos, frequências,
-- fechamentos de líderes e previsões de efetivo.
-- Mantém as tabelas e o schema; RESTART IDENTITY reinicia sequências.
-- CASCADE também limpa dados de tabelas dependentes por chave estrangeira.
-- Execute no SQL Editor do Supabase somente quando estiver pronto para reimportar tudo.

begin;

truncate table
  public.registros_frequencia,
  public.envios_lideres,
  public.efetivo_previsto_contratos,
  public.lideres_perfil,
  public.parametros_contrato,
  public.colaboradores
restart identity cascade;

notify pgrst, 'reload schema';

commit;
