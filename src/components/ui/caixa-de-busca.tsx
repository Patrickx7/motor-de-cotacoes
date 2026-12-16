"use client";

import { CaretDown } from "@phosphor-icons/react";
import { useId, useMemo, useRef, useState } from "react";
import { estiloCampo } from "./estilos";

/** Tira acentos e caixa, para "volks gol" achar "VW - VolksWagen Gol". */
function normalizar(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

/**
 * Campo com lista que abre ao tocar e filtra ao digitar (combobox).
 * Substitui o <datalist>, que no Android só aparece como sugestão no teclado.
 */
export function CaixaDeBusca({
  id,
  opcoes,
  valor,
  onEscolher,
  disabled,
  invalido,
  placeholder,
}: {
  id: string;
  opcoes: string[];
  valor: string;
  onEscolher: (texto: string) => void;
  disabled?: boolean;
  invalido?: boolean;
  placeholder?: string;
}) {
  const idLista = useId();
  const campo = useRef<HTMLInputElement>(null);
  const lista = useRef<HTMLUListElement>(null);
  const [aberta, setAberta] = useState(false);
  // O que filtra a lista: vazio ao abrir (mostra tudo), o texto digitado depois.
  const [filtro, setFiltro] = useState("");
  const [destaque, setDestaque] = useState(-1);

  const visiveis = useMemo(() => {
    const palavras = normalizar(filtro).split(/\s+/).filter(Boolean);
    if (palavras.length === 0) return opcoes;
    return opcoes.filter((o) => {
      const alvo = normalizar(o);
      return palavras.every((p) => alvo.includes(p));
    });
  }, [opcoes, filtro]);

  function abrir() {
    if (disabled || aberta) return;
    setFiltro("");
    setDestaque(Math.max(0, opcoes.indexOf(valor)));
    setAberta(true);
    // No celular o teclado cobre metade da tela: sobe o campo para a lista caber.
    if (window.matchMedia("(max-width: 1023px)").matches) {
      setTimeout(() => campo.current?.scrollIntoView({ block: "start", behavior: "smooth" }), 250);
    }
  }

  function escolher(texto: string) {
    onEscolher(texto);
    setAberta(false);
  }

  function moverDestaque(novo: number) {
    setDestaque(novo);
    lista.current?.children[novo]?.scrollIntoView({ block: "nearest" });
  }

  return (
    <div className="relative">
      <input
        ref={campo}
        id={id}
        role="combobox"
        aria-expanded={aberta}
        aria-controls={idLista}
        aria-autocomplete="list"
        aria-activedescendant={aberta && destaque >= 0 ? `${idLista}-${destaque}` : undefined}
        aria-invalid={invalido}
        autoComplete="off"
        spellCheck={false}
        autoCorrect="off"
        placeholder={placeholder}
        value={valor}
        disabled={disabled}
        onFocus={abrir}
        onClick={abrir}
        onBlur={() => setAberta(false)}
        onChange={(e) => {
          onEscolher(e.target.value);
          setFiltro(e.target.value);
          setDestaque(0);
          setAberta(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            if (!aberta) abrir();
            else moverDestaque(Math.min(destaque + 1, visiveis.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            moverDestaque(Math.max(destaque - 1, 0));
          } else if (e.key === "Enter" && aberta && visiveis[destaque]) {
            e.preventDefault();
            escolher(visiveis[destaque]);
          } else if (e.key === "Escape") {
            setAberta(false);
          }
        }}
        // A margem deixa o rótulo à vista quando o campo sobe no celular.
        className={`${estiloCampo} scroll-mt-12 pr-10`}
      />
      <CaretDown
        aria-hidden
        weight="bold"
        className={`pointer-events-none absolute top-3.5 right-3.5 size-4 text-prata-500 transition ${aberta ? "rotate-180" : ""}`}
      />
      {aberta && (
        <ul
          ref={lista}
          id={idLista}
          role="listbox"
          // Tocar na lista não pode tirar o foco do campo antes do clique valer.
          onMouseDown={(e) => e.preventDefault()}
          className="absolute inset-x-0 top-full z-30 mt-1 max-h-72 overflow-y-auto overscroll-contain rounded-lg border border-prata-300 bg-white py-1 shadow-lg"
        >
          {visiveis.length === 0 ? (
            <li className="px-3 py-2.5 text-sm text-prata-600">Nenhum modelo com “{filtro}”.</li>
          ) : (
            visiveis.map((o, i) => (
              <li
                key={o}
                id={`${idLista}-${i}`}
                role="option"
                aria-selected={o === valor}
                onClick={() => escolher(o)}
                onMouseEnter={() => setDestaque(i)}
                className={`cursor-pointer px-3 py-2.5 text-sm text-marinho-950 ${
                  i === destaque ? "bg-marinho-50" : ""
                } ${o === valor ? "font-semibold" : ""}`}
              >
                {o}
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
