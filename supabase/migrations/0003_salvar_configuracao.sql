-- Gravações da Configuração que mexem em várias linhas de uma vez.
-- Cada função roda numa transação só (tudo ou nada): se algo falhar no meio,
-- a composição do plano ou as faixas da tabela continuam como estavam.
-- "security invoker": roda com o usuário logado, então o RLS (só admin altera)
-- continua valendo; a conferência de admin no começo dá uma mensagem clara.

-- Composição de um plano numa regional (R18 e R19): serviços e adicionais, na ordem.
create function public.salvar_composicao(
  p_plano text,
  p_regional text,
  p_servicos jsonb,
  p_adicionais jsonb
) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if not interno.eh_admin() then
    raise exception 'Só o administrador altera a configuração.';
  end if;

  delete from public.plano_servicos where plano_id = p_plano and regional_id = p_regional;
  delete from public.plano_adicionais where plano_id = p_plano and regional_id = p_regional;

  insert into public.plano_servicos (plano_id, regional_id, servico_id, detalhe, ordem)
  select p_plano, p_regional, s ->> 'servico', nullif(trim(s ->> 'detalhe'), ''), o::integer
  from jsonb_array_elements(p_servicos) with ordinality as t (s, o);

  insert into public.plano_adicionais (plano_id, regional_id, adicional_id, preco_centavos, ordem)
  select p_plano, p_regional, a ->> 'adicional', (a ->> 'preco_centavos')::integer, o::integer
  from jsonb_array_elements(p_adicionais) with ordinality as t (a, o);
end;
$$;

-- Faixas de uma categoria numa tabela de preço, com as mensalidades de cada plano.
create function public.salvar_faixas(
  p_tabela text,
  p_categoria text,
  p_faixas jsonb
) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  f jsonb;
  nova bigint;
begin
  if not interno.eh_admin() then
    raise exception 'Só o administrador altera a configuração.';
  end if;

  delete from public.faixas where tabela_id = p_tabela and categoria_id = p_categoria;

  for f in select value from jsonb_array_elements(p_faixas) loop
    insert into public.faixas (
      tabela_id, categoria_id, fipe_de_centavos, fipe_ate_centavos, adesao_centavos,
      participacao_tipo, participacao_centavos, participacao_bps, cobra_rastreador
    ) values (
      p_tabela,
      p_categoria,
      (f ->> 'fipe_de_centavos')::bigint,
      (f ->> 'fipe_ate_centavos')::bigint,
      (f ->> 'adesao_centavos')::integer,
      f ->> 'participacao_tipo',
      (f ->> 'participacao_centavos')::integer,
      (f ->> 'participacao_bps')::integer,
      coalesce((f ->> 'cobra_rastreador')::boolean, false)
    )
    returning id into nova;

    insert into public.faixa_mensalidades (faixa_id, plano_id, mensalidade_centavos)
    select nova, m ->> 'plano', (m ->> 'centavos')::integer
    from jsonb_array_elements(coalesce(f -> 'mensalidades', '[]'::jsonb)) as m;
  end loop;
end;
$$;

-- Nova tabela de preço a partir de outra: copia todas as faixas e mensalidades.
create function public.copiar_faixas(p_origem text, p_destino text) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  r public.faixas;
  nova bigint;
begin
  if not interno.eh_admin() then
    raise exception 'Só o administrador altera a configuração.';
  end if;

  for r in select * from public.faixas where tabela_id = p_origem order by categoria_id, fipe_de_centavos loop
    insert into public.faixas (
      tabela_id, categoria_id, fipe_de_centavos, fipe_ate_centavos, adesao_centavos,
      participacao_tipo, participacao_centavos, participacao_bps, cobra_rastreador
    ) values (
      p_destino, r.categoria_id, r.fipe_de_centavos, r.fipe_ate_centavos, r.adesao_centavos,
      r.participacao_tipo, r.participacao_centavos, r.participacao_bps, r.cobra_rastreador
    )
    returning id into nova;

    insert into public.faixa_mensalidades (faixa_id, plano_id, mensalidade_centavos)
    select nova, plano_id, mensalidade_centavos from public.faixa_mensalidades where faixa_id = r.id;
  end loop;
end;
$$;

revoke execute on function
  public.salvar_composicao(text, text, jsonb, jsonb),
  public.salvar_faixas(text, text, jsonb),
  public.copiar_faixas(text, text)
from public, anon;

grant execute on function
  public.salvar_composicao(text, text, jsonb, jsonb),
  public.salvar_faixas(text, text, jsonb),
  public.copiar_faixas(text, text)
to authenticated;
