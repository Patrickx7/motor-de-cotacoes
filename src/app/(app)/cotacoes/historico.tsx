"use client";

import { ArrowSquareOut, CaretDown, MagnifyingGlass, SlidersHorizontal } from "@phosphor-icons/react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { CopiarLink } from "@/components/ui/copiar-link";
import { estiloCampo } from "@/components/ui/estilos";
import { IconeWhatsapp } from "@/components/ui/icone-whatsapp";

export interface ItemDoHistorico {
  id: string;
  numero: number;
  quando: string;
  cliente: string;
  negociacaoId: string | null;
  negociacaoNumero: number | null;
  veiculo: string;
  plano: string | null;
  mensalidade: string | null;
  cupom: number | null;
  situacao: "valida" | "vencida" | "fora";
  validaAte: string | null;
  motivo: string | null;
  vendedorId: string;
  vendedor: string;
  /** Caminho da proposta pública (só cotação com plano). */
  proposta: string | null;
  /** Link do WhatsApp do cliente com a proposta na mensagem. */
  whatsapp: string | null;
}

type Filtro = "todas" | ItemDoHistorico["situacao"];

const FILTROS: { id: Filtro; nome: string }[] = [
  { id: "todas", nome: "Todas" },
  { id: "valida", nome: "Válidas" },
  { id: "vencida", nome: "Vencidas" },
  { id: "fora", nome: "Fora da tabela" },
];

const normalizar = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

function Situacao({ item }: { item: ItemDoHistorico }) {
  if (item.situacao === "fora") {
    return (
      <span title={item.motivo ?? undefined} className="rounded whitespace-nowrap bg-prata-100 px-1.5 py-0.5 text-xs font-medium text-prata-700">
        Fora da tabela
      </span>
    );
  }
  if (item.situacao === "vencida") {
    return (
      <span className="rounded whitespace-nowrap bg-[#b4574e]/10 px-1.5 py-0.5 text-xs font-medium text-[#8f3f37]">
        Vencida em {item.validaAte}
      </span>
    );
  }
  return <span className="text-sm text-prata-600 tabular-nums">Válida até {item.validaAte}</span>;
}

