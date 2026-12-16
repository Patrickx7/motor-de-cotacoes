"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { estiloBotao, estiloCampo } from "@/components/ui/estilos";
import { centavosParaCampo } from "@/lib/configuracao";
import { lerReaisEmCentavos } from "@/lib/formatos";
import { salvarComposicao, type Composicao } from "./acoes";

interface ServicoNaTela {
  servico: string;
  detalhe: string;
}

interface AdicionalNaTela {
  adicional: string;
  incluido: boolean;
  preco: string;
}

const botaoPequeno =
  "rounded px-2 py-1 text-sm text-prata-600 transition hover:bg-areia-100 hover:text-marinho-950 disabled:opacity-30 disabled:hover:bg-transparent";

/**
 * Composição de um plano numa regional (R18 e R19): os serviços, na ordem em
 * que aparecem, e os adicionais oferecidos, com o preço daquela regional.
 */
export function EditorDaComposicao({
  plano,
  regional,
  servicos,
  adicionais,
  composicao,
  outras,
}: {
  plano: string;
  regional: string;
  servicos: { id: string; nome: string }[];
  adicionais: { id: string; nome: string; preco_centavos: number }[];
  composicao: Composicao;
  /** Composições das outras regionais, para copiar. */
  outras: { regional: string; nome: string; composicao: Composicao }[];
}) {
  const router = useRouter();
  const nomeDoServico = new Map(servicos.map((s) => [s.id, s.nome]));

  const montarAdicionais = (c: Composicao): AdicionalNaTela[] => {
    const incluidos = c.adicionais.map((a) => ({
      adicional: a.adicional,
      incluido: true,
      preco: centavosParaCampo(a.preco_centavos),
    }));
    const resto = adicionais
      .filter((a) => !c.adicionais.some((x) => x.adicional === a.id))
      .map((a) => ({ adicional: a.id, incluido: false, preco: centavosParaCampo(a.preco_centavos) }));
    return [...incluidos, ...resto];
  };

  const [lista, setLista] = useState<ServicoNaTela[]>(() =>
    composicao.servicos.map((s) => ({ servico: s.servico, detalhe: s.detalhe ?? "" })),
  );
  const [extras, setExtras] = useState<AdicionalNaTela[]>(() => montarAdicionais(composicao));
  const [alterado, setAlterado] = useState(false);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);
  const [salvando, iniciar] = useTransition();

  const mudar = <T,>(setter: (v: T) => void) => (v: T) => {
    setter(v);
    setAlterado(true);
    setAviso(null);
  };
  const mudarLista = mudar(setLista);
  const mudarExtras = mudar(setExtras);

  const mover = (i: number, passo: -1 | 1) => {
    const nova = [...lista];
    [nova[i], nova[i + passo]] = [nova[i + passo], nova[i]];
    mudarLista(nova);
  };

  const fora = servicos.filter((s) => !lista.some((l) => l.servico === s.id));

  function copiarDe(id: string) {
    const origem = outras.find((o) => o.regional === id);
    if (!origem) return;
    mudarLista(origem.composicao.servicos.map((s) => ({ servico: s.servico, detalhe: s.detalhe ?? "" })));
    mudarExtras(montarAdicionais(origem.composicao));
    setAviso({ ok: true, texto: `Copiado de ${origem.nome}. Confira e salve.` });
  }

  function salvar() {
    const marcados = extras.filter((e) => e.incluido);
    const semPreco = marcados.find((e) => lerReaisEmCentavos(e.preco) === null);
    if (semPreco) {
      setAviso({ ok: false, texto: "Confira o preço dos adicionais marcados (em reais, como 49,90)." });
      return;
    }
    setAviso(null);
    iniciar(async () => {
      const r = await salvarComposicao(plano, regional, {
        servicos: lista.map((l) => ({ servico: l.servico, detalhe: l.detalhe.trim() || null })),
        adicionais: marcados.map((e) => ({ adicional: e.adicional, preco_centavos: lerReaisEmCentavos(e.preco)! })),
      });
      if (!r.ok) setAviso({ ok: false, texto: r.erro ?? "Não consegui salvar." });
      else {
        setAlterado(false);
        setAviso({ ok: true, texto: "Composição salva. Já vale na próxima cotação." });
        router.refresh();
      }
    });
  }

  return (
    <div>
      {outras.length > 0 && (
        <div className="mb-6 flex flex-wrap items-center gap-3 text-sm">
          <label htmlFor="copiar-de" className="text-prata-600">
            Começar a partir de outra regional:
          </label>
          <select
            id="copiar-de"
            value=""
            onChange={(e) => copiarDe(e.target.value)}
            className={`${estiloCampo} h-9 max-w-72 py-0 text-sm`}
          >
            <option value="">Escolha…</option>
            {outras.map((o) => (
              <option key={o.regional} value={o.regional}>
                {o.nome} ({o.composicao.servicos.length} serviços)
              </option>
            ))}
          </select>
        </div>
      )}

      <h3 className="text-sm font-semibold text-marinho-800">
        Serviços incluídos <span className="font-normal text-prata-500">· {lista.length}, na ordem da proposta</span>
      </h3>
      {lista.length === 0 ? (
        <p className="mt-3 border-t border-areia-200 py-5 text-sm text-prata-600">
          Nenhum serviço nesta regional. Inclua abaixo.
        </p>
      ) : (
        <ol className="mt-3 border-t border-areia-200">
          {lista.map((l, i) => (
            <li
              key={l.servico}
              className="grid gap-2 border-b border-areia-200 py-3 sm:grid-cols-[2rem_1fr_14rem_auto] sm:items-center sm:gap-3"
            >
              <span className="hidden text-sm text-prata-500 tabular-nums sm:block">{i + 1}</span>
              <span className="text-sm text-marinho-950">{nomeDoServico.get(l.servico) ?? l.servico}</span>
              <input
                aria-label={`Detalhe de ${nomeDoServico.get(l.servico)}`}
                value={l.detalhe}
                placeholder="Detalhe (opcional)"
                maxLength={200}
                onChange={(e) => mudarLista(lista.map((x, j) => (j === i ? { ...x, detalhe: e.target.value } : x)))}
                className={`${estiloCampo} h-9 text-sm`}
              />
              <span className="flex justify-end gap-1">
                <button
                  type="button"
                  onClick={() => mover(i, -1)}
                  disabled={i === 0}
                  aria-label="Subir"
                  className={botaoPequeno}
                >
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => mover(i, 1)}
                  disabled={i === lista.length - 1}
                  aria-label="Descer"
                  className={botaoPequeno}
                >
                  ↓
                </button>
                <button
                  type="button"
                  onClick={() => mudarLista(lista.filter((_, j) => j !== i))}
                  className={`${botaoPequeno} hover:text-red-700`}
                >
                  Tirar
                </button>
              </span>
            </li>
          ))}
        </ol>
      )}
      {fora.length > 0 && (
        <div className="mt-4">
          <label htmlFor="incluir-servico" className="sr-only">
            Incluir serviço
          </label>
          <select
            id="incluir-servico"
            value=""
            onChange={(e) => e.target.value && mudarLista([...lista, { servico: e.target.value, detalhe: "" }])}
            className={`${estiloCampo} sm:max-w-md`}
          >
            <option value="">+ Incluir serviço…</option>
            {fora.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nome}
              </option>
            ))}
          </select>
        </div>
      )}

      <h3 className="mt-10 text-sm font-semibold text-marinho-800">
        Adicionais oferecidos{" "}
        <span className="font-normal text-prata-500">· o preço por mês vale para esta regional</span>
      </h3>
      <ul className="mt-3 border-t border-areia-200">
        {extras.map((e, i) => {
          const a = adicionais.find((x) => x.id === e.adicional);
          return (
            <li key={e.adicional} className="flex flex-wrap items-center gap-3 border-b border-areia-200 py-2.5">
              <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-sm">
                <input
                  type="checkbox"
                  checked={e.incluido}
                  onChange={() => mudarExtras(extras.map((x, j) => (j === i ? { ...x, incluido: !x.incluido } : x)))}
                  className="size-4 accent-marinho-950"
                />
                <span className={e.incluido ? "text-marinho-950" : "text-prata-500"}>{a?.nome ?? e.adicional}</span>
              </label>
              <div className="relative w-36">
                <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-prata-500">
                  R$
                </span>
                <input
                  aria-label={`Preço de ${a?.nome}`}
                  value={e.preco}
                  inputMode="decimal"
                  disabled={!e.incluido}
                  onChange={(ev) => mudarExtras(extras.map((x, j) => (j === i ? { ...x, preco: ev.target.value } : x)))}
                  className={`${estiloCampo} h-9 pl-9 text-sm tabular-nums`}
                />
              </div>
            </li>
          );
        })}
      </ul>

      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
        <button type="button" onClick={salvar} disabled={salvando} className={estiloBotao.primario}>
          {salvando ? "Salvando…" : "Salvar composição"}
        </button>
        {alterado && !aviso && <span className="text-sm text-dourado-700">Há mudanças não salvas.</span>}
        {aviso && (
          <span role={aviso.ok ? "status" : "alert"} className={`text-sm ${aviso.ok ? "text-marinho-800" : "text-red-700"}`}>
            {aviso.texto}
          </span>
        )}
      </div>
    </div>
  );
}
