import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";
import { FormularioEntrar } from "./formulario";

export const metadata: Metadata = { title: "Entrar" };

const AVISOS: Record<string, string> = {
  "sem-acesso": "Seu acesso não está ativo. Fale com o administrador.",
};

/** Aviso vindo da URL (ex.: acesso desativado). Lê a requisição, então fica em Suspense. */
async function Aviso({ searchParams }: { searchParams: PageProps<"/entrar">["searchParams"] }) {
  const { motivo } = await searchParams;
  const aviso = typeof motivo === "string" ? AVISOS[motivo] : undefined;
  if (!aviso) return null;
  return (
    <p role="status" className="mb-5 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
      {aviso}
    </p>
  );
}

export default function PaginaEntrar({ searchParams }: PageProps<"/entrar">) {
  return (
    <main className="flex min-h-dvh flex-col lg:flex-row">
      {/* Marca: no celular vira uma faixa no topo. */}
      <section className="relative flex items-center justify-center overflow-hidden bg-marinho-950 px-6 py-10 lg:w-1/2 lg:py-0">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-24 -bottom-24 size-96 rounded-full bg-marinho-800/40 blur-3xl"
        />
        <div className="relative flex max-w-md flex-col items-center text-center">
          <Image
            src="/marca/aegis-logo.webp"
            alt="AEGIS Seguros — Sempre ao seu lado"
            width={1200}
            height={800}
            priority
            className="h-auto w-64 lg:w-96"
          />
          <p className="mt-2 hidden text-sm leading-relaxed text-marinho-200 lg:block">
            Cote, ajuste e envie a proposta de proteção veicular em poucos minutos.
          </p>
        </div>
      </section>

      <section className="flex flex-1 items-center justify-center px-6 py-10">
        <div className="w-full max-w-sm">
          <h1 className="text-2xl font-semibold text-marinho-950">Entrar</h1>
          <p className="mt-1 mb-8 text-sm text-prata-600">
            Use o e-mail e a senha que o administrador cadastrou para você.
          </p>
          <Suspense fallback={null}>
            <Aviso searchParams={searchParams} />
          </Suspense>
          <FormularioEntrar />
        </div>
      </section>
    </main>
  );
}
