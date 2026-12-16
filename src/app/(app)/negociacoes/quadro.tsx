"use client";

import { ArrowSquareOut, CaretDown, Clock, DotsThree, MagnifyingGlass, SlidersHorizontal } from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { estiloBotao, estiloCampo } from "@/components/ui/estilos";
import { formatarCentavos } from "@/lib/formatos";
import { ETAPAS, type Etapa } from "@/lib/funil";
import { moverEtapa } from "./[id]/acoes";

export interface Situacao {
  tom: "neutro" | "atencao" | "alerta" | "perda";
  texto: string;
}

export interface ItemDoQuadro {
  id: string;
  numero: number;
  etapa: Etapa;
  cliente: string;
  iniciais: string;
  veiculo: string;
  ano: string | null;
  mensalidadeCentavos: number | null;
  mensalidade: string | null;
  proposta: string | null;
  situacao: Situacao | null;
  quando: string;
  vendedorId: string;
  vendedor: string | null;
}

/** Cor de cada etapa: marinho nas abertas (do claro ao escuro), dourado na venda, vermelho apagado na perda. */
const COR: Record<Etapa, { fio: string; ponto: string; descricao: string }> = {
  novo_lead: { fio: "border-t-prata-400", ponto: "bg-prata-400", descricao: "Primeiro contato, ainda sem cotação" },
  cotacao: { fio: "border-t-marinho-400", ponto: "bg-marinho-400", descricao: "Cotação gerada e proposta enviada" },
  em_negociacao: { fio: "border-t-marinho-700", ponto: "bg-marinho-700", descricao: "Conversando para fechar" },
  venda: { fio: "border-t-dourado-400", ponto: "bg-dourado-400", descricao: "Negócio fechado" },
  perdida: { fio: "border-t-[#b4574e]", ponto: "bg-[#b4574e]", descricao: "Encerrada sem venda" },
};

const TOM: Record<Situacao["tom"], string> = {
  neutro: "bg-creme-200 text-marinho-800",
  atencao: "bg-dourado-100 text-dourado-700",
  alerta: "bg-red-50 text-red-800",
  perda: "bg-red-50 text-red-800",
};

const semAcento = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

