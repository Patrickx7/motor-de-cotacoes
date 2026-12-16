-- Motor de cotações: tabelas, regras de integridade e acesso (RLS).
--
-- Decisões:
-- * Dinheiro em centavos, sempre inteiro; FIPE em bigint por segurança.
-- * Configuração (regionais, bases, planos, tabelas…) é lida por qualquer
--   usuário logado e alterada só por administrador.
-- * A cotação é um retrato: só o servidor grava (com a chave secreta, depois
--   de calcular com o motor) e ninguém altera nem apaga (trigger).
-- * O projeto foi criado sem "grant automático" na API: cada tabela só fica
--   acessível pelo que está liberado aqui, e o anon (sem login) não tem nada.

create schema if not exists interno;

-- ---------------------------------------------------------------------------
-- Configuração
-- ---------------------------------------------------------------------------

create table public.regionais (
  id text primary key check (id ~ '^[a-z0-9_-]+$'),
  nome text not null
);

-- R1: cada estado pertence a uma regional só (a chave primária garante).
create table public.regional_ufs (
  uf char(2) primary key check (uf ~ '^[A-Z]{2}$'),
  regional_id text not null references public.regionais (id) on delete cascade
);

create table public.bases (
  id text primary key check (id ~ '^[a-z0-9_-]+$'),
  nome text not null,
  publico text not null default 'interno' check (publico in ('interno', 'externo'))
);

create table public.base_regionais (
  base_id text not null references public.bases (id) on delete cascade,
  regional_id text not null references public.regionais (id) on delete cascade,
  primary key (base_id, regional_id)
);

create table public.categorias (
  id text primary key,
  nome text not null,
  tipo_veiculo text not null check (tipo_veiculo in ('carro', 'moto', 'caminhao')),
  desempate integer not null
);

create table public.servicos (
  id text primary key check (id ~ '^[a-z0-9_-]+$'),
  nome text not null,
  tipo text
);

create table public.adicionais (
  id text primary key check (id ~ '^[a-z0-9_-]+$'),
  nome text not null,
  preco_centavos integer not null check (preco_centavos >= 0),
  conflita_com text[] not null default '{}'
);

create table public.planos (
  id text primary key check (id ~ '^[a-z0-9_-]+$'),
  nome text not null,
  descricao text,
  tipo_veiculo text check (tipo_veiculo in ('carro', 'moto', 'caminhao')),
  ordem integer not null default 0
);

create table public.plano_regionais (
  plano_id text not null references public.planos (id) on delete cascade,
  regional_id text not null references public.regionais (id) on delete cascade,
  primary key (plano_id, regional_id)
);

-- R18: serviços do plano em cada regional, na ordem.
create table public.plano_servicos (
  plano_id text not null references public.planos (id) on delete cascade,
  regional_id text not null references public.regionais (id) on delete cascade,
  servico_id text not null references public.servicos (id) on delete cascade,
  detalhe text,
  ordem integer not null,
  primary key (plano_id, regional_id, servico_id)
);

-- R19: adicionais oferecidos no plano em cada regional, com o preço dali.
create table public.plano_adicionais (
  plano_id text not null references public.planos (id) on delete cascade,
  regional_id text not null references public.regionais (id) on delete cascade,
  adicional_id text not null references public.adicionais (id) on delete cascade,
  preco_centavos integer not null check (preco_centavos >= 0),
  ordem integer not null,
  primary key (plano_id, regional_id, adicional_id)
);

-- Listas de veículos (só importadas, sem tela de edição).
create table public.listas_de_veiculos (
  id text primary key
);

create table public.lista_marcas (
  id bigint generated always as identity primary key,
  lista_id text not null references public.listas_de_veiculos (id) on delete cascade,
  categoria_id text not null references public.categorias (id),
  marca text not null,
  -- R7: guardada já normalizada, para buscar só a marca do veículo.
  marca_normalizada text not null,
  ano_minimo integer
);
create index lista_marcas_busca on public.lista_marcas (marca_normalizada, lista_id);

create table public.lista_modelos (
  marca_id bigint not null references public.lista_marcas (id) on delete cascade,
  tipo text not null check (tipo in ('versao', 'familia')),
  nome text not null
);
create index lista_modelos_marca on public.lista_modelos (marca_id);

