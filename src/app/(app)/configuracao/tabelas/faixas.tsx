"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { estiloBotao, estiloCampo } from "@/components/ui/estilos";
import { centavosParaCampo, formatarBps, lerPercentualEmBps } from "@/lib/configuracao";
import { lerReaisEmCentavos } from "@/lib/formatos";
import { salvarFaixas, type FaixaParaSalvar } from "./acoes";

export interface FaixaGravada {
  fipe_de_centavos: number;
  fipe_ate_centavos: number;
  adesao_centavos: number | null;
  participacao_tipo: "fixa" | "percentual";
  participacao_centavos: number | null;
  participacao_bps: number | null;
  cobra_rastreador: boolean;
  mensalidades: Record<string, number>;
}

interface Linha {
  chave: number;
  de: string;
  ate: string;
  adesao: string;
  tipo: "fixa" | "percentual";
  participacao: string;
  rastreador: boolean;
  mensalidades: Record<string, string>;
}

let proximaChave = 1;

function paraLinha(f: FaixaGravada): Linha {
  return {
    chave: proximaChave++,
    de: centavosParaCampo(f.fipe_de_centavos),
    ate: centavosParaCampo(f.fipe_ate_centavos),
    adesao: centavosParaCampo(f.adesao_centavos),
    tipo: f.participacao_tipo,
    participacao:
      f.participacao_tipo === "fixa" ? centavosParaCampo(f.participacao_centavos) : formatarBps(f.participacao_bps ?? 0),
    rastreador: f.cobra_rastreador,
    mensalidades: Object.fromEntries(Object.entries(f.mensalidades).map(([p, c]) => [p, centavosParaCampo(c)])),
  };
}

/** Lê a linha da tela; devolve o erro do primeiro campo inválido. */
function lerLinha(l: Linha, planos: string[]): FaixaParaSalvar | string {
  const de = lerReaisEmCentavos(l.de);
  const ate = lerReaisEmCentavos(l.ate);
  if (de === null) return "o FIPE de não é um valor em reais.";
  if (ate === null) return "o FIPE até não é um valor em reais.";
  const adesao = l.adesao.trim() ? lerReaisEmCentavos(l.adesao) : null;
  if (l.adesao.trim() && adesao === null) return "a adesão não é um valor em reais.";
  const fixa = l.tipo === "fixa" ? lerReaisEmCentavos(l.participacao) : null;
  const bps = l.tipo === "percentual" ? lerPercentualEmBps(l.participacao) : null;
  if (l.tipo === "fixa" && fixa === null) return "a participação não é um valor em reais.";
  if (l.tipo === "percentual" && bps === null) return "a participação não é um percentual (como 7 ou 7,5).";
  const mensalidades: { plano: string; centavos: number }[] = [];
  for (const p of planos) {
    const t = (l.mensalidades[p] ?? "").trim();
    if (!t) continue;
    const c = lerReaisEmCentavos(t);
    if (c === null) return "uma mensalidade não é um valor em reais.";
    mensalidades.push({ plano: p, centavos: c });
  }
  return {
    fipe_de_centavos: de,
    fipe_ate_centavos: ate,
    adesao_centavos: adesao,
    participacao_tipo: l.tipo,
    participacao_centavos: fixa,
    participacao_bps: bps,
    cobra_rastreador: l.rastreador,
    mensalidades,
  };
}

const campo = `${estiloCampo} h-9 px-2 text-sm tabular-nums`;

