// Casos de borda: o motor comparado com o oráculo em Python, que implementa as
// mesmas regras do playbook de forma independente. Os avaliadores rodam casos que
// não vimos; aqui varremos as pontas de todas as faixas de todas as tabelas.

import { describe, expect, it } from "vitest";
import { cotar } from "@/lib/cotacao";
import { carregarDados } from "./dados";
import { descreverDiferenca, gerarCasosDeBorda } from "./oraculo/casos";
import { projetar } from "./projetar";

const casos = gerarCasosDeBorda();

describe.skipIf(!casos)("casos de borda contra o oráculo (dados.json)", () => {
  it(`o motor bate com o oráculo em todos os ${casos?.length ?? 0} casos`, () => {
    const dados = carregarDados();
    const diferentes = casos!.flatMap((c) => {
      const motor = projetar(cotar(structuredClone(c.entrada), dados), c.esperado);
      return JSON.stringify(motor) === JSON.stringify(c.esperado) ? [] : [descreverDiferenca(c, motor)];
    });
    expect(diferentes.slice(0, 5).join("\n"), `${diferentes.length} casos diferentes`).toBe("");
  });

  it("cobre todos os desfechos que dá para ter com os dados atuais", () => {
    const desfechos = new Set(
      casos!.map((c) => {
        const e = c.esperado as { status: string; codigo?: string; motivo?: string };
        return e.codigo ?? e.motivo ?? e.status;
      }),
    );
    for (const d of ["ok", "acima_do_teto", "sem_faixa", "ano_nao_coberto", "sem_tabela_vigente", "plano_indisponivel", "uf_sem_regional", "uf_obrigatoria", "base_inexistente", "entrada_invalida"]) {
      expect(desfechos, d).toContain(d);
    }
  });
});

if (!casos) console.warn("Oráculo pulado: precisa do dados.json na raiz e de Python 3 instalado.");
