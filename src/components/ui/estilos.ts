// Classes compartilhadas por todas as telas. O padrão veio da tela de entrada:
// mudar aqui muda o sistema inteiro, e é isso que mantém as telas iguais.

export const estiloCampo =
  "h-11 w-full rounded-lg border border-prata-300 bg-white px-3 text-marinho-950 " +
  "placeholder:text-prata-400 focus:border-marinho-500 focus:outline-none " +
  "disabled:bg-prata-100 disabled:text-prata-500 aria-[invalid=true]:border-red-400";

export const estiloRotulo = "text-sm font-medium text-marinho-800";

const baseBotao =
  "inline-flex h-12 items-center justify-center rounded-lg px-5 font-semibold transition " +
  "disabled:cursor-wait disabled:opacity-70";

export const estiloBotao = {
  primario: `${baseBotao} bg-marinho-950 text-white hover:bg-marinho-800`,
  secundario: `${baseBotao} border border-prata-300 bg-white text-marinho-900 hover:border-marinho-400`,
  discreto: "text-sm font-medium text-marinho-600 underline-offset-4 hover:text-marinho-950 hover:underline",
} as const;

export const estiloEtiqueta = "text-xs font-semibold tracking-[0.28em] text-dourado-600 uppercase";
