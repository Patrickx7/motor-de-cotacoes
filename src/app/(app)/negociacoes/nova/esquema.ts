import { z } from "zod";
import { digitosCelular, lerReaisEmCentavos, normalizarPlaca, placaValida } from "@/lib/formatos";

/** O que o formulário de nova negociação manda (tudo texto, como vem do FormData). */
export const esquemaNovaNegociacao = z.object({
  cliente_nome: z.string().trim().min(2, "Informe o nome do cliente."),
  cliente_celular: z
    .string()
    .transform(digitosCelular)
    .refine((d) => d.length === 10 || d.length === 11, "Celular com DDD, ex.: (11) 98765-4321."),
  cliente_email: z
    .string()
    .trim()
    .toLowerCase()
    .refine((e) => e === "" || z.email().safeParse(e).success, "E-mail inválido.")
    .transform((e) => e || null),
  veiculo_tipo: z.enum(["carro", "moto", "caminhao"], { error: "Escolha o tipo do veículo." }),
  veiculo_placa: z
    .string()
    .transform(normalizarPlaca)
    .refine((p) => p === "" || placaValida(p), "Placa no formato ABC1234 ou ABC1D23.")
    .transform((p) => p || null),
  veiculo_marca: z.string().trim().min(1, "Escolha a marca."),
  veiculo_modelo: z.string().trim().min(1, "Escolha o modelo."),
  veiculo_ano_modelo: z
    .string()
    .trim()
    .min(1, "Escolha o ano do modelo.")
    .transform(Number)
    .refine((a) => Number.isInteger(a) && ((a >= 1950 && a <= 2100) || a === 32000), "Ano inválido."),
  veiculo_valor: z
    .string()
    .transform((v) => lerReaisEmCentavos(v))
    .refine((c): c is number => c !== null && c > 0, "Valor FIPE em reais, ex.: 85.432,00."),
  veiculo_codigo_fipe: z
    .string()
    .trim()
    .transform((c) => c || null),
  veiculo_uf: z.string().regex(/^[A-Z]{2}$/, "Escolha o estado onde o veículo circula."),
});

export type CampoNovaNegociacao = keyof z.input<typeof esquemaNovaNegociacao>;

export interface EstadoNovaNegociacao {
  erros: Partial<Record<CampoNovaNegociacao, string>>;
  mensagem: string | null;
}
