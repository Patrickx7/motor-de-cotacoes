"use client";

/** Abre a janela de impressão do navegador (dá para salvar em PDF). */
export function BotaoImprimir() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="text-sm text-marinho-200 underline-offset-4 hover:text-white hover:underline print:hidden"
    >
      Salvar em PDF
    </button>
  );
}
