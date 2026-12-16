import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";
import { FormularioEntrar } from "./formulario";

export const metadata: Metadata = { title: "Entrar" };

const AVISOS: Record<string, string> = {
  "sem-acesso": "Seu acesso não está ativo. Fale com o administrador.",
};

/** O que o sistema faz, em três frases curtas (sem números inventados). */
const ETAPAS = [
  { titulo: "Cote", texto: "os planos lado a lado" },
  { titulo: "Ajuste", texto: "plano, adicionais e cupom" },
  { titulo: "Envie", texto: "a proposta pelo WhatsApp" },
];

/** Aviso vindo da URL (ex.: acesso desativado). Lê a requisição, então fica em Suspense. */
async function Aviso({ searchParams }: { searchParams: PageProps<"/entrar">["searchParams"] }) {
  const { motivo } = await searchParams;
  const aviso = typeof motivo === "string" ? AVISOS[motivo] : undefined;
  if (!aviso) return null;
  return (
    <p role="status" className="mb-6 border-l-2 border-dourado-400 bg-dourado-50 px-3 py-2 text-sm text-marinho-900">
      {aviso}
    </p>
  );
}

/** Feixes de luz dourada vindos do alto, bem discretos: só atmosfera. */
function Feixes() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute -top-40 left-[38%] h-[140%] w-40 origin-top rotate-[28deg] bg-gradient-to-b from-dourado-300/35 via-dourado-400/10 to-transparent blur-2xl" />
      <div className="absolute -top-40 left-[58%] h-[140%] w-72 origin-top rotate-[28deg] bg-gradient-to-b from-dourado-300/20 via-dourado-400/8 to-transparent blur-3xl" />
      <div className="absolute -top-40 left-[82%] h-[140%] w-24 origin-top rotate-[28deg] bg-gradient-to-b from-prata-200/10 to-transparent blur-2xl" />
      {/* Escudo da marca como marca-d'água. */}
      <Image
        src="/marca/aegis-escudo.webp"
        alt=""
        width={512}
        height={512}
        className="absolute -right-24 -bottom-28 hidden w-[28rem] opacity-[0.07] mix-blend-screen lg:block"
      />
    </div>
  );
}

export default function PaginaEntrar({ searchParams }: PageProps<"/entrar">) {
  return (
    <main className="flex min-h-dvh flex-col bg-white lg:flex-row">
      <section className="relative isolate flex flex-col justify-between overflow-hidden bg-marinho-950 px-6 pt-8 pb-10 text-white sm:px-10 lg:w-[56%] lg:px-14 lg:py-12">
        <Feixes />

        <Image
          src="/marca/aegis-logo-claro.webp"
          alt="AEGIS Seguros"
          width={800}
          height={278}
          priority
          className="h-auto w-36 lg:w-44"
        />

        <div className="mt-10 max-w-xl lg:mt-0">
          <p className="text-xs font-semibold tracking-[0.28em] text-dourado-300 uppercase">
            Área do consultor
          </p>
          <h1 className="mt-4 text-4xl leading-[1.05] font-semibold tracking-[-0.03em] sm:text-5xl lg:text-6xl">
            Da cotação à proposta <span className="text-dourado-300">em poucos minutos.</span>
          </h1>

          <ol className="mt-10 hidden max-w-lg grid-cols-3 sm:grid">
            {ETAPAS.map((etapa, i) => (
              <li
                key={etapa.titulo}
                className={i === 0 ? "pr-5" : "border-l border-white/15 px-5"}
              >
                <span className="block text-lg font-semibold text-dourado-200">{etapa.titulo}</span>
                <span className="mt-0.5 block text-sm leading-snug text-marinho-200">{etapa.texto}</span>
              </li>
            ))}
          </ol>
        </div>

        <p className="mt-10 hidden text-xs text-marinho-300 lg:block">
          AEGIS Seguros · Motor de cotações de proteção veicular
        </p>
      </section>

      <section className="flex flex-1 items-center justify-center px-6 py-12 sm:px-10">
        <div className="w-full max-w-sm">
          <h2 className="text-2xl font-semibold tracking-[-0.03em] text-marinho-950">Entrar</h2>
          <p className="mt-1.5 mb-8 text-sm text-prata-600">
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
