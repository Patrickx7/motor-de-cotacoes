import { describe, expect, it } from "vitest";
import {
  digitosCelular,
  formatarAnoModelo,
  formatarCelular,
  formatarCentavos,
  lerReaisEmCentavos,
  normalizarPlaca,
  placaValida,
} from "@/lib/formatos";

describe("dinheiro", () => {
  it("lê valores como a FIPE escreve e como o vendedor digita", () => {
    expect(lerReaisEmCentavos("R$ 85.432,10")).toBe(8543210);
    expect(lerReaisEmCentavos("85432,1")).toBe(8543210);
    expect(lerReaisEmCentavos("85432")).toBe(8543200);
    expect(lerReaisEmCentavos("1.250")).toBe(125000);
    expect(lerReaisEmCentavos("0,05")).toBe(5);
  });

  it("recusa o que não é valor", () => {
    expect(lerReaisEmCentavos("")).toBeNull();
    expect(lerReaisEmCentavos("abc")).toBeNull();
    expect(lerReaisEmCentavos("12,345")).toBeNull();
    expect(lerReaisEmCentavos("1.25,00")).toBeNull();
  });

  it("formata centavos em reais", () => {
    expect(formatarCentavos(2499900)).toBe("R$ 24.999,00");
    expect(formatarCentavos(5)).toBe("R$ 0,05");
  });
});

describe("celular", () => {
  it("formata enquanto digita", () => {
    expect(formatarCelular("1")).toBe("(1");
    expect(formatarCelular("11987")).toBe("(11) 987");
    expect(formatarCelular("1198765432")).toBe("(11) 9876-5432");
    expect(formatarCelular("11987654321")).toBe("(11) 98765-4321");
  });

  it("guarda só os dígitos e tira o +55", () => {
    expect(digitosCelular("+55 (11) 98765-4321")).toBe("11987654321");
  });
});

describe("placa", () => {
  it("aceita a antiga e a Mercosul", () => {
    expect(placaValida(normalizarPlaca("abc-1234"))).toBe(true);
    expect(placaValida(normalizarPlaca("ABC1D23"))).toBe(true);
    expect(placaValida(normalizarPlaca("AB12345"))).toBe(false);
  });
});

describe("ano modelo", () => {
  it("mostra 32000 como zero km", () => {
    expect(formatarAnoModelo(32000)).toBe("Zero km");
    expect(formatarAnoModelo(2021)).toBe("2021");
    expect(formatarAnoModelo(null)).toBe("—");
  });
});
