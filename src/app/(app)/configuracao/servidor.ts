import "server-only";

import type { ZodError } from "zod";
import type { EstadoDoFormulario } from "./estado";

/** Erros do zod no formato da tela: o primeiro erro de cada campo. */
export function estadoComErros(erro: ZodError, mensagem = "Confira os campos marcados."): EstadoDoFormulario {
  const erros: Record<string, string> = {};
  for (const problema of erro.issues) {
    const campo = String(problema.path[0] ?? "");
    erros[campo] ??= problema.message;
  }
  return { ok: false, mensagem, erros };
}

export function falha(mensagem: string, erros: Record<string, string> = {}): EstadoDoFormulario {
  return { ok: false, mensagem, erros };
}

export function texto(dados: FormData, campo: string) {
  return String(dados.get(campo) ?? "").trim();
}

export function lista(dados: FormData, campo: string) {
  return dados.getAll(campo).map(String);
}

/** Mensagem do Postgres que dá para mostrar (as das nossas funções e travas). */
export function mensagemDoBanco(erro: { message: string; code?: string } | null, padrao: string) {
  if (!erro) return padrao;
  if (erro.code === "23503") return "Não dá: há outros registros que dependem deste.";
  if (erro.code === "23505") return "Já existe um registro igual.";
  if (erro.code === "P0001") return erro.message;
  return padrao;
}
