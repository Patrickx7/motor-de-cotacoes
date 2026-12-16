// Carrega o dados.json no banco: regionais, bases, categorias, serviços,
// adicionais, planos, tabelas de preço com as faixas e as listas de veículos.
//
// Uso: npm run db:seed            (só roda com o banco vazio)
//      npm run db:seed -- --forcar (recarrega por cima, mantendo usuários,
//                                   negociações e cotações)
//
// O dados.json fica fora do Git: coloque o arquivo do pacote do teste na raiz.

import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { normalizarNome } from "../src/lib/cotacao/utilitarios.ts";
import type { DadosCotacao } from "../src/lib/cotacao/tipos.ts";

const raiz = (caminho: string) => fileURLToPath(new URL(`../${caminho}`, import.meta.url));
process.loadEnvFile(raiz(".env.local"));

if (!existsSync(raiz("dados.json"))) {
  console.error("dados.json não encontrado na raiz do projeto.");
  process.exit(1);
}
const dados = JSON.parse(readFileSync(raiz("dados.json"), "utf8")) as DadosCotacao;
const forcar = process.argv.includes("--forcar");

const db = new pg.Client({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

/** Insere várias linhas numa consulta só, com unnest de arrays por coluna. */
async function inserir(
  tabela: string,
  colunas: Record<string, string>,
  linhas: unknown[][],
  conflito = "",
) {
  if (linhas.length === 0) return;
  const nomes = Object.keys(colunas);
  const tipos = Object.values(colunas);
  const arrays = nomes.map((_, i) => linhas.map((l) => l[i]));
  const params = tipos.map((t, i) => `$${i + 1}::${t}[]`).join(", ");
  await db.query(
    `insert into public.${tabela} (${nomes.join(", ")})
     select * from unnest(${params}) ${conflito}`,
    arrays,
  );
}

function atualizarTudo(chave: string, colunas: string[]) {
  const sets = colunas.filter((c) => c !== chave).map((c) => `${c} = excluded.${c}`);
  return `on conflict (${chave}) do update set ${sets.join(", ")}`;
}

try {
  await db.connect();
  const { rows } = await db.query<{ n: string }>("select count(*) as n from public.regionais");
  if (Number(rows[0].n) > 0 && !forcar) {
    console.log("O banco já tem dados. Para recarregar por cima, use: npm run db:seed -- --forcar");
    process.exit(0);
  }

  await db.query("begin");

  // Entidades com id: insere ou atualiza (mantém o que aponta para elas).
  await inserir("regionais", { id: "text", nome: "text" },
    dados.regionais.map((r) => [r.id, r.nome]), atualizarTudo("id", ["id", "nome"]));
  await inserir("bases", { id: "text", nome: "text", publico: "text" },
    dados.bases.map((b) => [b.id, b.nome, b.publico ?? "interno"]),
    atualizarTudo("id", ["id", "nome", "publico"]));
  await inserir("categorias", { id: "text", nome: "text", tipo_veiculo: "text", desempate: "int" },
    dados.categorias.map((c) => [c.id, c.nome, c.tipo_veiculo, c.desempate]),
    atualizarTudo("id", ["id", "nome", "tipo_veiculo", "desempate"]));
  await inserir("servicos", { id: "text", nome: "text", tipo: "text" },
    dados.servicos.map((s) => [s.id, s.nome, s.tipo ?? null]),
    atualizarTudo("id", ["id", "nome", "tipo"]));
  // conflita_com vai como texto JSON e vira text[] no banco.
  await db.query(
    `insert into public.adicionais (id, nome, preco_centavos, conflita_com)
     select x.id, x.nome, x.preco, array(select jsonb_array_elements_text(x.conflita))
     from unnest($1::text[], $2::text[], $3::int[], $4::jsonb[]) as x(id, nome, preco, conflita)
     on conflict (id) do update set nome = excluded.nome,
       preco_centavos = excluded.preco_centavos, conflita_com = excluded.conflita_com`,
    [
      dados.adicionais.map((a) => a.id),
      dados.adicionais.map((a) => a.nome),
      dados.adicionais.map((a) => a.preco_centavos),
      dados.adicionais.map((a) => JSON.stringify(a.conflita_com)),
    ],
  );
  await inserir("planos", { id: "text", nome: "text", descricao: "text", tipo_veiculo: "text", ordem: "int" },
    dados.planos.map((p) => [p.id, p.nome, p.descricao ?? null, p.tipo_veiculo ?? null, p.ordem]),
    atualizarTudo("id", ["id", "nome", "descricao", "tipo_veiculo", "ordem"]));

  // Ligações e composições: apaga e grava de novo.
  await db.query(`delete from public.regional_ufs; delete from public.base_regionais;
    delete from public.plano_regionais; delete from public.plano_servicos;
    delete from public.plano_adicionais;`);
  await inserir("regional_ufs", { uf: "text", regional_id: "text" },
    dados.regionais.flatMap((r) => r.ufs.map((uf) => [uf.toUpperCase(), r.id])));
  await inserir("base_regionais", { base_id: "text", regional_id: "text" },
    dados.bases.flatMap((b) => b.regionais.map((r) => [b.id, r])));
  await inserir("plano_regionais", { plano_id: "text", regional_id: "text" },
    dados.planos.flatMap((p) => p.regionais.map((r) => [p.id, r])));
  await inserir("plano_servicos",
    { plano_id: "text", regional_id: "text", servico_id: "text", detalhe: "text", ordem: "int" },
    dados.planos.flatMap((p) =>
      Object.entries(p.composicao).flatMap(([regional, c]) =>
        c.servicos.map((s, i) => [p.id, regional, s.servico, s.detalhe ?? null, i + 1]))));
  await inserir("plano_adicionais",
    { plano_id: "text", regional_id: "text", adicional_id: "text", preco_centavos: "int", ordem: "int" },
    dados.planos.flatMap((p) =>
      Object.entries(p.composicao).flatMap(([regional, c]) =>
        c.adicionais.map((a, i) => [p.id, regional, a.adicional, a.preco_centavos, i + 1]))));

  // Listas de veículos.
  await inserir("listas_de_veiculos", { id: "text" },
    Object.keys(dados.listas_de_veiculos).map((id) => [id]), "on conflict (id) do nothing");
  await db.query("delete from public.lista_marcas"); // apaga os modelos em cascata
  const marcas = Object.entries(dados.listas_de_veiculos).flatMap(([lista, cats]) =>
    Object.entries(cats).flatMap(([categoria, ms]) => ms.map((m) => ({ lista, categoria, m }))));
  await inserir("lista_marcas",
    { lista_id: "text", categoria_id: "text", marca: "text", marca_normalizada: "text", ano_minimo: "int" },
    marcas.map(({ lista, categoria, m }) =>
      [lista, categoria, m.marca, normalizarNome(m.marca), m.ano_minimo]));
  const modelos = marcas.flatMap(({ lista, categoria, m }) => [
    ...m.versoes.map((nome) => [lista, categoria, m.marca, "versao", nome]),
    ...m.familias.map((nome) => [lista, categoria, m.marca, "familia", nome]),
  ]);
  await db.query(
    `insert into public.lista_modelos (marca_id, tipo, nome)
     select lm.id, x.tipo, x.nome
     from unnest($1::text[], $2::text[], $3::text[], $4::text[], $5::text[])
       as x(lista, categoria, marca, tipo, nome)
     join public.lista_marcas lm
       on lm.lista_id = x.lista and lm.categoria_id = x.categoria and lm.marca = x.marca`,
    [0, 1, 2, 3, 4].map((i) => modelos.map((l) => l[i])),
  );

  // Tabelas de preço: insere ou atualiza; as faixas são regravadas.
  await inserir("tabelas",
    { id: "text", regional_id: "text", nome: "text", vigente_de: "date", vigente_ate: "date",
      adesao_padrao_centavos: "int", lista_de_veiculos: "text" },
    dados.tabelas.map((t) => [t.id, t.regional, t.nome, t.vigente_de, t.vigente_ate || null,
      t.adesao_padrao_centavos, t.lista_de_veiculos]),
    atualizarTudo("id", ["id", "regional_id", "nome", "vigente_de", "vigente_ate",
      "adesao_padrao_centavos", "lista_de_veiculos"]));
  await db.query("delete from public.faixas where tabela_id = any($1::text[])",
    [dados.tabelas.map((t) => t.id)]);
  for (const t of dados.tabelas) {
    for (const f of t.faixas) {
      const { rows: [faixa] } = await db.query<{ id: string }>(
        `insert into public.faixas (tabela_id, categoria_id, fipe_de_centavos, fipe_ate_centavos,
           adesao_centavos, participacao_tipo, participacao_centavos, participacao_bps, cobra_rastreador)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9) returning id`,
        [t.id, f.categoria, f.fipe_de_centavos, f.fipe_ate_centavos, f.adesao_centavos,
          f.participacao.tipo,
          f.participacao.tipo === "fixa" ? f.participacao.centavos : null,
          f.participacao.tipo === "percentual" ? f.participacao.bps : null,
          f.cobra_rastreador],
      );
      await inserir("faixa_mensalidades",
        { faixa_id: "bigint", plano_id: "text", mensalidade_centavos: "int" },
        Object.entries(f.mensalidades).map(([plano, valor]) => [faixa.id, plano, valor]));
    }
  }

  await db.query("commit");

  const contagem = await db.query(`
    select 'regionais' as tabela, count(*) from public.regionais union all
    select 'estados', count(*) from public.regional_ufs union all
    select 'bases', count(*) from public.bases union all
    select 'categorias', count(*) from public.categorias union all
    select 'servicos', count(*) from public.servicos union all
    select 'adicionais', count(*) from public.adicionais union all
    select 'planos', count(*) from public.planos union all
    select 'tabelas', count(*) from public.tabelas union all
    select 'faixas', count(*) from public.faixas union all
    select 'mensalidades', count(*) from public.faixa_mensalidades union all
    select 'marcas nas listas', count(*) from public.lista_marcas union all
    select 'modelos nas listas', count(*) from public.lista_modelos`);
  console.table(contagem.rows);
} catch (erro) {
  await db.query("rollback").catch(() => {});
  console.error(`Seed falhou, nada foi gravado: ${(erro as Error).message}`);
  process.exitCode = 1;
} finally {
  await db.end();
}
