import type { ReactNode } from "react";
import { estiloEtiqueta } from "./estilos";

/** Etiqueta dourada em maiúsculas + título + descrição, como na tela de entrada. */
export function CabecalhoDePagina({
  etiqueta,
  titulo,
  descricao,
  acoes,
}: {
  etiqueta: string;
  titulo: ReactNode;
  descricao?: ReactNode;
  acoes?: ReactNode;
}) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-prata-200 pb-6">
      <div className="max-w-2xl">
        <p className={estiloEtiqueta}>{etiqueta}</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-[-0.035em] text-marinho-950">{titulo}</h1>
        {descricao && <p className="mt-2 text-prata-600">{descricao}</p>}
      </div>
      {acoes && <div className="flex gap-3">{acoes}</div>}
    </header>
  );
}
