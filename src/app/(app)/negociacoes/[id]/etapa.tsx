"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { estiloBotao, estiloCampo } from "@/components/ui/estilos";
import { ETAPAS, type Etapa } from "@/lib/funil";
import { moverEtapa } from "./acoes";

const ABERTAS = ETAPAS.filter((e) => e.id !== "perdida");

/** A etapa da negociação no funil: um trilho de texto; clicar numa etapa move para ela. */
export function EtapaDoFunil({
  negociacaoId,
  etapa,
  motivoPerda,
}: {
  negociacaoId: string;
  etapa: Etapa;
  motivoPerda: string | null;
}) {
  const router = useRouter();
  const [pedindoMotivo, setPedindoMotivo] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [aviso, setAviso] = useState<string | null>(null);
  const [movendo, iniciar] = useTransition();
  const posicao = ABERTAS.findIndex((e) => e.id === etapa);

  function mover(destino: Etapa, motivoDaPerda: string | null = null) {
    setAviso(null);
    iniciar(async () => {
      const r = await moverEtapa(negociacaoId, destino, motivoDaPerda);
      if (!r.ok) {
        setAviso(r.erro);
        return;
      }
      setPedindoMotivo(false);
      setMotivo("");
      router.refresh();
    });
  }

  function escolher(destino: Etapa) {
    if (destino === etapa || movendo) return;
    if (destino === "perdida") {
      setAviso(null);
      setPedindoMotivo(true);
      return;
    }
    setPedindoMotivo(false);
    mover(destino);
  }

  return (
    <section aria-labelledby="titulo-etapa" className="mb-10">
      <h2 id="titulo-etapa" className="sr-only">
        Etapa no funil
      </h2>
      <div>
        <ol className={`grid grid-cols-3 gap-x-1 gap-y-3 sm:flex sm:gap-1 ${movendo ? "opacity-60" : ""}`}>
          {ETAPAS.map((e) => {
            const atual = e.id === etapa;
            const passou = e.id !== "perdida" && etapa !== "perdida" && ABERTAS.findIndex((a) => a.id === e.id) < posicao;
            const perdida = e.id === "perdida";
            return (
              <li key={e.id} className={`sm:flex-1 ${perdida ? "sm:ml-6" : ""}`}>
                <button
                  type="button"
                  onClick={() => escolher(e.id)}
                  aria-current={atual ? "step" : undefined}
                  disabled={movendo}
                  className={`w-full border-t-2 px-1 pt-2.5 pb-1 text-left text-sm transition disabled:cursor-wait ${
                    atual
                      ? perdida
                        ? "border-red-400 font-semibold text-red-800"
                        : "border-dourado-400 font-semibold text-marinho-950"
                      : passou
                        ? "border-marinho-950 text-marinho-800 hover:text-marinho-950"
                        : "border-prata-300 text-prata-600 hover:border-marinho-400 hover:text-marinho-900"
                  }`}
                >
                  {e.nome}
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      {etapa === "perdida" && motivoPerda && !pedindoMotivo && (
        <p className="mt-3 text-sm text-marinho-800">
          <span className="text-prata-600">Motivo da perda:</span> {motivoPerda}
        </p>
      )}

      {pedindoMotivo && (
        <form
          className="mt-4 flex max-w-2xl flex-col gap-2"
          onSubmit={(ev) => {
            ev.preventDefault();
            mover("perdida", motivo);
          }}
        >
          <label htmlFor="motivo-perda" className="text-sm font-medium text-marinho-800">
            Por que a negociação foi perdida?
          </label>
          <input
            id="motivo-perda"
            autoFocus
            maxLength={300}
            value={motivo}
            onChange={(ev) => setMotivo(ev.target.value)}
            placeholder="Ex.: achou mais barato em outra associação"
            className={estiloCampo}
          />
          <div className="mt-1 flex flex-wrap gap-3">
            <button type="submit" disabled={movendo} className={estiloBotao.primario}>
              {movendo ? "Salvando…" : "Marcar como perdida"}
            </button>
            <button type="button" onClick={() => setPedindoMotivo(false)} className={estiloBotao.secundario}>
              Cancelar
            </button>
          </div>
        </form>
      )}

      {aviso && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {aviso}
        </p>
      )}
    </section>
  );
}
