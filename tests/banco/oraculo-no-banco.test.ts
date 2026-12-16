// Os mesmos casos de borda do oráculo, lendo as tabelas do Supabase (o caminho do app).
// Uso: npm run test:banco

import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { cotar, type DadosCotacao } from "@/lib/cotacao";
import { carregarDadosParaCotar } from "@/lib/dados/carregar-dados";
import { descreverDiferenca, gerarCasosDeBorda } from "../oraculo/casos";
import { projetar } from "../projetar";

const env = fileURLToPath(new URL("../../.env.local", import.meta.url));
if (existsSync(env)) process.loadEnvFile(env);

const casos = gerarCasosDeBorda();

describe.skipIf(!casos)("casos de borda lendo do Supabase", () => {
  it(`o motor bate com o oráculo em todos os ${casos?.length ?? 0} casos`, async () => {
    const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
      auth: { persistSession: false },
    });
    const porMarca = new Map<string, DadosCotacao>();
    const diferentes: string[] = [];
    for (const c of casos!) {
      let dados = porMarca.get(c.entrada.marca);
      if (!dados) {
        dados = await carregarDadosParaCotar(supabase, c.entrada.marca);
        porMarca.set(c.entrada.marca, dados);
      }
      const motor = projetar(cotar(structuredClone(c.entrada), dados), c.esperado);
      if (JSON.stringify(motor) !== JSON.stringify(c.esperado)) diferentes.push(descreverDiferenca(c, motor));
    }
    expect(diferentes.slice(0, 5).join("\n"), `${diferentes.length} casos diferentes`).toBe("");
  }, 300_000);
});
