import Image from "next/image";
import type { ReactNode } from "react";

/** Página "não encontrada" com a marca: fundo marinho, logo e uma frase do que fazer. */
export function NaoEncontrada({ titulo, texto, acao }: { titulo: string; texto: string; acao?: ReactNode }) {
  return (
    <main className="relative flex min-h-dvh flex-1 flex-col overflow-hidden bg-marinho-950 px-6 py-10 text-white sm:px-12">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-[60%] h-[140%] w-56 origin-top rotate-[28deg] bg-gradient-to-b from-dourado-300/25 via-dourado-400/8 to-transparent blur-3xl"
      />
      <Image src="/marca/aegis-logo-claro.webp" alt="AEGIS Seguros" width={800} height={278} priority className="relative h-auto w-36" />
      <div className="relative my-auto max-w-xl py-16">
        <p className="text-xs font-semibold tracking-[0.28em] text-dourado-300 uppercase">Erro 404</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-[-0.03em] sm:text-5xl">
          {titulo}
          <span aria-hidden className="text-dourado-400">
            .
          </span>
        </h1>
        <p className="mt-4 text-lg text-marinho-200">{texto}</p>
        {acao && <div className="mt-8">{acao}</div>}
      </div>
    </main>
  );
}
