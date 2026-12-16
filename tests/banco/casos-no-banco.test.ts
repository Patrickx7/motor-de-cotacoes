// Os 10 casos de conferência lendo as tabelas do Supabase, não do arquivo:
// prova que o seed e o carregador montam os dados certos para o motor.
// Uso: npm run test:banco (precisa do .env.local com as chaves do projeto)

import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { cotar, type EntradaCotacao } from "@/lib/cotacao";
import { carregarDadosParaCotar } from "@/lib/dados/carregar-dados";
import casos from "../fixtures/casos-de-conferencia.json";
import { projetar } from "../projetar";

const env = fileURLToPath(new URL("../../.env.local", import.meta.url));
if (existsSync(env)) process.loadEnvFile(env);

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SECRET_KEY!,
  { auth: { persistSession: false } },
);

describe("casos de conferência lendo do Supabase", () => {
  for (const caso of casos.casos) {
    it(`${caso.id}: ${caso.titulo}`, async () => {
      const entrada = caso.entrada as EntradaCotacao;
      const dados = await carregarDadosParaCotar(supabase, entrada.marca);
      expect(projetar(cotar(entrada, dados), caso.esperado)).toEqual(caso.esperado);
    });
  }
});

describe("acesso sem login (chave pública)", () => {
  it("não lê nenhuma tabela", async () => {
    const anonimo = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      { auth: { persistSession: false } },
    );
    for (const tabela of ["regionais", "tabelas", "faixas", "cotacoes", "negociacoes", "perfis"]) {
      const { data, error } = await anonimo.from(tabela).select("*").limit(1);
      expect(error ?? data?.length === 0, `${tabela} ficou acessível sem login`).toBeTruthy();
    }
  });
});
