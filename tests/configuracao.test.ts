import { describe, expect, it } from "vitest";
import { situacoesDasTabelas, textoDaVigencia } from "@/app/(app)/configuracao/tabelas/situacao";
import { centavosParaCampo, criarId, formatarBps, lerPercentualEmBps, primeiroIdLivre } from "@/lib/configuracao";

describe("criarId", () => {
  it("tira acento e troca o resto por hífen", () => {
    expect(criarId("Centro-Oeste")).toBe("centro-oeste");
    expect(criarId("  Ligados São João 007 ")).toBe("ligados-sao-joao-007");
    expect(criarId("Carro reserva: +15 dias")).toBe("carro-reserva-15-dias");
  });
  it("devolve vazio quando não há letra nem número", () => {
    expect(criarId("—")).toBe("");
  });
  it("respeita o formato aceito pelo banco", () => {
    expect(criarId("Roubo, Furto e Perda Total: 100% da TABELA FIPE com nome bem comprido")).toMatch(
      /^[a-z0-9-]{1,48}$/,
    );
  });
});

describe("primeiroIdLivre", () => {
  it("usa o id se estiver livre, senão numera", () => {
    expect(primeiroIdLivre("sul", ["norte"])).toBe("sul");
    expect(primeiroIdLivre("sul", ["sul", "sul-2"])).toBe("sul-3");
  });
});

describe("percentual", () => {
  it("lê em bps", () => {
    expect(lerPercentualEmBps("7")).toBe(700);
    expect(lerPercentualEmBps("7,5%")).toBe(750);
    expect(lerPercentualEmBps("0,25")).toBe(25);
    expect(lerPercentualEmBps("7.5")).toBeNull();
    expect(lerPercentualEmBps("")).toBeNull();
  });
  it("escreve de volta", () => {
    expect(formatarBps(700)).toBe("7");
    expect(formatarBps(750)).toBe("7,5");
  });
});

describe("centavosParaCampo", () => {
  it("formata como se digita", () => {
    expect(centavosParaCampo(24999)).toBe("249,99");
    expect(centavosParaCampo(1500000)).toBe("15.000,00");
    expect(centavosParaCampo(null)).toBe("");
  });
});

describe("situação das tabelas (R4)", () => {
  const tabelas = [
    { id: "se-antiga", regional_id: "sudeste", vigente_de: "2026-09-18", vigente_ate: "2026-09-29" },
    { id: "se-atual", regional_id: "sudeste", vigente_de: "2026-09-30", vigente_ate: null },
    { id: "se-nova", regional_id: "sudeste", vigente_de: "2027-01-01", vigente_ate: null },
    { id: "sul-a", regional_id: "sul", vigente_de: "2026-01-01", vigente_ate: null },
    { id: "sul-b", regional_id: "sul", vigente_de: "2026-06-01", vigente_ate: null },
  ];
  const s = situacoesDasTabelas(tabelas, "2026-12-16");
  it("marca a vigente, a encerrada e a futura", () => {
    expect(s.get("se-atual")).toBe("vigente");
    expect(s.get("se-antiga")).toBe("encerrada");
    expect(s.get("se-nova")).toBe("futura");
  });
  it("com duas servindo, vale a de início mais recente", () => {
    expect(s.get("sul-b")).toBe("vigente");
    expect(s.get("sul-a")).toBe("substituida");
  });
  it("escreve a vigência", () => {
    expect(textoDaVigencia(tabelas[0])).toBe("18/09/2026 a 29/09/2026");
    expect(textoDaVigencia(tabelas[1])).toBe("desde 30/09/2026, sem fim");
  });
});