-- Tabelas de preço (R4) e faixas (R10–R16).
create table public.tabelas (
  id text primary key check (id ~ '^[a-z0-9_-]+$'),
  regional_id text not null references public.regionais (id),
  nome text not null,
  vigente_de date not null,
  vigente_ate date check (vigente_ate is null or vigente_ate >= vigente_de),
  adesao_padrao_centavos integer not null check (adesao_padrao_centavos >= 0),
  lista_de_veiculos text not null references public.listas_de_veiculos (id)
);

create table public.faixas (
  id bigint generated always as identity primary key,
  tabela_id text not null references public.tabelas (id) on delete cascade,
  categoria_id text not null references public.categorias (id),
  fipe_de_centavos bigint not null check (fipe_de_centavos >= 0),
  fipe_ate_centavos bigint not null,
  adesao_centavos integer check (adesao_centavos >= 0),
  participacao_tipo text not null check (participacao_tipo in ('fixa', 'percentual')),
  participacao_centavos integer check (participacao_centavos >= 0),
  participacao_bps integer check (participacao_bps >= 0),
  cobra_rastreador boolean not null default false,
  check (fipe_ate_centavos >= fipe_de_centavos),
  check (
    (participacao_tipo = 'fixa' and participacao_centavos is not null)
    or (participacao_tipo = 'percentual' and participacao_bps is not null)
  )
);
create index faixas_tabela on public.faixas (tabela_id, categoria_id);

create table public.faixa_mensalidades (
  faixa_id bigint not null references public.faixas (id) on delete cascade,
  plano_id text not null references public.planos (id) on delete cascade,
  mensalidade_centavos integer not null check (mensalidade_centavos >= 0),
  primary key (faixa_id, plano_id)
);

-- ---------------------------------------------------------------------------
-- Usuários
-- ---------------------------------------------------------------------------

create table public.perfis (
  id uuid primary key references auth.users (id) on delete cascade,
  nome text not null,
  email text not null,
  whatsapp text,
  papel text not null default 'vendedor' check (papel in ('admin', 'vendedor')),
  base_id text references public.bases (id),
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

-- Funções usadas nas políticas. Ficam no schema "interno", que não é exposto
-- na API, e rodam como dono para ler perfis sem cair no próprio RLS.
create function interno.usuario_ativo() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.perfis where id = auth.uid() and ativo
  );
$$;

create function interno.eh_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.perfis where id = auth.uid() and ativo and papel = 'admin'
  );
$$;

-- ---------------------------------------------------------------------------
-- Comercial: negociação (funil) e cotação (retrato)
-- ---------------------------------------------------------------------------

create table public.negociacoes (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity unique,
  etapa text not null default 'novo_lead'
    check (etapa in ('novo_lead', 'cotacao', 'em_negociacao', 'venda', 'perdida')),
  cliente_nome text not null check (length(trim(cliente_nome)) > 0),
  cliente_celular text not null check (length(trim(cliente_celular)) > 0),
  cliente_email text,
  veiculo_placa text,
  veiculo_tipo text check (veiculo_tipo in ('carro', 'moto', 'caminhao')),
  veiculo_marca text,
  veiculo_modelo text,
  veiculo_ano_modelo integer,
  veiculo_valor_fipe_centavos bigint check (veiculo_valor_fipe_centavos >= 0),
  veiculo_codigo_fipe text,
  veiculo_uf char(2),
  motivo_perda text,
  vendedor_id uuid not null default auth.uid() references public.perfis (id),
  base_id text references public.bases (id),
  criada_em timestamptz not null default now(),
  atualizada_em timestamptz not null default now()
);
create index negociacoes_vendedor on public.negociacoes (vendedor_id, etapa);

create function interno.tocar_atualizada_em() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.atualizada_em := now();
  return new;
end;
$$;

create trigger negociacoes_atualizada_em
before update on public.negociacoes
for each row execute function interno.tocar_atualizada_em();