/** O menu "⋯" do bloco: abrir a negociação, abrir a proposta, mover de etapa. */
function MenuDoBloco({
  item,
  aberto,
  aoAlternar,
  aoMover,
}: {
  item: ItemDoQuadro;
  aberto: boolean;
  aoAlternar: (aberto: boolean) => void;
  aoMover: (destino: Etapa) => void;
}) {
  const caixa = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aberto) return;
    const fora = (ev: PointerEvent) => {
      if (!caixa.current?.contains(ev.target as Node)) aoAlternar(false);
    };
    const esc = (ev: KeyboardEvent) => ev.key === "Escape" && aoAlternar(false);
    document.addEventListener("pointerdown", fora);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", fora);
      document.removeEventListener("keydown", esc);
    };
  }, [aberto, aoAlternar]);

  const itemDoMenu = "block w-full px-3 py-2 text-left text-sm text-marinho-900 hover:bg-creme-100";
  return (
    <div ref={caixa} className={`relative ${aberto ? "z-30" : "z-10"}`}>
      <button
        type="button"
        aria-label={`Ações de ${item.cliente}`}
        aria-expanded={aberto}
        onClick={() => aoAlternar(!aberto)}
        className="grid size-8 place-items-center rounded-md text-prata-600 hover:bg-creme-100 hover:text-marinho-950"
      >
        <DotsThree weight="bold" className="size-5" />
      </button>
      {aberto && (
        <div
          role="menu"
          className="absolute top-9 right-0 w-56 overflow-hidden rounded-lg border border-prata-200 bg-white py-1 shadow-lg"
        >
          <Link role="menuitem" href={`/negociacoes/${item.id}`} className={itemDoMenu}>
            Abrir negociação
          </Link>
          {item.proposta && (
            <a role="menuitem" href={item.proposta} target="_blank" rel="noopener" className={itemDoMenu}>
              Abrir proposta
            </a>
          )}
          <p className="mt-1 border-t border-prata-200 px-3 pt-2 pb-1 text-xs font-semibold tracking-[0.14em] text-prata-500 uppercase">
            Mover para
          </p>
          {ETAPAS.filter((e) => e.id !== item.etapa).map((e) => (
            <button
              key={e.id}
              role="menuitem"
              type="button"
              onClick={() => {
                aoAlternar(false);
                aoMover(e.id);
              }}
              className={`${itemDoMenu} flex items-center gap-2`}
            >
              <span aria-hidden className={`size-2 rounded-full ${COR[e.id].ponto}`} />
              {e.nome}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Bloco({
  item,
  arrastavel,
  mostrarVendedor,
  menuAberto,
  aoAlternarMenu,
  aoMover,
  aoComecarArrasto,
}: {
  item: ItemDoQuadro;
  arrastavel: boolean;
  mostrarVendedor: boolean;
  menuAberto: boolean;
  aoAlternarMenu: (aberto: boolean) => void;
  aoMover: (destino: Etapa) => void;
  aoComecarArrasto?: () => void;
}) {
  return (
    <li
      draggable={arrastavel}
      onDragStart={(ev) => {
        ev.dataTransfer.setData("text/plain", item.id);
        ev.dataTransfer.effectAllowed = "move";
        aoComecarArrasto?.();
      }}
      className={`relative rounded-lg border p-4 shadow-[0_1px_2px_rgb(5_13_28/0.05)] transition hover:border-marinho-300 hover:shadow-[0_4px_12px_rgb(5_13_28/0.08)] border-areia-200 bg-white ${arrastavel ? "cursor-grab active:cursor-grabbing" : ""} ${menuAberto ? "z-20" : ""}`}
    >
      <div className="flex items-start justify-between gap-2">
        <span
          aria-hidden
          className="grid size-8 shrink-0 place-items-center rounded-full bg-creme-200 text-xs font-semibold text-marinho-800"
        >
          {item.iniciais}
        </span>
        <MenuDoBloco item={item} aberto={menuAberto} aoAlternar={aoAlternarMenu} aoMover={aoMover} />
      </div>

      {/* O link cobre o bloco inteiro; o menu e a proposta ficam por cima dele. */}
      <Link
        href={`/negociacoes/${item.id}`}
        draggable={false}
        title={item.cliente}
        className="mt-3 block truncate leading-snug font-semibold text-marinho-950 after:absolute after:inset-0 after:rounded-lg"
      >
        {item.cliente}
      </Link>
      {/* Tudo com altura fixa: os blocos ficam do mesmo tamanho, com ou sem cada dado. */}
      <p className="mt-1 line-clamp-2 min-h-[2lh] text-sm leading-snug text-prata-600">
        {item.veiculo}
        {item.ano && ` · ${item.ano}`}
      </p>

      <p className="mt-3 flex h-8 items-baseline tabular-nums">
        {item.mensalidade ? (
          <>
            <span className="text-xl font-[550] tracking-[-0.02em] text-marinho-950">{item.mensalidade}</span>
            <span className="ml-1 text-xs text-prata-600">/mês</span>
          </>
        ) : (
          <span className="self-center text-sm text-prata-500">Sem valor ainda</span>
        )}
      </p>

      <div className="mt-2 h-6">
        {item.situacao && (
          <p
            title={item.situacao.texto}
            className={`inline-block max-w-full truncate rounded px-2 py-1 text-xs leading-4 font-medium ${TOM[item.situacao.tom]}`}
          >
            {item.situacao.texto}
          </p>
        )}
      </div>

      <div className="mt-3 flex h-10 items-center justify-between gap-2 border-t border-prata-200 pt-1 text-xs text-prata-600">
        <span className="flex min-w-0 items-center gap-1.5 tabular-nums">
          <Clock aria-hidden className="size-4 shrink-0" />
          <span className="truncate">
            {item.quando}
            {mostrarVendedor && item.vendedor && ` · ${item.vendedor.split(" ")[0]}`}
          </span>
        </span>
        {item.proposta && (
          <a
            href={item.proposta}
            target="_blank"
            rel="noopener"
            title="Abrir proposta"
            aria-label={`Abrir proposta de ${item.cliente}`}
            className="relative z-10 grid size-7 shrink-0 place-items-center rounded text-marinho-600 hover:bg-creme-100 hover:text-marinho-950"
          >
            <ArrowSquareOut className="size-4" />
          </a>
        )}
      </div>
    </li>
  );
}

export function QuadroDoFunil({
  inicial,
  mostrarVendedor,
}: {
  inicial: ItemDoQuadro[];
  mostrarVendedor: boolean;
}) {
  const router = useRouter();
  const [itens, setItens] = useState(inicial);
  // Quando o servidor manda a lista nova (router.refresh), ela substitui a da tela.
  const [recebido, setRecebido] = useState(inicial);
  if (recebido !== inicial) {
    setRecebido(inicial);
    setItens(inicial);
  }
  const [busca, setBusca] = useState("");
  const [vendedor, setVendedor] = useState("todos");
  const [arrastando, setArrastando] = useState<string | null>(null);
  const [sobre, setSobre] = useState<Etapa | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [perdendo, setPerdendo] = useState<ItemDoQuadro | null>(null);
  const [motivo, setMotivo] = useState("");
  const [aba, setAba] = useState<Etapa>(() => ETAPAS.find((e) => inicial.some((i) => i.etapa === e.id))?.id ?? "novo_lead");
  const [salvando, iniciar] = useTransition();
  const dialogo = useRef<HTMLDialogElement>(null);
  const abas = useRef<HTMLDivElement>(null);

  // No celular, a aba escolhida sempre aparece inteira na faixa de abas.
  useEffect(() => {
    abas.current
      ?.querySelector<HTMLElement>('[aria-selected="true"]')
      ?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
  }, [aba]);

  const vendedores = [...new Map(itens.filter((i) => i.vendedor).map((i) => [i.vendedorId, i.vendedor!])).entries()].sort(
    (a, b) => a[1].localeCompare(b[1]),
  );

  const termo = semAcento(busca.trim());
  const visiveis = itens.filter((i) => {
    if (vendedor !== "todos" && i.vendedorId !== vendedor) return false;
    if (termo && !semAcento(`${i.cliente} ${i.veiculo} ${i.numero}`).includes(termo)) return false;
    return true;
  });
  const daEtapa = (etapa: Etapa) => visiveis.filter((i) => i.etapa === etapa);
  const soma = (lista: ItemDoQuadro[]) => lista.reduce((t, i) => t + (i.mensalidadeCentavos ?? 0), 0);

  /** Move já na tela e confirma no servidor; se o servidor recusar, volta e avisa. */
  function mover(item: ItemDoQuadro, destino: Etapa, motivoDaPerda: string | null = null) {
    if (item.etapa === destino) return;
    const antes = itens;
    const abaAntes = aba;
    setAviso(null);
    setAba(destino); // no celular, a tela acompanha a negociação até a aba nova
    setItens((atuais) =>
      atuais.map((i) =>
        i.id === item.id
          ? {
              ...i,
              etapa: destino,
              situacao: destino === "perdida" && motivoDaPerda ? { tom: "perda", texto: motivoDaPerda } : i.situacao,
            }
          : i,
      ),
    );
    iniciar(async () => {
      const r = await moverEtapa(item.id, destino, motivoDaPerda);
      if (!r.ok) {
        setItens(antes);
        setAba(abaAntes);
        setAviso(`${item.cliente}: ${r.erro}`);
        return;
      }
      router.refresh();
    });
  }

  /** Perdida precisa do motivo: abre a janelinha antes de mover. */
  function pedirMover(item: ItemDoQuadro, destino: Etapa) {
    if (item.etapa === destino) return;
    if (destino === "perdida") {
      setPerdendo(item);
      setMotivo("");
      dialogo.current?.showModal();
      return;
    }
    mover(item, destino);
  }

  function soltar(destino: Etapa, id: string) {
    setSobre(null);
    setArrastando(null);
    const item = itens.find((i) => i.id === id);
    if (item) pedirMover(item, destino);
  }

  const bloco = (item: ItemDoQuadro, arrastavel: boolean) => (
    <Bloco
      key={item.id}
      item={item}
      arrastavel={arrastavel && !salvando}
      mostrarVendedor={mostrarVendedor}
      menuAberto={menu === item.id}
      aoAlternarMenu={(aberto) => setMenu(aberto ? item.id : null)}
      aoMover={(destino) => pedirMover(item, destino)}
      aoComecarArrasto={() => {
        setMenu(null);
        setArrastando(item.id);
      }}
    />
  );

  return (
    <>
      {/* Busca e filtros (o filtro de vendedor é só do administrador). */}
      <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-center">
        <label className="relative lg:w-96">
          <span className="sr-only">Buscar</span>
          <MagnifyingGlass
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-prata-500"
          />
          <input
            type="search"
            value={busca}
            onChange={(ev) => setBusca(ev.target.value)}
            placeholder="Buscar nome, veículo ou negociação…"
            className={`${estiloCampo} pl-10`}
          />
        </label>
        {mostrarVendedor && (
          <label className="relative lg:ml-auto lg:w-60">
            <span className="sr-only">Vendedor</span>
            <SlidersHorizontal
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-prata-500"
            />
            <select
              value={vendedor}
              onChange={(ev) => setVendedor(ev.target.value)}
              className={`${estiloCampo} appearance-none pr-10 pl-10 text-sm`}
            >
              <option value="todos">Todos os vendedores</option>
              {vendedores.map(([id, nome]) => (
                <option key={id} value={id}>
                  {nome}
                </option>
              ))}
            </select>
            <CaretDown
              aria-hidden
              weight="bold"
              className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-marinho-800"
            />
          </label>
        )}
      </div>

      <div aria-live="polite">
        {aviso && (
          <p role="alert" className="mb-5 border-l-2 border-red-400 bg-red-50 px-4 py-3 text-sm text-red-900">
            {aviso}
          </p>
        )}
      </div>

      {/* Computador: colunas lado a lado, arrastando os blocos. */}
      <div className={`hidden gap-4 lg:grid lg:grid-cols-5 ${salvando ? "cursor-progress" : ""}`}>
        {ETAPAS.map((etapa) => {
          const lista = daEtapa(etapa.id);
          const alvo = sobre === etapa.id && arrastando !== null;
          return (
            <section
              key={etapa.id}
              aria-label={`${etapa.nome}: ${lista.length}`}
              onDragOver={(ev) => {
                ev.preventDefault();
                ev.dataTransfer.dropEffect = "move";
                if (sobre !== etapa.id) setSobre(etapa.id);
              }}
              onDragLeave={(ev) => {
                if (!ev.currentTarget.contains(ev.relatedTarget as Node)) setSobre(null);
              }}
              onDrop={(ev) => {
                ev.preventDefault();
                soltar(etapa.id, ev.dataTransfer.getData("text/plain"));
              }}
              className={`flex min-h-[34rem] flex-col rounded-xl border border-t-[3px] border-areia-200 p-3 transition ${COR[etapa.id].fio} ${
                alvo ? "bg-dourado-50 ring-2 ring-dourado-300" : "bg-areia-100"
              }`}
            >
              <header className="px-1 pt-1 pb-4">
                <h2 className="flex items-center gap-2 font-semibold text-marinho-950">
                  <span aria-hidden className={`size-2 rounded-full ${COR[etapa.id].ponto}`} />
                  {etapa.nome}
                  <span className="ml-auto rounded-md border border-areia-200 bg-white px-1.5 text-xs font-medium text-marinho-700 tabular-nums">
                    {lista.length}
                  </span>
                </h2>
                <p className="mt-1 pl-4 text-xs text-prata-600 tabular-nums">{formatarCentavos(soma(lista))} /mês</p>
              </header>

              {lista.length > 0 ? (
                <ul className="flex flex-col gap-3">{lista.map((item) => bloco(item, true))}</ul>
              ) : (
                <p className={`flex flex-1 items-center justify-center rounded-lg px-4 text-center text-sm text-prata-500 ${alvo ? "border border-dashed border-dourado-300" : ""}`}>
                  {alvo ? "Solte aqui" : "Nenhuma negociação nesta etapa"}
                </p>
              )}

              <p className="mt-auto flex items-center gap-1.5 px-1 pt-4 text-xs text-prata-500">
                <span aria-hidden className={`size-1.5 rounded-full ${COR[etapa.id].ponto}`} />
                {COR[etapa.id].descricao}
              </p>
            </section>
          );
        })}
      </div>

      {/* Celular: uma etapa por vez, em abas; o "⋯" de cada bloco move de etapa. */}
      <div className="lg:hidden">
        <div
          ref={abas}
          role="tablist"
          aria-label="Etapas do funil"
          className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]"
        >
          {ETAPAS.map((etapa) => {
            const ativa = aba === etapa.id;
            return (
              <button
                key={etapa.id}
                type="button"
                role="tab"
                aria-selected={ativa}
                onClick={() => setAba(etapa.id)}
                className={`flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-sm whitespace-nowrap transition ${
                  ativa
                    ? "border-marinho-950 bg-marinho-950 font-semibold text-white"
                    : "border-prata-300 bg-white text-marinho-800"
                }`}
              >
                <span aria-hidden className={`size-2 rounded-full ${COR[etapa.id].ponto}`} />
                {etapa.nome}
                <span className="tabular-nums opacity-70">{daEtapa(etapa.id).length}</span>
              </button>
            );
          })}
        </div>

        <section role="tabpanel" aria-label={ETAPAS.find((e) => e.id === aba)?.nome} className="mt-5">
          <header className="mb-3 flex items-baseline justify-between">
            <h2 className="flex items-center gap-2 font-semibold text-marinho-950">
              <span aria-hidden className={`size-2 rounded-full ${COR[aba].ponto}`} />
              {ETAPAS.find((e) => e.id === aba)?.nome}
            </h2>
            <span className="text-sm text-prata-600 tabular-nums">{formatarCentavos(soma(daEtapa(aba)))} /mês</span>
          </header>
          {daEtapa(aba).length === 0 ? (
            <p className="rounded-lg border border-dashed border-areia-300 bg-areia-100 px-4 py-10 text-center text-sm text-prata-500">
              Nenhuma negociação nesta etapa.
            </p>
          ) : (
            <ul className="flex flex-col gap-3">{daEtapa(aba).map((item) => bloco(item, false))}</ul>
          )}
          <p className="mt-4 text-xs text-prata-500">{COR[aba].descricao}</p>
        </section>
      </div>

      <dialog
        ref={dialogo}
        onClose={() => setPerdendo(null)}
        className="m-auto w-[min(28rem,calc(100%-2rem))] rounded-lg p-0 shadow-xl backdrop:bg-marinho-950/40"
      >
        <form
          method="dialog"
          className="flex flex-col gap-3 p-6"
          onSubmit={(ev) => {
            if (!perdendo) return;
            if (motivo.trim().length < 3) {
              ev.preventDefault();
              return;
            }
            mover(perdendo, "perdida", motivo.trim());
          }}
        >
          <h2 className="text-lg font-semibold text-marinho-950">Marcar como perdida</h2>
          <label htmlFor="motivo-perda" className="text-sm text-marinho-800">
            Por que a negociação de {perdendo?.cliente.split(" ")[0]} foi perdida?
          </label>
          <input
            id="motivo-perda"
            autoFocus
            required
            minLength={3}
            maxLength={300}
            value={motivo}
            onChange={(ev) => setMotivo(ev.target.value)}
            placeholder="Ex.: achou mais barato em outra associação"
            className={estiloCampo}
          />
          <div className="mt-2 flex justify-end gap-3">
            <button type="button" onClick={() => dialogo.current?.close()} className={estiloBotao.secundario}>
              Cancelar
            </button>
            <button type="submit" className={estiloBotao.primario}>
              Marcar como perdida
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
