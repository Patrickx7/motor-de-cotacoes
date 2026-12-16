// Os 10 casos de conferência do dados.json: o resultado precisa bater ao centavo.

import { describe, expect, it } from "vitest";
import { cotar, type EntradaCotacao } from "@/lib/cotacao";
import casos from "./fixtures/casos-de-conferencia.json";
import { carregarDados, temDados } from "./dados";
import { projetar } from "./projetar";

describe.skipIf(!temDados)("casos de conferência (dados.json)", () => {
  const dados = temDados ? carregarDados() : null;

  for (const caso of casos.casos) {
    it(`${caso.id}: ${caso.titulo} [${caso.regras.join(", ")}]`, () => {
      const resultado = cotar(caso.entrada as EntradaCotacao, dados!);
      expect(projetar(resultado, caso.esperado)).toEqual(caso.esperado);
    });
  }
});

if (!temDados) {
  console.warn(
    "dados.json não encontrado na raiz: os testes com as tabelas reais foram pulados.",
  );
}