-- R26: a cotação gerada é um retrato que nunca muda.
create table public.cotacoes (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity unique,
  -- Link público da proposta: aleatório, para não dar pra adivinhar outras.
  token_publico uuid not null unique default gen_random_uuid(),
  negociacao_id uuid not null references public.negociacoes (id),
  criada_em timestamptz not null default now(),
  criada_por uuid not null references public.perfis (id),
  vendedor_nome text not null,
  vendedor_whatsapp text,
  base_id text not null,
  status text not null check (status in ('ok', 'fora_da_tabela')),
  motivo text,
  regional_id text not null,
  tabela_id text not null,
  categoria_id text,
  faixa_de_centavos bigint,
  faixa_ate_centavos bigint,
  valor_fipe_centavos bigint not null,
  adesao_original_centavos integer,
  adesao_final_centavos integer,
  participacao_centavos integer,
  cupom_pct integer,
  plano_escolhido text,
  mensalidade_escolhida_centavos integer,
  valida_ate date,
  -- O que foi pedido e o resultado completo do motor (planos, serviços como
  -- texto, adicionais, valores): é isso que a proposta mostra.
  entrada jsonb not null,
  resultado jsonb not null
);
create index cotacoes_negociacao on public.cotacoes (negociacao_id, criada_em desc);
create index cotacoes_criada_por on public.cotacoes (criada_por, criada_em desc);

create function interno.cotacao_imutavel() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'Cotação gerada não pode ser alterada nem apagada: gere uma nova.';
end;
$$;

create trigger cotacoes_imutaveis
before update or delete on public.cotacoes
for each row execute function interno.cotacao_imutavel();

-- ---------------------------------------------------------------------------
-- Acesso
-- ---------------------------------------------------------------------------

revoke all on all tables in schema public from anon, authenticated;
revoke all on schema interno from public, anon;
grant usage on schema interno to authenticated, service_role;
grant execute on function interno.usuario_ativo(), interno.eh_admin() to authenticated;
revoke execute on function interno.usuario_ativo(), interno.eh_admin() from public, anon;

-- O servidor (chave secreta) acessa tudo; o RLS não se aplica a ele.
grant all on all tables in schema public to service_role;
grant usage on all sequences in schema public to service_role;

-- Configuração editável: logado lê, admin altera.
do $$
declare
  t text;
begin
  foreach t in array array[
    'regionais', 'regional_ufs', 'bases', 'base_regionais', 'categorias',
    'servicos', 'adicionais', 'planos', 'plano_regionais', 'plano_servicos',
    'plano_adicionais', 'tabelas', 'faixas', 'faixa_mensalidades'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format(
      'create policy "logado lê" on public.%I for select to authenticated using (interno.usuario_ativo())', t);
    execute format(
      'create policy "admin insere" on public.%I for insert to authenticated with check (interno.eh_admin())', t);
    execute format(
      'create policy "admin altera" on public.%I for update to authenticated using (interno.eh_admin()) with check (interno.eh_admin())', t);
    execute format(
      'create policy "admin apaga" on public.%I for delete to authenticated using (interno.eh_admin())', t);
  end loop;
end;
$$;
grant usage on all sequences in schema public to authenticated;

-- Listas de veículos: só leitura (importadas pelo seed).
do $$
declare
  t text;
begin
  foreach t in array array['listas_de_veiculos', 'lista_marcas', 'lista_modelos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format(
      'create policy "logado lê" on public.%I for select to authenticated using (interno.usuario_ativo())', t);
  end loop;
end;
$$;

-- Perfis: cada um vê o seu; admin vê todos. Criar e alterar usuários é
-- feito pelo servidor (precisa da API de administração do Auth).
alter table public.perfis enable row level security;
grant select on public.perfis to authenticated;
create policy "vê o próprio perfil ou é admin" on public.perfis
  for select to authenticated using (id = auth.uid() or interno.eh_admin());

-- Negociações: o vendedor cuida das suas; admin vê e mexe em todas.
alter table public.negociacoes enable row level security;
grant select, insert, update on public.negociacoes to authenticated;
create policy "vê as suas ou é admin" on public.negociacoes
  for select to authenticated
  using (interno.usuario_ativo() and (vendedor_id = auth.uid() or interno.eh_admin()));
create policy "cria em seu nome" on public.negociacoes
  for insert to authenticated
  with check (interno.usuario_ativo() and vendedor_id = auth.uid());
create policy "altera as suas ou é admin" on public.negociacoes
  for update to authenticated
  using (interno.usuario_ativo() and (vendedor_id = auth.uid() or interno.eh_admin()))
  with check (interno.usuario_ativo() and (vendedor_id = auth.uid() or interno.eh_admin()));

-- Cotações: só leitura para quem está logado; quem grava é o servidor.
alter table public.cotacoes enable row level security;
grant select on public.cotacoes to authenticated;
create policy "vê as suas ou é admin" on public.cotacoes
  for select to authenticated
  using (interno.usuario_ativo() and (criada_por = auth.uid() or interno.eh_admin()));