/** Grade das faixas de uma categoria: valores FIPE, adesão, participação e a mensalidade de cada plano. */
export function EditorDeFaixas({
  tabela,
  categoria,
  planos,
  faixas,
}: {
  tabela: string;
  categoria: string;
  planos: { id: string; nome: string }[];
  faixas: FaixaGravada[];
}) {
  const router = useRouter();
  const [linhas, setLinhas] = useState<Linha[]>(() => faixas.map(paraLinha));
  const [alterado, setAlterado] = useState(false);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);
  const [salvando, iniciar] = useTransition();

  const mudar = (nova: Linha[]) => {
    setLinhas(nova);
    setAlterado(true);
    setAviso(null);
  };
  const alterar = (i: number, parte: Partial<Linha>) => mudar(linhas.map((l, j) => (j === i ? { ...l, ...parte } : l)));

  function novaFaixa() {
    const ultima = linhas.at(-1);
    const fim = ultima ? lerReaisEmCentavos(ultima.ate) : null;
    mudar([
      ...linhas,
      {
        chave: proximaChave++,
        de: fim !== null ? centavosParaCampo(fim + 1) : "0,00",
        ate: "",
        adesao: "",
        tipo: ultima?.tipo ?? "fixa",
        participacao: "",
        rastreador: false,
        mensalidades: {},
      },
    ]);
  }

  function salvar() {
    const lidas: FaixaParaSalvar[] = [];
    for (const [i, l] of linhas.entries()) {
      const r = lerLinha(l, planos.map((p) => p.id));
      if (typeof r === "string") {
        setAviso({ ok: false, texto: `Faixa ${i + 1}: ${r}` });
        return;
      }
      lidas.push(r);
    }
    setAviso(null);
    iniciar(async () => {
      const r = await salvarFaixas(tabela, categoria, lidas);
      if (!r.ok) setAviso({ ok: false, texto: r.erro ?? "Não consegui salvar." });
      else {
        setAlterado(false);
        setAviso({ ok: true, texto: "Faixas salvas. Já valem na próxima cotação." });
        router.refresh();
      }
    });
  }

  return (
    <div>
      {planos.length === 0 && (
        <p className="mb-4 text-sm text-dourado-700">
          Nenhum plano serve para esta categoria: sem mensalidade, a faixa não cota.
        </p>
      )}
      <div className="relative overflow-x-auto">
        <table className="w-full min-w-[56rem] border-collapse text-sm">
          <thead>
            <tr className="border-b border-areia-300 text-left text-xs text-prata-600">
              <th className="w-8 py-2 pr-2 font-medium">#</th>
              <th className="py-2 pr-2 font-medium">FIPE de</th>
              <th className="py-2 pr-2 font-medium">FIPE até</th>
              <th className="py-2 pr-2 font-medium">
                Adesão <span className="font-normal text-prata-400">(vazia = padrão)</span>
              </th>
              <th className="py-2 pr-2 font-medium" colSpan={2}>
                Participação <span className="font-normal text-prata-400">(R$ ou % da FIPE)</span>
              </th>
              <th className="py-2 pr-2 font-medium">Rastreador</th>
              {planos.map((p) => (
                <th key={p.id} className="py-2 pr-2 font-medium text-marinho-800">
                  {p.nome} <span className="font-normal text-prata-400">/mês</span>
                </th>
              ))}
              <th className="py-2 font-medium">
                <span className="sr-only">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {linhas.map((l, i) => (
              <tr key={l.chave} className="border-b border-areia-200">
                <td className="py-2 pr-2 text-prata-500 tabular-nums">{i + 1}</td>
                <td className="py-2 pr-2">
                  <input aria-label={`FIPE de, faixa ${i + 1}`} value={l.de} inputMode="decimal" onChange={(e) => alterar(i, { de: e.target.value })} className={campo} />
                </td>
                <td className="py-2 pr-2">
                  <input aria-label={`FIPE até, faixa ${i + 1}`} value={l.ate} inputMode="decimal" onChange={(e) => alterar(i, { ate: e.target.value })} className={campo} />
                </td>
                <td className="py-2 pr-2">
                  <input aria-label={`Adesão, faixa ${i + 1}`} value={l.adesao} inputMode="decimal" placeholder="padrão" onChange={(e) => alterar(i, { adesao: e.target.value })} className={campo} />
                </td>
                <td className="py-2 pr-1">
                  <select
                    aria-label={`Tipo de participação, faixa ${i + 1}`}
                    value={l.tipo}
                    onChange={(e) => alterar(i, { tipo: e.target.value as Linha["tipo"], participacao: "" })}
                    className={`${campo} w-20`}
                  >
                    <option value="fixa">R$</option>
                    <option value="percentual">%</option>
                  </select>
                </td>
                <td className="py-2 pr-2">
                  <input
                    aria-label={`Participação, faixa ${i + 1}`}
                    value={l.participacao}
                    inputMode="decimal"
                    placeholder={l.tipo === "fixa" ? "1.500,00" : "7"}
                    onChange={(e) => alterar(i, { participacao: e.target.value })}
                    className={campo}
                  />
                </td>
                <td className="py-2 pr-2 text-center">
                  <input
                    type="checkbox"
                    aria-label={`Exige rastreador, faixa ${i + 1}`}
                    checked={l.rastreador}
                    onChange={() => alterar(i, { rastreador: !l.rastreador })}
                    className="size-4 accent-marinho-950"
                  />
                </td>
                {planos.map((p) => (
                  <td key={p.id} className="py-2 pr-2">
                    <input
                      aria-label={`Mensalidade do ${p.nome}, faixa ${i + 1}`}
                      value={l.mensalidades[p.id] ?? ""}
                      inputMode="decimal"
                      placeholder="—"
                      onChange={(e) => alterar(i, { mensalidades: { ...l.mensalidades, [p.id]: e.target.value } })}
                      className={campo}
                    />
                  </td>
                ))}
                <td className="py-2 text-right">
                  <button
                    type="button"
                    onClick={() => mudar(linhas.filter((_, j) => j !== i))}
                    className="rounded px-2 py-1 text-sm text-prata-600 hover:bg-areia-100 hover:text-red-700"
                  >
                    Tirar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {linhas.length === 0 && (
        <p className="py-5 text-sm text-prata-600">
          Nenhuma faixa nesta categoria: veículos dela ficam fora da tabela.
        </p>
      )}
      <p className="mt-3 text-xs text-prata-500">
        Valores em reais. Mensalidade em branco: o plano não é oferecido naquela faixa. As faixas não podem se sobrepor.
      </p>

      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
        <button type="button" onClick={salvar} disabled={salvando} className={estiloBotao.primario}>
          {salvando ? "Salvando…" : "Salvar faixas"}
        </button>
        <button type="button" onClick={novaFaixa} className={estiloBotao.secundario}>
          Nova faixa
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
