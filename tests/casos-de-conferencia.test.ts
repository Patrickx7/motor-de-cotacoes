// Os 10 casos de conferência do dados.json: o resultado precisa bater ao centavo.

import { describe, expect, it } from "vitest";
import { cotar, type EntradaCotacao } from "@/lib/cotacao";
import casos from "./fixtures/casos-de-conferencia.json";
import { carregarDados, temDados } from "./dados";

/** Mantém do resultado só os campos que o caso esperado traz. */
function projetar(real: unknown, esperado: unknown): unknown {
  if (Array.isArray(esperado)) {
    if (!Array.isArray(real)) return real;
    return esperado.map((item, i) => projetar(real[i], item));
  }
  if (esperado && typeof esperado === "object") {
    if (!real || typeof real !== "object") return real;
    const r = real as Record<string, unknown>;
    return Object.fromEntries(
      Object.keys(esperado).map((k) => [
        k,
        projetar(r[k], (esperado as Record<string, unknown>)[k]),
      ]),
    );
  }
  return real;
}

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
