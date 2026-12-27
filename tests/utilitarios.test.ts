// Funções que não dependem das tabelas: rodam mesmo sem o dados.json.

import { describe, expect, it } from "vitest";
import { dividirArredondando, normalizarNome, somarDias } from "@/lib/cotacao";

describe("R7: normalização de marca e modelo", () => {
  it("segue os exemplos das regras do cálculo", () => {
    expect(normalizarNome("VW - VolksWagen")).toBe("VWVOLKSWAGEN");
    expect(normalizarNome("Toro Freedom 2.0 16V")).toBe("TOROFREEDOM2016V");
  });

  it("tira acento e ignora maiúscula/minúscula", () => {
    expect(normalizarNome("CITROËN")).toBe(normalizarNome("Citroen"));
    expect(normalizarNome("Ë-JUMPY Cargo (Elétrico)")).toBe("EJUMPYCARGOELETRICO");
  });
});

describe("R17: meio centavo para cima", () => {
  it("participação: 7% de R$ 25.801,50 = R$ 1.806,11", () => {
    expect(dividirArredondando(2580150 * 700, 10_000)).toBe(180611);
  });

  it("participação: 7% de R$ 77.829,00 = R$ 5.448,03", () => {
    expect(dividirArredondando(7782900 * 700, 10_000)).toBe(544803);
  });

  it("cupom: 10% em R$ 264,67 = R$ 238,20", () => {
    expect(dividirArredondando(26467 * 90, 100)).toBe(23820);
  });

  it("exatamente meio centavo sobe; abaixo de meio desce", () => {
    expect(dividirArredondando(5, 10)).toBe(1); // 0,5 → 1
    expect(dividirArredondando(4, 10)).toBe(0); // 0,4 → 0
    expect(dividirArredondando(15, 10)).toBe(2); // 1,5 → 2
  });
});

describe("R25: validade", () => {
  it("soma 7 dias, virando o mês e o ano", () => {
    expect(somarDias("2026-12-14", 7)).toBe("2026-12-21");
    expect(somarDias("2026-09-25", 7)).toBe("2026-10-02");
    expect(somarDias("2026-12-28", 7)).toBe("2027-01-04");
  });
});
