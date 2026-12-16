// Formato que as ações da Configuração devolvem para a tela (navegador e servidor).

export interface EstadoDoFormulario {
  ok: boolean;
  mensagem: string | null;
  /** Erro de cada campo, pelo name do campo. */
  erros: Record<string, string>;
}

export const ESTADO_INICIAL: EstadoDoFormulario = { ok: false, mensagem: null, erros: {} };

export interface ResultadoDaAcao {
  ok: boolean;
  erro?: string;
}
