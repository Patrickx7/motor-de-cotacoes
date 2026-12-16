"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export interface ItemDoMenu {
  href: string;
  rotulo: string;
}

function ativo(caminho: string, href: string) {
  return href === "/" ? caminho === "/" : caminho === href || caminho.startsWith(`${href}/`);
}

/** Menu lateral (computador): texto, sem ícones; o ativo ganha um fio dourado. */
export function MenuLateral({ itens }: { itens: ItemDoMenu[] }) {
  const caminho = usePathname();
  return (
    <nav aria-label="Menu principal" className="flex flex-col gap-0.5">
      {itens.map((item) => {
        const atual = ativo(caminho, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={atual ? "page" : undefined}
            className={`border-l-2 py-2 pl-4 text-sm transition ${
              atual
                ? "border-dourado-400 font-semibold text-white"
                : "border-transparent text-marinho-200 hover:border-marinho-600 hover:text-white"
            }`}
          >
            {item.rotulo}
          </Link>
        );
      })}
    </nav>
  );
}

/** Barra de baixo (celular): os mesmos itens, em texto. */
export function MenuInferior({ itens }: { itens: ItemDoMenu[] }) {
  const caminho = usePathname();
  return (
    <nav
      aria-label="Menu principal"
      className="fixed inset-x-0 bottom-0 z-20 flex border-t border-marinho-800 bg-marinho-950 pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      {itens.map((item) => {
        const atual = ativo(caminho, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={atual ? "page" : undefined}
            className={`flex-1 border-t-2 py-3 text-center text-sm ${
              atual ? "border-dourado-400 font-semibold text-white" : "border-transparent text-marinho-200"
            }`}
          >
            {item.rotulo}
          </Link>
        );
      })}
    </nav>
  );
}
