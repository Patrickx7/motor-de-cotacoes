"use client";

import {
  GearSix,
  Kanban,
  MapTrifold,
  PlusCircle,
  Receipt,
  SquaresFour,
  Stack,
  Table,
  UsersThree,
  type Icon,
} from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";

// Ícones Phosphor, traço fino: só no menu, para achar a tela de relance.
const ICONES = {
  inicio: SquaresFour,
  funil: Kanban,
  nova: PlusCircle,
  cotacoes: Receipt,
  regioes: MapTrifold,
  produtos: Stack,
  tabelas: Table,
  usuarios: UsersThree,
  configuracao: GearSix,
} satisfies Record<string, Icon>;

export interface ItemDoMenu {
  href: string;
  rotulo: string;
  icone: keyof typeof ICONES;
  /** Nome menor para a barra de baixo do celular, onde cabem 5 itens em 375 px. */
  rotuloCurto?: string;
  /** Outros endereços em que o item também fica ativo (as abas da mesma seção). */
  ativoEm?: string[];
}

export interface SecaoDoMenu {
  titulo: string;
  itens: ItemDoMenu[];
}

function confere(caminho: string, href: string) {
  return href === "/" ? caminho === "/" : caminho === href || caminho.startsWith(`${href}/`);
}

/** O item ativo é o mais específico: em /negociacoes/nova, "Nova negociação", não "Funil". */
function itemAtivo(caminho: string, itens: ItemDoMenu[]) {
  const candidatos = itens.flatMap((i) =>
    [i.href, ...(i.ativoEm ?? [])].filter((h) => confere(caminho, h)).map((h) => ({ item: i.href, tamanho: h.length })),
  );
  return candidatos.sort((a, b) => b.tamanho - a.tamanho)[0]?.item;
}

/** Menu lateral (computador): seções com título; o ativo ganha moldura dourada. */
export function MenuLateral({ secoes }: { secoes: SecaoDoMenu[] }) {
  const ativo = itemAtivo(
    usePathname(),
    secoes.flatMap((s) => s.itens),
  );
  return (
    <nav aria-label="Menu principal" className="flex flex-col gap-7">
      {secoes.map((secao) => (
        <div key={secao.titulo}>
          <p className="mb-2 px-3 text-[0.6875rem] font-semibold tracking-[0.2em] text-marinho-400 uppercase">
            {secao.titulo}
          </p>
          <ul className="flex flex-col gap-1">
            {secao.itens.map((item) => {
              const atual = item.href === ativo;
              const Icone = ICONES[item.icone];
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={atual ? "page" : undefined}
                    className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 text-sm transition ${
                      atual
                        ? "border-dourado-400/50 bg-dourado-400/10 font-semibold text-white"
                        : "border-transparent text-marinho-200 hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    <Icone
                      aria-hidden
                      weight={atual ? "regular" : "light"}
                      className={`size-5 shrink-0 ${atual ? "text-dourado-300" : "text-marinho-300"}`}
                    />
                    {item.rotulo}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/** Barra de baixo (celular): os mesmos itens, ícone sobre o nome. */
export function MenuInferior({ itens }: { itens: ItemDoMenu[] }) {
  const ativo = itemAtivo(usePathname(), itens);
  return (
    <nav
      aria-label="Menu principal"
      className="fixed inset-x-0 bottom-0 z-20 flex border-t border-marinho-800 bg-marinho-950 pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      {itens.map((item) => {
        const atual = item.href === ativo;
        const Icone = ICONES[item.icone];
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={atual ? "page" : undefined}
            className={`flex min-w-0 flex-1 flex-col items-center gap-0.5 border-t-2 pt-2 pb-2.5 text-xs whitespace-nowrap ${
              atual ? "border-dourado-400 font-semibold text-white" : "border-transparent text-marinho-200"
            }`}
          >
            <Icone aria-hidden weight="light" className={`size-6 ${atual ? "text-dourado-300" : ""}`} />
            {item.rotuloCurto ?? item.rotulo}
          </Link>
        );
      })}
    </nav>
  );
}

// Telas que usam a largura toda (o funil, com 5 colunas). As outras ficam
// estreitas e centralizadas, que é melhor para ler e preencher.
const LARGURA_TOTAL = [/^\/negociacoes$/, /^\/cotacoes$/, /^\/configuracao\/tabelas\/[^/]+$/];

/** A área do conteúdo, com a largura decidida pelo endereço. */
export function AreaDoConteudo({ children }: { children: React.ReactNode }) {
  const caminho = usePathname();
  const larga = LARGURA_TOTAL.some((r) => r.test(caminho));
  return (
    <main
      className={`mx-auto w-full px-4 pt-8 pb-28 sm:px-8 lg:pt-12 lg:pb-12 ${larga ? "max-w-[100rem]" : "max-w-5xl"}`}
    >
      {children}
    </main>
  );
}
