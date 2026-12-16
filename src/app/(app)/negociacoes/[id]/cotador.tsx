"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { estiloBotao, estiloCampo } from "@/components/ui/estilos";
import type { PlanoCotado, ResultadoCotacao, ResultadoOk } from "@/lib/cotacao";
import type { Ajustes } from "@/lib/cotacao/servidor";
import { formatarCentavos, lerReaisEmCentavos } from "@/lib/formatos";
import { gerarCotacao, moverEtapa, simularCotacao } from "./acoes";

const CUPONS = [null, 5, 10, 15] as const;
const COLUNAS = { 1: "md:grid-cols-1", 2: "md:grid-cols-2", 3: "md:grid-cols-3" } as const;

const dataCurta = (iso: string) => iso.split("-").reverse().join("/");

function textoParticipacao(r: ResultadoOk) {
  const valor = formatarCentavos(r.participacao.valor_centavos);
  if (r.participacao.tipo === "percentual" && r.participacao.bps !== null) {
    const pct = (r.participacao.bps / 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
    return `${valor} (${pct}% do valor FIPE)`;
  }
  return valor;
}

/** Uma coluna da comparação: um plano com valores, serviços e adicionais. */
function ColunaDoPlano({
  plano,
  ocupado,
  destacarAdicionais,
  aoEscolher,
  aoMarcarAdicional,
}: {
  plano: PlanoCotado;
  ocupado: boolean;
  destacarAdicionais: boolean;
  aoEscolher: () => void;
  aoMarcarAdicional: (adicional: string) => void;
}) {
  const temAjuste = plano.adicionais_centavos > 0 || plano.cupom_pct !== null;
  return (
    <div
      className={`flex flex-col border-t-2 px-5 pt-5 pb-6 transition ${
        plano.selecionado
          ? "border-dourado-400 bg-white"
          : "border-transparent hover:border-dourado-200 hover:bg-white/70"
      }`}
    >
      <h3 className="text-lg font-semibold text-marinho-950">{plano.nome}</h3>
      {plano.descricao && <p className="mt-0.5 text-sm text-prata-600">{plano.descricao}</p>}

      <p className={`mt-5 tabular-nums transition ${ocupado ? "opacity-50" : ""}`}>
        <span className="text-3xl font-[550] tracking-[-0.03em] text-marinho-950">
          {formatarCentavos(plano.mensalidade_final_centavos)}
        </span>
        <span className="ml-1 text-sm text-prata-600">/mês</span>
      </p>
      {temAjuste && (
        <p className="mt-1 text-xs text-prata-600 tabular-nums">
          Tabela {formatarCentavos(plano.mensalidade_original_centavos)}
          {plano.adicionais_centavos > 0 && ` + adicionais ${formatarCentavos(plano.adicionais_centavos)}`}
          {plano.cupom_pct !== null && ` − cupom ${plano.cupom_pct}%`}
        </p>
      )}
      <p className="mt-3 text-sm text-marinho-800 tabular-nums">
        Adesão {formatarCentavos(plano.adesao_final_centavos)}
        {plano.adesao_final_centavos !== plano.adesao_original_centavos && (
          <span className="ml-1 text-prata-500 line-through">{formatarCentavos(plano.adesao_original_centavos)}</span>
        )}
      </p>

      <button
        type="button"
        onClick={aoEscolher}
        aria-pressed={plano.selecionado}
        className={`mt-5 ${plano.selecionado ? estiloBotao.primario : estiloBotao.secundario}`}
      >
        {plano.selecionado ? "Plano escolhido" : "Escolher este plano"}
      </button>

      <h4 className="mt-7 text-xs font-semibold tracking-[0.2em] text-marinho-700 uppercase">
        {plano.qtd_servicos} serviços
      </h4>
      <ul className="mt-2 text-sm text-marinho-900">
        {plano.servicos.map((s) => (
          <li key={s.id} className="border-b border-prata-200 py-1.5 last:border-0">
            {s.nome}
            {s.detalhe && <span className="text-prata-600"> — {s.detalhe}</span>}
          </li>
        ))}
      </ul>

      {plano.adicionais_oferecidos.length > 0 && (
        <div
          id={`adicionais-${plano.plano}`}
          className={`-mx-3 mt-4 scroll-mt-24 rounded-lg px-3 pt-2 pb-1 transition-colors duration-700 ${
            destacarAdicionais ? "bg-dourado-50 ring-1 ring-dourado-200" : "ring-0"
          }`}
        >
          <h4 className="text-xs font-semibold tracking-[0.2em] text-marinho-700 uppercase">Adicionais</h4>
          <ul className="mt-2 text-sm">
            {plano.adicionais_oferecidos.map((a) => (
              <li key={a.id}>
                <label className="flex cursor-pointer items-baseline gap-2.5 py-1.5">
                  <input
                    type="checkbox"
                    checked={a.marcado}
                    onChange={() => aoMarcarAdicional(a.id)}
                    className="size-4 translate-y-0.5 accent-marinho-950"
                  />
                  <span className="flex-1 text-marinho-900">{a.nome}</span>
                  <span className="text-prata-600 tabular-nums">+ {formatarCentavos(a.preco_centavos)}</span>
                </label>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function Cotador({
  negociacaoId,
  inicial,
  foraRegistrada,
}: {
  negociacaoId: string;
  inicial: ResultadoCotacao;
  /** A última cotação fora da tabela já gravada nesta negociação (número e quando). */
  foraRegistrada: { numero: number; em: string } | null;
}) {
  const router = useRouter();
  const [resultado, setResultado] = useState(inicial);
  const [ajustes, setAjustes] = useState<Ajustes>({ plano: null, adicionais: {}, adesoes: {}, cupom_pct: null });
  const [aviso, setAviso] = useState<string | null>(null);
  const [gerada, setGerada] = useState<number | null>(null);
  const [adesaoTexto, setAdesaoTexto] = useState("");
  const [calculando, iniciarCalculo] = useTransition();
  const [gerando, iniciarGeracao] = useTransition();
  const [destaque, setDestaque] = useState<string | null>(null);
  const [encerrando, iniciarEncerramento] = useTransition();
  const pedido = useRef(0);

  /** Pede o recálculo ao servidor; se o motor recusar (ex.: adicionais em conflito), volta atrás. */
  function recalcular(novos: Ajustes) {
    const anteriores = ajustes;
    setAjustes(novos);
    setAviso(null);
    setGerada(null);
    const meu = ++pedido.current;
    iniciarCalculo(async () => {
      const r = await simularCotacao(negociacaoId, novos);
      if (meu !== pedido.current) return;
      if (!r.ok) {
        setAviso(r.erro);
        setAjustes(anteriores);
      } else if (r.resultado.status === "erro" && resultado.status === "ok") {
        setAviso(r.resultado.mensagem);
        setAjustes(anteriores);
      } else {
        setResultado(r.resultado);
      }
    });
  }

  function gerar() {
    setAviso(null);
    iniciarGeracao(async () => {
      const r = await gerarCotacao(negociacaoId, ajustes);
      if (!r.ok) {
        setAviso(r.erro);
        return;
      }
      setGerada(r.numero);
      router.refresh();
    });
  }

  if (resultado.status === "erro") {
    return (
      <p role="alert" className="border-l-2 border-red-400 bg-red-50 px-4 py-3 text-red-900">
        Não dá para cotar: {resultado.mensagem}
      </p>
    );
  }

  if (resultado.status === "fora_da_tabela") {
    const registrada = foraRegistrada ?? (gerada ? { numero: gerada, em: null } : null);
    const motivo = `Fora da tabela: ${resultado.mensagem}`;
    const encerrarComoPerdida = () => {
      setAviso(null);
      iniciarEncerramento(async () => {
        const r = await moverEtapa(negociacaoId, "perdida", motivo);
        if (!r.ok) setAviso(r.erro);
        else router.refresh();
      });
    };
    return (
      <div className="border-l-2 border-dourado-400 bg-white px-5 py-4">
        <p className="font-semibold text-marinho-950">Fora da tabela: {resultado.mensagem}</p>
        <p className="mt-1 text-sm text-prata-600">
          {resultado.tabela_nome}
          {resultado.categoria_nome && ` · ${resultado.categoria_nome}`}
          {resultado.teto_centavos !== null && ` · a tabela vai até ${formatarCentavos(resultado.teto_centavos)}`}
          {resultado.cobre_desde !== null && ` · cobre veículos a partir de ${resultado.cobre_desde}`}
        </p>

        {registrada ? (
          <>
            <p className="mt-4 text-sm text-marinho-900">
              Registrada como <strong className="font-semibold">cotação nº {registrada.numero}</strong>
              {registrada.em && ` em ${registrada.em}`}. Ela fica no histórico abaixo, sem planos.
            </p>
            <p className="mt-1 text-sm text-prata-600">
              Sem plano para este veículo, a negociação não tem como seguir para a venda.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button type="button" onClick={encerrarComoPerdida} disabled={encerrando} className={estiloBotao.secundario}>
                {encerrando ? "Encerrando…" : "Marcar negociação como perdida"}
              </button>
              {aviso && <span className="text-sm text-red-700">{aviso}</span>}
            </div>
          </>
        ) : (
          <>
            <p className="mt-4 text-sm text-prata-600">
              Registre para deixar no histórico que o veículo foi cotado e não tem cobertura.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <button type="button" onClick={gerar} disabled={gerando} className={estiloBotao.secundario}>
                {gerando ? "Registrando…" : "Registrar cotação fora da tabela"}
              </button>
              {aviso && <span className="text-sm text-red-700">{aviso}</span>}
            </div>
          </>
        )}
      </div>
    );
  }

  const r = resultado;
  const escolhido = r.planos.find((p) => p.selecionado) ?? null;

  function escolherPlano(plano: string) {
    const adesao = ajustes.adesoes[plano];
    setAdesaoTexto(adesao !== undefined ? formatarCentavos(adesao).replace("R$ ", "") : "");
    recalcular({ ...ajustes, plano });

    // Leva a tela, com calma, até os adicionais do plano escolhido (ou aos ajustes, se não houver).
    const alvo = document.getElementById(`adicionais-${plano}`) ?? document.getElementById("ajustes");
    const semMovimento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    alvo?.scrollIntoView({ behavior: semMovimento ? "auto" : "smooth", block: "center" });
    setDestaque(plano);
    window.setTimeout(() => setDestaque((atual) => (atual === plano ? null : atual)), 1600);
  }

  function marcarAdicional(plano: string, adicional: string) {
    const atuais = ajustes.adicionais[plano] ?? [];
    const proximos = atuais.includes(adicional) ? atuais.filter((a) => a !== adicional) : [...atuais, adicional];
    recalcular({ ...ajustes, adicionais: { ...ajustes.adicionais, [plano]: proximos } });
  }

  function aplicarAdesao() {
    if (!escolhido) return;
    const outras = Object.fromEntries(Object.entries(ajustes.adesoes).filter(([p]) => p !== escolhido.plano));
    if (adesaoTexto.trim() === "") {
      recalcular({ ...ajustes, adesoes: outras });
      return;
    }
    const centavos = lerReaisEmCentavos(adesaoTexto);
    if (centavos === null) {
      setAviso("Adesão em reais, ex.: 150,00.");
      return;
    }
    recalcular({ ...ajustes, adesoes: { ...outras, [escolhido.plano]: centavos } });
  }

  return (
    <div>
      <dl className="mb-6 flex flex-wrap gap-x-8 gap-y-2 text-sm">
        <div>
          <dt className="text-prata-600">Tabela</dt>
          <dd className="text-marinho-950">{r.tabela_nome}</dd>
        </div>
        <div>
          <dt className="text-prata-600">Categoria</dt>
          <dd className="text-marinho-950">{r.categoria_nome}</dd>
        </div>
        <div>
          <dt className="text-prata-600">Faixa FIPE</dt>
          <dd className="text-marinho-950 tabular-nums">
            {formatarCentavos(r.faixa[0])} a {formatarCentavos(r.faixa[1])}
          </dd>
        </div>
        <div>
          <dt className="text-prata-600">Participação</dt>
          <dd className="text-marinho-950 tabular-nums">{textoParticipacao(r)}</dd>
        </div>
        {r.cobra_rastreador && (
          <div>
            <dt className="text-prata-600">Rastreador</dt>
            <dd className="text-marinho-950">Obrigatório</dd>
          </div>
        )}
      </dl>

      <div
        className={`grid divide-y divide-prata-200 border-y border-prata-200 md:divide-x md:divide-y-0 ${
          COLUNAS[Math.min(r.planos.length, 3) as 1 | 2 | 3]
        }`}
      >
        {r.planos.map((p) => (
          <ColunaDoPlano
            key={p.plano}
            plano={p}
            ocupado={calculando}
            destacarAdicionais={destaque === p.plano}
            aoEscolher={() => escolherPlano(p.plano)}
            aoMarcarAdicional={(a) => marcarAdicional(p.plano, a)}
          />
        ))}
      </div>

      <div id="ajustes" className="mt-8 grid scroll-mt-24 gap-6 sm:grid-cols-2">
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-marinho-800">Cupom de desconto</legend>
          <div className="inline-flex rounded-lg border border-prata-300 bg-white p-1">
            {CUPONS.map((c) => (
              <label
                key={c ?? 0}
                className={`cursor-pointer rounded-md px-4 py-2 text-sm font-medium transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-dourado-400 ${
                  ajustes.cupom_pct === c ? "bg-marinho-950 text-white" : "text-marinho-700 hover:text-marinho-950"
                }`}
              >
                <input
                  type="radio"
                  name="cupom"
                  checked={ajustes.cupom_pct === c}
                  onChange={() => recalcular({ ...ajustes, cupom_pct: c })}
                  className="sr-only"
                />
                {c === null ? "Sem cupom" : `${c}%`}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="adesao" className="text-sm font-medium text-marinho-800">
            Adesão combinada {escolhido ? `no ${escolhido.nome}` : ""}
          </label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-prata-500">R$</span>
              <input
                id="adesao"
                inputMode="decimal"
                disabled={!escolhido}
                placeholder={escolhido ? formatarCentavos(escolhido.adesao_original_centavos).replace("R$ ", "") : ""}
                value={adesaoTexto}
                onChange={(e) => setAdesaoTexto(e.target.value.replace(/[^\d.,]/g, ""))}
                onKeyDown={(e) => e.key === "Enter" && aplicarAdesao()}
                className={`${estiloCampo} pl-10 tabular-nums`}
              />
            </div>
            <button type="button" onClick={aplicarAdesao} disabled={!escolhido} className={estiloBotao.secundario}>
              Aplicar
            </button>
          </div>
          <p className="text-sm text-prata-500">
            {escolhido
              ? `Tabela: ${formatarCentavos(escolhido.adesao_original_centavos)}. Deixe vazio para usar a da tabela.`
              : "Escolha um plano para combinar outra adesão."}
          </p>
        </div>
      </div>

      <div className="sticky bottom-14 z-10 mt-10 flex flex-col gap-3 border-t border-prata-200 bg-creme-50/95 py-5 backdrop-blur sm:flex-row sm:items-center lg:bottom-0">
        <div className="text-sm sm:mr-auto" aria-live="polite">
          {aviso ? (
            <span className="text-red-700">{aviso}</span>
          ) : gerada ? (
            <span className="text-marinho-900">Cotação nº {gerada} gerada. Ela aparece logo abaixo, com o link da proposta.</span>
          ) : escolhido ? (
            <span className="text-marinho-900 tabular-nums">
              <strong className="font-semibold">{escolhido.nome}</strong> ·{" "}
              {formatarCentavos(escolhido.mensalidade_final_centavos)}/mês · adesão{" "}
              {formatarCentavos(escolhido.adesao_final_centavos)} · válida até {dataCurta(r.valida_ate)}
            </span>
          ) : (
            <span className="text-prata-600">Escolha um plano para gerar a cotação.</span>
          )}
        </div>
        <button
          type="button"
          onClick={gerar}
          disabled={!escolhido || gerando || calculando}
          className={`${estiloBotao.primario} disabled:cursor-not-allowed`}
        >
          {gerando ? "Gerando…" : "Gerar cotação"}
        </button>
      </div>
    </div>
  );
}
