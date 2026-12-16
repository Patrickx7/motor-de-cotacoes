import Link from "next/link";
import type { ReactNode } from "react";

// Peças de tela da Configuração, iguais em todas as seções.

export const GRUPOS = {
  regioes: [
    { href: "/configuracao/regionais", rotulo: "Regionais" },
    { href: "/configuracao/bases", rotulo: "Bases" },
  ],
  produtos: [
    { href: "/configuracao/planos", rotulo: "Planos" },
    { href: "/configuracao/servicos", rotulo: "Serviços" },
    { href: "/configuracao/adicionais", rotulo: "Adicionais" },
  ],
} as const;

/** Abas de texto entre as telas de um mesmo item do menu. */
export function Abas({
  abas,
  atual,
}: {
  abas: readonly { href: string; rotulo: string; quantidade?: number }[];
  atual: string;
}) {
  return (
    <nav aria-label="Seções" className="-mt-2 mb-8 flex gap-6 border-b border-areia-200">
      {abas.map((a) => {
        const ativa = a.href === atual;
        return (
          <Link
            key={a.href}
            href={a.href}
            aria-current={ativa ? "page" : undefined}
            className={`-mb-px border-b-2 pb-3 text-sm transition ${
              ativa
                ? "border-dourado-400 font-semibold text-marinho-950"
                : "border-transparent text-prata-600 hover:text-marinho-950"
            }`}
          >
            {a.rotulo}
            {a.quantidade !== undefined && (
              <span className="ml-1.5 text-xs font-normal text-prata-500 tabular-nums">{a.quantidade}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

/** Lista em linhas finas (sem cards), como no Início. */
export function Lista({ children, vazio }: { children: ReactNode[]; vazio: string }) {
  if (children.length === 0) {
    return <p className="border-t border-areia-200 py-6 text-sm text-prata-600">{vazio}</p>;
  }
  return <ul className="border-t border-areia-200">{children}</ul>;
}

/** Uma linha da lista: leva à edição do registro. */
export function Linha({
  href,
  titulo,
  detalhe,
  lado,
  marca,
}: {
  href: string;
  titulo: ReactNode;
  detalhe?: ReactNode;
  /** Informação à direita (contagens, valores). */
  lado?: ReactNode;
  /** Etiqueta curta ao lado do título ("Inativo", "Vigente"). */
  marca?: ReactNode;
}) {
  return (
    <li className="border-b border-areia-200">
      <Link
        href={href}
        className="-mx-3 flex items-center gap-4 rounded-lg px-3 py-4 transition hover:bg-white"
      >
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-marinho-950">{titulo}</span>
            {marca}
          </span>
          {detalhe && <span className="mt-0.5 block text-sm text-prata-600">{detalhe}</span>}
        </span>
        {lado && <span className="shrink-0 text-right text-sm text-prata-600 tabular-nums">{lado}</span>}
        <span aria-hidden className="shrink-0 text-prata-400">
          ›
        </span>
      </Link>
    </li>
  );
}

export function Marca({ children, tom = "neutro" }: { children: ReactNode; tom?: "neutro" | "ok" | "apagado" }) {
  const cores = {
    neutro: "bg-areia-100 text-marinho-800",
    ok: "bg-dourado-100 text-dourado-700",
    apagado: "bg-prata-100 text-prata-600",
  };
  return <span className={`rounded px-1.5 py-0.5 text-xs font-medium ${cores[tom]}`}>{children}</span>;
}

/** Siglas em pequenas etiquetas (estados de uma regional). */
export function Etiquetas({ itens }: { itens: string[] }) {
  return (
    <span className="mt-2 flex flex-wrap gap-1">
      {itens.map((i) => (
        <span
          key={i}
          className="rounded border border-areia-300 bg-areia-100 px-1.5 py-0.5 text-[11px] font-semibold tracking-wide text-marinho-800"
        >
          {i}
        </span>
      ))}
    </span>
  );
}

/** Título de um bloco dentro da página de edição. */
export function Bloco({ titulo, descricao, children }: { titulo: string; descricao?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-12 first:mt-0">
      <h2 className="text-lg font-semibold tracking-[-0.02em] text-marinho-950">{titulo}</h2>
      {descricao && <p className="mt-1 text-sm text-prata-600">{descricao}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

export function Voltar({ href, rotulo }: { href: string; rotulo: string }) {
  return (
    <Link href={href} className="mb-4 inline-block text-sm text-prata-600 hover:text-marinho-950">
      ← {rotulo}
    </Link>
  );
}
