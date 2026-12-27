import { describe, expect, it } from "vitest";
import { sortearCliente, sortearCotacao } from "@/lib/claudio/sorteio";
import { digitosCelular } from "@/lib/formatos";
import { carregarDados, temDados } from "./dados";

/** Sorteio repetível: a mesma semente dá sempre a mesma sequência (LCG). */
function comSemente(semente: number) {
  let s = semente;
  return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
}

describe("cliente do Claudio", () => {
  it("tem nome completo e celular fictício com DDD", () => {
    for (let semente = 0; semente < 50; semente++) {
      const { nome, celular } = sortearCliente(comSemente(semente));
      expect(nome).toMatch(/^\S+ \S+$/);
      expect(celular).toMatch(/^11999990\d{3}$/);
      expect(digitosCelular(celular)).toBe(celular);
    }
  });
});

describe.skipIf(!temDados)("sorteio do Claudio", () => {
  it("sempre devolve uma cotação ok, com plano escolhido, e varia", () => {
    const dados = carregarDados();
    const modelos = new Set<string>();
    for (let semente = 1; semente <= 200; semente++) {
      const sorteada = sortearCotacao(dados, "equipe-interna", "2026-12-27", comSemente(semente));
      expect(sorteada?.resultado.status).toBe("ok");
      expect(sorteada?.resultado.plano_escolhido).toBeTruthy();
      modelos.add(sorteada!.entrada.modelo);
    }
    expect(modelos.size).toBeGreaterThan(100);
  });

  it("devolve null quando a base não existe", () => {
    expect(sortearCotacao(carregarDados(), "nao-existe", "2026-12-27", comSemente(1))).toBeNull();
  });
});
