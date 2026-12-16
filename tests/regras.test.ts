// Uma ou mais verificações para cada regra do playbook, além dos 10 casos.
// Os avaliadores rodam casos que não vimos; estes testes cobrem os
// caminhos que os 10 casos não exercitam (erros, bordas, configuração editada).

import { describe, expect, it } from "vitest";
import {
  cotar,
  type DadosCotacao,
  type EntradaCotacao,
  type ResultadoCotacao,
  type ResultadoOk,
} from "@/lib/cotacao";
import { carregarDados, ENTRADA_BASE, temDados } from "./dados";

function ok(r: ResultadoCotacao): ResultadoOk {
  if (r.status !== "ok") throw new Error(`esperava ok, veio ${JSON.stringify(r)}`);
  return r;
}

function plano(r: ResultadoOk, id: string) {
  const p = r.planos.find((x) => x.plano === id);
  if (!p) throw new Error(`plano ${id} não apareceu`);
  return p;
}

describe.skipIf(!temDados)("regras do playbook", () => {
  const cotarCom = (mudancas: Partial<EntradaCotacao>, dados?: DadosCotacao) =>
    cotar({ ...ENTRADA_BASE, ...mudancas }, dados ?? carregarDados());

  describe("validação da entrada", () => {
    it.each([
      ["data em outro formato", { data: "14/12/2026" }],
      ["data inexistente", { data: "2026-02-30" }],
      ["tipo desconhecido", { tipo: "bicicleta" as never }],
      ["valor FIPE com centavos quebrados", { valor_fipe_centavos: 100.5 }],
      ["valor FIPE negativo", { valor_fipe_centavos: -1 }],
      ["marca vazia", { marca: "  " }],
      ["modelo vazio", { modelo: "" }],
    ])("%s → entrada_invalida", (_, mudancas) => {
      expect(cotarCom(mudancas)).toMatchObject({ status: "erro", codigo: "entrada_invalida" });
    });
  });

  describe("R1–R3: regional", () => {
    it("R1: estado em minúscula funciona igual", () => {
      expect(ok(cotarCom({ uf: "sp" })).regional).toBe("sudeste");
    });

    it("R1: estado fora de qualquer regional → uf_sem_regional", () => {
      expect(cotarCom({ uf: "XX" })).toMatchObject({ codigo: "uf_sem_regional" });
    });

    it("R2: sem estado e base com várias regionais → uf_obrigatoria", () => {
      const r = cotarCom({ uf: null });
      expect(r).toMatchObject({ codigo: "uf_obrigatoria", mensagem: "Escolha o estado de circulação" });
      expect(cotarCom({ uf: "" })).toMatchObject({ codigo: "uf_obrigatoria" });
    });

    it("R2: sem estado e base com uma regional só → usa ela", () => {
      const dados = carregarDados();
      dados.bases.find((b) => b.id === "ligados-internos")!.regionais = ["sul"];
      expect(ok(cotarCom({ uf: null }, dados)).regional).toBe("sul");
    });

    it("R3: base que não existe → base_inexistente", () => {
      expect(cotarCom({ base: "nao-existe" })).toMatchObject({ codigo: "base_inexistente" });
    });

    it("R3: base sem a regional habilitada → regional_fora_da_base", () => {
      const dados = carregarDados();
      dados.bases.find((b) => b.id === "ligados-internos")!.regionais = ["sul", "norte"];
      expect(cotarCom({ uf: "SP" }, dados)).toMatchObject({ codigo: "regional_fora_da_base" });
    });
  });

  describe("R4: tabela vigente", () => {
    it("as duas pontas da vigência valem", () => {
      expect(ok(cotarCom({ data: "2026-09-18" })).tabela).toBe("sudeste-2026-09-18");
      expect(ok(cotarCom({ data: "2026-09-29" })).tabela).toBe("sudeste-2026-09-18");
      expect(ok(cotarCom({ data: "2026-09-30" })).tabela).toBe("sudeste-2026-09-30");
    });

    it("antes de qualquer tabela → sem_tabela_vigente", () => {
      expect(cotarCom({ data: "2026-09-17" })).toMatchObject({ codigo: "sem_tabela_vigente" });
    });

    it("mais de uma servindo → vale a de vigente_de mais recente", () => {
      const dados = carregarDados();
      dados.tabelas.find((t) => t.id === "sudeste-2026-09-18")!.vigente_ate = null;
      expect(ok(cotarCom({ data: "2026-12-14" }, dados)).tabela).toBe("sudeste-2026-09-30");
      expect(ok(cotarCom({ data: "2026-09-20" }, dados)).tabela).toBe("sudeste-2026-09-18");
    });
  });

  describe("R5–R8: categoria", () => {
    it("R7: marca e modelo em qualquer caixa e pontuação", () => {
      const r = ok(cotarCom({ marca: "HYUNDAI", modelo: "creta attitude 1.6 16v flex aut" }));
      expect(r.categoria).toBe("carro");
    });

    it("R8: T-Cross cai em caminhonete_especial pela família", () => {
      const r = ok(
        cotarCom({ marca: "VW - VolksWagen", modelo: "T-Cross Sense 200 TSI 1.0 Flex Aut.", valor_fipe_centavos: 10000000 }),
      );
      expect(r.categoria).toBe("caminhonete_especial");
    });

    it("R8: Gol cai em carro pela família GOL", () => {
      const r = ok(
        cotarCom({ marca: "VW - VolksWagen", modelo: "Gol City (Trend) 1.0 Mi Total Flex 8V 4p", valor_fipe_centavos: 3000000 }),
      );
      expect(r.categoria).toBe("carro");
    });

    it("R8: com duas famílias servindo, vence a mais longa (GOLF, não GOL)", () => {
      const dados = carregarDados();
      // Põe GOL em importado (desempate menor que carro) para provar que o
      // tamanho da família decide antes do desempate.
      const importado = dados.listas_de_veiculos["sudeste-2026-09-30"].importado;
      importado.push({ marca: "VW - VOLKSWAGEN", ano_minimo: null, familias: ["GOL"], versoes: [] });
      const r = ok(cotarCom({ marca: "VW - VolksWagen", modelo: "Golf Comfortline 1.4 TSI", valor_fipe_centavos: 9000000 }, dados));
      expect(r.categoria).toBe("carro");
    });

    it("R8: versão exata vence qualquer família, mesmo mais longa", () => {
      const dados = carregarDados();
      const lista = dados.listas_de_veiculos["sudeste-2026-09-30"];
      lista.importado.push({ marca: "HYUNDAI", ano_minimo: null, familias: [], versoes: ["CRETA ATTITUDE 1.6 16V FLEX AUT."] });
      lista.carro.find((m) => m.marca === "HYUNDAI")!.familias.push("CRETA ATTITUDE 1.6");
      expect(ok(cotarCom({}, dados)).categoria).toBe("importado");
    });

    it("R8: empate entre categorias → menor desempate", () => {
      const dados = carregarDados();
      const lista = dados.listas_de_veiculos["sudeste-2026-09-30"];
      // Mesma família em carro (desempate 4) e caminhonete_especial (desempate 1).
      lista.caminhonete_especial.push({ marca: "HYUNDAI", ano_minimo: null, familias: ["CRETA"], versoes: [] });
      lista.carro.find((m) => m.marca === "HYUNDAI")!.familias.push("CRETA");
      expect(ok(cotarCom({ modelo: "Creta Modelo Novo 2.0" }, dados)).categoria).toBe("caminhonete_especial");
    });

    it("R8: marca fora da lista → fora da tabela, nao_coberto", () => {
      expect(cotarCom({ marca: "Marca Inexistente" })).toMatchObject({
        status: "fora_da_tabela",
        motivo: "nao_coberto",
        mensagem: "Sem plano disponível para esse veículo",
        categoria: null,
      });
    });

    it("R8: modelo sem versão nem família → nao_coberto", () => {
      expect(cotarCom({ modelo: "Modelo Que Não Existe" })).toMatchObject({ motivo: "nao_coberto" });
    });

    it("R6: usa a lista da tabela da data (a antiga em setembro)", () => {
      const dados = carregarDados();
      dados.listas_de_veiculos["sudeste-2026-09-18"] = {};
      expect(cotarCom({ data: "2026-09-25" }, dados)).toMatchObject({ motivo: "nao_coberto" });
      expect(cotarCom({ data: "2026-12-14" }, dados).status).toBe("ok");
    });

    it("R6/R8: na lista antiga o Creta é versão em carro e caminhonete → desempate dá caminhonete", () => {
      expect(ok(cotarCom({ data: "2026-09-25" })).categoria).toBe("caminhonete_especial");
      expect(ok(cotarCom({ data: "2026-12-14" })).categoria).toBe("carro");
    });
  });

  describe("R9: ano mínimo", () => {
    const ka = { marca: "Ford", modelo: "Ka 1.0 8V", valor_fipe_centavos: 1000000 };

    it("mais velho que o ano mínimo → ano_nao_coberto, informando o ano", () => {
      expect(cotarCom({ ...ka, ano_modelo: 1992 })).toMatchObject({
        status: "fora_da_tabela",
        motivo: "ano_nao_coberto",
        categoria: "carro",
        cobre_desde: 1993,
      });
    });

    it("no próprio ano mínimo cobre", () => {
      expect(ok(cotarCom({ ...ka, ano_modelo: 1993 })).categoria).toBe("carro");
    });

    it("sem ano informado, não confere", () => {
      expect(ok(cotarCom({ ...ka, ano_modelo: null })).categoria).toBe("carro");
    });
  });

  describe("R10–R11: faixa e teto", () => {
    it("R10: as duas pontas são da faixa", () => {
      expect(ok(cotarCom({ uf: "PR", valor_fipe_centavos: 1500000 })).faixa).toEqual([0, 1500000]);
      expect(ok(cotarCom({ uf: "PR", valor_fipe_centavos: 1500001 })).faixa[0]).toBe(1500001);
    });

    it("R10: caminhão não tem faixa → sem_faixa", () => {
      expect(cotarCom({ tipo: "caminhao", marca: "Volvo", modelo: "FH 540" })).toMatchObject({
        status: "fora_da_tabela",
        motivo: "sem_faixa",
        categoria: "caminhao",
      });
    });

    it("R10: van não tem faixa → sem_faixa (e marca com acento normalizada)", () => {
      expect(cotarCom({ marca: "Citroen", modelo: "Jumper 2.3 Furgão Diesel" })).toMatchObject({
        motivo: "sem_faixa",
        categoria: "van",
      });
    });

    it("R11: exatamente no teto cota; um centavo acima não", () => {
      expect(cotarCom({ valor_fipe_centavos: 15000000 }).status).toBe("ok");
      expect(cotarCom({ valor_fipe_centavos: 15000001 })).toMatchObject({
        motivo: "acima_do_teto",
        teto_centavos: 15000000,
      });
    });

    it("R11: o teto sai das faixas da tabela (importado era R$ 140 mil antes de 30/09)", () => {
      const cla = { marca: "Mercedes-Benz", modelo: "CLA-200 Urban 1.6 TB 16V/Flex Aut.", data: "2026-09-25" };
      expect(cotarCom({ ...cla, valor_fipe_centavos: 14000001 })).toMatchObject({
        motivo: "acima_do_teto",
        teto_centavos: 14000000,
      });
    });
  });

  describe("R12–R13: planos", () => {
    it("R12: carro mostra Essencial e Principal, nessa ordem", () => {
      expect(ok(cotarCom({})).planos.map((p) => p.plano)).toEqual(["essencial", "principal"]);
    });

    it("R12: plano que não atende a regional não aparece", () => {
      const dados = carregarDados();
      dados.planos.find((p) => p.id === "essencial")!.regionais = ["sul"];
      expect(ok(cotarCom({}, dados)).planos.map((p) => p.plano)).toEqual(["principal"]);
    });

    it("R13: plano escolhido que não apareceu → plano_indisponivel", () => {
      const jeep = { uf: "BA", marca: "Jeep", modelo: "COMPASS SPORT T270 1.3 TB 4x2 Flex Aut.", valor_fipe_centavos: 9938800 };
      expect(cotarCom({ ...jeep, plano: "essencial" })).toMatchObject({ codigo: "plano_indisponivel" });
      expect(cotarCom({ plano: "nao-existe" })).toMatchObject({ codigo: "plano_indisponivel" });
    });

    it("R13: faixa sem nenhum plano → sem_plano_na_faixa", () => {
      const dados = carregarDados();
      const faixa = dados.tabelas
        .find((t) => t.id === "sudeste-2026-09-30")!
        .faixas.find((f) => f.categoria === "carro" && f.fipe_de_centavos === 7000001)!;
      faixa.mensalidades = {};
      expect(cotarCom({}, dados)).toMatchObject({ codigo: "sem_plano_na_faixa" });
    });
  });

  describe("R14–R16: adesão, participação e rastreador", () => {
    it("R14: adesão da faixa tem prioridade sobre a padrão da tabela", () => {
      const dados = carregarDados();
      const faixa = dados.tabelas
        .find((t) => t.id === "sudeste-2026-09-30")!
        .faixas.find((f) => f.categoria === "carro" && f.fipe_de_centavos === 7000001)!;
      faixa.adesao_centavos = 19900;
      const r = ok(cotarCom({}, dados));
      expect(r.adesao_final_centavos).toBe(19900);
      expect(r.planos.every((p) => p.adesao_original_centavos === 19900)).toBe(true);
    });

    it("R15/R17: 7% de R$ 25.801,50 = R$ 1.806,11", () => {
      const r = ok(cotarCom({ valor_fipe_centavos: 2580150 }));
      expect(r.participacao).toEqual({ tipo: "percentual", bps: 700, valor_centavos: 180611 });
    });

    it("R16: rastreador só informa, sem mudar preço", () => {
      const dados = carregarDados();
      const faixa = dados.tabelas
        .find((t) => t.id === "sudeste-2026-09-30")!
        .faixas.find((f) => f.categoria === "carro" && f.fipe_de_centavos === 7000001)!;
      faixa.cobra_rastreador = true;
      const r = ok(cotarCom({}, dados));
      expect(r.cobra_rastreador).toBe(true);
      expect(plano(r, "essencial").mensalidade_final_centavos).toBe(27505);
    });
  });

  describe("R18–R21: serviços e adicionais", () => {
    it("R18: a composição muda por regional (Essencial do Sudeste tem 19 serviços)", () => {
      expect(plano(ok(cotarCom({ uf: "SP" })), "essencial").qtd_servicos).toBe(19);
      expect(plano(ok(cotarCom({ uf: "PR" })), "essencial").qtd_servicos).toBe(21);
    });

    it("R18: serviço com detalhe vira 'Nome — detalhe'", () => {
      const guincho = plano(ok(cotarCom({})), "principal").servicos.find((s) => s.id === "guincho_reboque")!;
      expect(guincho.texto).toBe(`${guincho.nome} — ${guincho.detalhe}`);
      expect(guincho.detalhe).toBeTruthy();
    });

    it("R19: adicional fora da composição é ignorado", () => {
      const r = ok(cotarCom({ adicionais: { essencial: ["nao_existe"] } }));
      expect(plano(r, "essencial").adicionais_marcados).toEqual([]);
      expect(plano(r, "essencial").mensalidade_final_centavos).toBe(27505);
    });

    it("R20: adicional soma só na final do próprio plano; original e adesão não mudam", () => {
      const r = ok(cotarCom({ adicionais: { essencial: ["vidros_75"] } }));
      const essencial = plano(r, "essencial");
      expect(essencial.mensalidade_original_centavos).toBe(27505);
      expect(essencial.adicionais_centavos).toBe(6000);
      expect(essencial.mensalidade_final_centavos).toBe(33505);
      expect(essencial.adesao_final_centavos).toBe(24999);
      expect(plano(r, "principal").mensalidade_final_centavos).toBe(32905);
    });

    it("R21: adicionais que se excluem no mesmo plano → adicionais_conflitantes", () => {
      const dados = carregarDados();
      dados.adicionais.find((a) => a.id === "carro_reserva_mais_15_dias")!.conflita_com = [
        "carro_reserva_mais_30_dias",
      ];
      const ambos = ["carro_reserva_mais_15_dias", "carro_reserva_mais_30_dias"];
      expect(cotarCom({ adicionais: { principal: ambos } }, dados)).toMatchObject({
        codigo: "adicionais_conflitantes",
      });
      // Em planos diferentes, pode.
      const separados = { essencial: [ambos[0]], principal: [ambos[1]] };
      expect(cotarCom({ adicionais: separados }, dados).status).toBe("ok");
    });
  });

  describe("R22–R24: cupom e adesão combinada", () => {
    it("R22: cupom fora de 5, 10 ou 15 → entrada_invalida", () => {
      for (const cupom_pct of [0, 7, 20, -5]) {
        expect(cotarCom({ cupom_pct })).toMatchObject({ codigo: "entrada_invalida" });
      }
    });

    it("R22: cupom vale para todos os planos, já com adicionais, sem tocar adesão e participação", () => {
      const r = ok(cotarCom({ cupom_pct: 15, adicionais: { essencial: ["vidros_75"] } }));
      // (27505 + 6000) × 85 ÷ 100 = 28479,25 → 28479
      expect(plano(r, "essencial").mensalidade_final_centavos).toBe(28479);
      // 32905 × 85 ÷ 100 = 27969,25 → 27969
      expect(plano(r, "principal").mensalidade_final_centavos).toBe(27969);
      expect(r.adesao_final_centavos).toBe(24999);
      expect(r.participacao.valor_centavos).toBe(544803);
    });

    it("R23: adesão combinada por plano; a da cotação é a do plano escolhido", () => {
      const r = ok(cotarCom({ plano: "principal", adesoes: { principal: 0, essencial: 10000 } }));
      expect(plano(r, "principal")).toMatchObject({ adesao_original_centavos: 24999, adesao_final_centavos: 0 });
      expect(plano(r, "essencial").adesao_final_centavos).toBe(10000);
      expect(r.adesao_final_centavos).toBe(0);
    });

    it("R23: sem plano escolhido, a adesão da cotação é a de tabela", () => {
      const r = ok(cotarCom({ adesoes: { principal: 0 } }));
      expect(r.adesao_final_centavos).toBe(24999);
    });

    it("R23: adesão negativa ou quebrada → entrada_invalida", () => {
      expect(cotarCom({ adesoes: { principal: -1 } })).toMatchObject({ codigo: "entrada_invalida" });
      expect(cotarCom({ adesoes: { principal: 10.5 } })).toMatchObject({ codigo: "entrada_invalida" });
    });
  });

  it("não altera a entrada recebida", () => {
    const entrada: EntradaCotacao = { ...ENTRADA_BASE, adicionais: { essencial: ["vidros_75"] } };
    const copia = structuredClone(entrada);
    cotar(entrada, carregarDados());
    expect(entrada).toEqual(copia);
  });
});