function Acoes({ item }: { item: ItemDoHistorico }) {
  if (!item.proposta) return null;
  return (
    <span className="flex items-center justify-end gap-4 whitespace-nowrap">
      {item.whatsapp && item.situacao === "valida" && (
        <a
          href={item.whatsapp}
          target="_blank"
          rel="noopener"
          title={`Enviar a proposta para ${item.cliente} pelo WhatsApp`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-marinho-600 hover:text-marinho-950"
        >
          <IconeWhatsapp className="size-4 text-[#1f8f4e]" />
          Enviar
        </a>
      )}
      {item.situacao === "valida" && (
        <CopiarLink
          caminho={item.proposta}
          className="text-sm font-medium text-marinho-600 hover:text-marinho-950"
        />
      )}
      <a
        href={item.proposta}
        target="_blank"
        rel="noopener"
        className="inline-flex items-center gap-1 text-sm font-medium text-marinho-600 hover:text-marinho-950"
      >
        Proposta
        <ArrowSquareOut aria-hidden className="size-4" />
      </a>
    </span>
  );
}

/** Histórico de cotações: busca, filtro por situação e, para o admin, por vendedor. */
export function HistoricoDeCotacoes({ itens, mostrarVendedor }: { itens: ItemDoHistorico[]; mostrarVendedor: boolean }) {
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [vendedor, setVendedor] = useState("todos");

  const vendedores = useMemo(
    () => [...new Map(itens.map((i) => [i.vendedorId, i.vendedor])).entries()].sort((a, b) => a[1].localeCompare(b[1])),
    [itens],
  );
  const contagem = (f: Filtro) => itens.filter((i) => f === "todas" || i.situacao === f).length;

  const termo = normalizar(busca.trim());
  const visiveis = itens.filter(
    (i) =>
      (filtro === "todas" || i.situacao === filtro) &&
      (vendedor === "todos" || i.vendedorId === vendedor) &&
      (!termo ||
        normalizar(`${i.cliente} ${i.veiculo} ${i.plano ?? ""} ${i.numero} ${i.negociacaoNumero ?? ""}`).includes(termo)),
  );

  if (itens.length === 0) {
    return (
      <p className="border-t border-areia-200 py-6 text-sm text-prata-600">
        Nenhuma cotação ainda. Elas aparecem aqui quando você gera a cotação de uma negociação.
      </p>
    );
  }

  return (
    <div>
      <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center">
        <label className="relative lg:w-80">
          <span className="sr-only">Buscar</span>
          <MagnifyingGlass
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-prata-500"
          />
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar cliente, veículo ou número…"
            className={`${estiloCampo} pl-10`}
          />
        </label>
        <div role="group" aria-label="Situação" className="flex flex-wrap gap-2">
          {FILTROS.map((f) => {
            const ativo = f.id === filtro;
            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={ativo}
                onClick={() => setFiltro(f.id)}
                className={`rounded-lg border px-3 py-1.5 text-sm transition ${
                  ativo
                    ? "border-marinho-950 bg-marinho-950 font-medium text-white"
                    : "border-areia-300 bg-white text-marinho-800 hover:border-marinho-400"
                }`}
              >
                {f.nome} <span className={ativo ? "text-marinho-300" : "text-prata-500"}>· {contagem(f.id)}</span>
              </button>
            );
          })}
        </div>
        {mostrarVendedor && (
          <label className="relative lg:ml-auto lg:w-60">
            <span className="sr-only">Vendedor</span>
            <SlidersHorizontal
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-prata-500"
            />
            <select
              value={vendedor}
              onChange={(e) => setVendedor(e.target.value)}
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

      {visiveis.length === 0 ? (
        <p className="border-t border-areia-200 py-6 text-sm text-prata-600">Nenhuma cotação com esses filtros.</p>
      ) : (
        <>
          {/* Computador: tabela. */}
          <table className="hidden w-full text-left text-sm lg:table">
            <thead className="border-b border-areia-300 text-xs text-prata-600">
              <tr>
                <th className="w-14 py-2 pr-4 font-medium">Nº</th>
                <th className="py-2 pr-4 font-medium">Cliente e veículo</th>
                <th className="py-2 pr-4 font-medium">Plano</th>
                <th className="py-2 pr-4 font-medium">Situação</th>
                <th className="py-2 font-medium">
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visiveis.map((i) => (
                <tr key={i.id} className="border-b border-areia-200 align-top transition hover:bg-white">
                  <td className="py-3.5 pr-4 text-prata-600 tabular-nums">{i.numero}</td>
                  <td className="py-3.5 pr-4">
                    {i.negociacaoId ? (
                      <Link
                        href={`/negociacoes/${i.negociacaoId}`}
                        className="font-semibold text-marinho-950 underline-offset-4 hover:underline"
                      >
                        {i.cliente}
                      </Link>
                    ) : (
                      <span className="font-semibold text-marinho-950">{i.cliente}</span>
                    )}
                    <span className="block text-prata-600">{i.veiculo}</span>
                  </td>
                  <td className="py-3.5 pr-4 whitespace-nowrap">
                    {i.plano ? (
                      <>
                        <span className="text-marinho-900">{i.plano}</span>
                        <span className="block font-medium text-marinho-950 tabular-nums">
                          {i.mensalidade}
                          <span className="font-normal text-prata-500">/mês</span>
                          {i.cupom && <span className="font-normal text-prata-500"> · cupom {i.cupom}%</span>}
                        </span>
                      </>
                    ) : (
                      <span className="text-prata-500">—</span>
                    )}
                  </td>
                  <td className="py-3.5 pr-4 whitespace-nowrap">
                    <Situacao item={i} />
                    <span className="mt-1 block text-xs text-prata-500">
                      Gerada {i.quando.charAt(0).toLowerCase() + i.quando.slice(1)}
                      {mostrarVendedor && ` · ${i.vendedor.split(" ")[0]}`}
                    </span>
                  </td>
                  <td className="py-3.5">
                    <Acoes item={i} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Celular: uma linha por cotação. */}
          <ul className="border-t border-areia-200 lg:hidden">
            {visiveis.map((i) => (
              <li key={i.id} className="border-b border-areia-200 py-4">
                <div className="flex items-baseline justify-between gap-3">
                  {i.negociacaoId ? (
                    <Link href={`/negociacoes/${i.negociacaoId}`} className="min-w-0 truncate font-semibold text-marinho-950">
                      {i.cliente}
                    </Link>
                  ) : (
                    <span className="min-w-0 truncate font-semibold text-marinho-950">{i.cliente}</span>
                  )}
                  <span className="shrink-0 text-xs text-prata-500 tabular-nums">nº {i.numero}</span>
                </div>
                <p className="mt-0.5 truncate text-sm text-prata-600">{i.veiculo}</p>
                <p className="mt-2 text-sm text-marinho-900">
                  {i.plano ? (
                    <>
                      {i.plano} · <span className="font-medium tabular-nums">{i.mensalidade}/mês</span>
                    </>
                  ) : (
                    <span className="text-prata-600">{i.motivo ?? "Sem plano"}</span>
                  )}
                </p>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                  <span className="flex items-center gap-2 text-xs text-prata-500">
                    <Situacao item={i} />
                    {mostrarVendedor && <span>{i.vendedor.split(" ")[0]}</span>}
                  </span>
                  <Acoes item={i} />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
