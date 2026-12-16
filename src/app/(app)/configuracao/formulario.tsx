"use client";

import Link from "next/link";
import { createContext, useActionState, useContext, useState, useTransition, type ReactNode } from "react";
import { Campo } from "@/components/ui/campo";
import { estiloBotao, estiloCampo, estiloRotulo } from "@/components/ui/estilos";
import { ESTADO_INICIAL, type EstadoDoFormulario, type ResultadoDaAcao } from "./estado";

// Formulários da Configuração: a página (no servidor) monta os campos com os
// valores atuais e passa a ação; aqui só cuidamos do envio e dos erros.

const ErrosDoFormulario = createContext<Record<string, string>>({});

export function Formulario({
  acao,
  children,
  rotulo = "Salvar",
  cancelar,
}: {
  acao: (anterior: EstadoDoFormulario, dados: FormData) => Promise<EstadoDoFormulario>;
  children: ReactNode;
  rotulo?: string;
  /** Endereço do "Cancelar". */
  cancelar?: string;
}) {
  const [estado, enviar, enviando] = useActionState(acao, ESTADO_INICIAL);
  const [, iniciar] = useTransition();
  return (
    <form
      noValidate
      // Envio manual: com action={} o React limpa os campos depois de enviar,
      // e quem errou um campo perderia o resto do que digitou.
      onSubmit={(e) => {
        e.preventDefault();
        const dados = new FormData(e.currentTarget);
        iniciar(() => enviar(dados));
      }}
      className="space-y-7"
    >
      <ErrosDoFormulario value={estado.erros}>{children}</ErrosDoFormulario>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-areia-200 pt-6">
        <button type="submit" disabled={enviando} className={estiloBotao.primario}>
          {enviando ? "Salvando…" : rotulo}
        </button>
        {cancelar && (
          <Link href={cancelar} className={estiloBotao.discreto}>
            Cancelar
          </Link>
        )}
        {estado.mensagem && (
          <p role={estado.ok ? "status" : "alert"} className={`text-sm ${estado.ok ? "text-marinho-800" : "text-red-700"}`}>
            {estado.mensagem}
          </p>
        )}
      </div>
    </form>
  );
}

function useErro(nome: string) {
  return useContext(ErrosDoFormulario)[nome];
}

export function CampoTexto({
  nome,
  rotulo,
  padrao,
  dica,
  opcional,
  tipo = "text",
  className,
  prefixo,
  ...resto
}: {
  nome: string;
  rotulo: string;
  padrao?: string | number | null;
  dica?: ReactNode;
  opcional?: boolean;
  tipo?: "text" | "email" | "password" | "date" | "tel" | "number";
  className?: string;
  /** Texto fixo antes do valor, como "R$". */
  prefixo?: string;
  inputMode?: "text" | "decimal" | "numeric" | "tel" | "email";
  autoComplete?: string;
  placeholder?: string;
  maxLength?: number;
}) {
  const erro = useErro(nome);
  const id = `campo-${nome}`;
  const entrada = (
    <input
      id={id}
      name={nome}
      type={tipo}
      defaultValue={padrao ?? ""}
      aria-invalid={erro ? true : undefined}
      aria-describedby={erro ? `${id}-erro` : dica ? `${id}-dica` : undefined}
      className={`${estiloCampo} ${prefixo ? "pl-10 tabular-nums" : ""}`}
      {...resto}
    />
  );
  return (
    <Campo id={id} rotulo={rotulo} erro={erro} dica={dica} opcional={opcional} className={className}>
      {prefixo ? (
        <div className="relative">
          <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-prata-500">
            {prefixo}
          </span>
          {entrada}
        </div>
      ) : (
        entrada
      )}
    </Campo>
  );
}

export function CampoSelecao({
  nome,
  rotulo,
  opcoes,
  padrao,
  dica,
  opcional,
  vazio,
  className,
}: {
  nome: string;
  rotulo: string;
  opcoes: { valor: string; rotulo: string }[];
  padrao?: string | null;
  dica?: ReactNode;
  opcional?: boolean;
  /** Primeira opção sem valor ("Nenhuma", "Escolha…"). */
  vazio?: string;
  className?: string;
}) {
  const erro = useErro(nome);
  const id = `campo-${nome}`;
  return (
    <Campo id={id} rotulo={rotulo} erro={erro} dica={dica} opcional={opcional} className={className}>
      <select
        id={id}
        name={nome}
        defaultValue={padrao ?? ""}
        aria-invalid={erro ? true : undefined}
        className={estiloCampo}
      >
        {vazio !== undefined && <option value="">{vazio}</option>}
        {opcoes.map((o) => (
          <option key={o.valor} value={o.valor}>
            {o.rotulo}
          </option>
        ))}
      </select>
    </Campo>
  );
}

/** Grupo de caixas de marcar com o mesmo name (lido com getAll). */
/** Grupo de caixas de marcar em blocos, com a contagem do que está marcado. */
export function Marcadores({
  nome,
  rotulo,
  opcoes,
  marcados,
  dica,
  colunas = "sm:grid-cols-2",
}: {
  nome: string;
  rotulo: string;
  opcoes: { valor: string; rotulo: string; nota?: string }[];
  marcados: string[];
  dica?: ReactNode;
  colunas?: string;
}) {
  const erro = useErro(nome);
  const [quantos, setQuantos] = useState(marcados.length);
  return (
    <fieldset
      onChange={(e) =>
        setQuantos(e.currentTarget.querySelectorAll(`input[name="${nome}"]:checked`).length)
      }
    >
      <legend className="flex w-full flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className={estiloRotulo}>{rotulo}</span>
        <span aria-live="polite" className="text-xs font-normal text-prata-500 tabular-nums">
          {quantos} de {opcoes.length} {quantos === 1 ? "marcado" : "marcados"}
        </span>
      </legend>
      {dica && <p className="mt-1 text-sm text-prata-500">{dica}</p>}
      <div className={`mt-3 grid gap-2 ${colunas}`}>
        {opcoes.map((o) => (
          <label
            key={o.valor}
            className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-areia-300 bg-white px-3 py-2.5 text-sm transition hover:border-marinho-300 has-checked:border-marinho-400 has-checked:bg-marinho-50 has-focus-visible:ring-2 has-focus-visible:ring-dourado-300"
          >
            <input
              type="checkbox"
              name={nome}
              value={o.valor}
              defaultChecked={marcados.includes(o.valor)}
              className="size-4 shrink-0 accent-marinho-950 focus-visible:outline-none"
            />
            <span className="font-medium text-marinho-900">{o.rotulo}</span>
            {o.nota && <span className="ml-auto truncate pl-2 text-right text-xs text-prata-500">{o.nota}</span>}
          </label>
        ))}
      </div>
      {erro && <p className="mt-2 text-sm text-red-700">{erro}</p>}
    </fieldset>
  );
}

export function Caixa({ nome, rotulo, marcado, dica }: { nome: string; rotulo: string; marcado: boolean; dica?: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 text-sm">
      <input
        type="checkbox"
        name={nome}
        value="sim"
        defaultChecked={marcado}
        className="mt-0.5 size-4 accent-marinho-950"
      />
      <span>
        <span className="font-medium text-marinho-900">{rotulo}</span>
        {dica && <span className="mt-0.5 block text-prata-500">{dica}</span>}
      </span>
    </label>
  );
}

/**
 * Excluir com confirmação na própria linha. Se houver um motivo que impede
 * (registro em uso), mostra o motivo em vez do botão.
 */
export function Excluir({
  acao,
  oQue,
  impedimento,
}: {
  acao: () => Promise<ResultadoDaAcao>;
  /** "esta regional", "este plano"… */
  oQue: string;
  impedimento?: string | null;
}) {
  const [confirmando, setConfirmando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [excluindo, iniciar] = useTransition();

  return (
    <section className="mt-14 border-t border-areia-200 pt-6">
      <h2 className="text-sm font-semibold text-marinho-950">Excluir</h2>
      {impedimento ? (
        <p className="mt-1 text-sm text-prata-600">{impedimento}</p>
      ) : !confirmando ? (
        <button
          type="button"
          onClick={() => setConfirmando(true)}
          className="mt-2 text-sm font-medium text-red-700 underline-offset-4 hover:underline"
        >
          Excluir {oQue}
        </button>
      ) : (
        <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          <span className="text-marinho-900">Excluir {oQue} de vez? Não dá para desfazer.</span>
          <button
            type="button"
            disabled={excluindo}
            onClick={() =>
              iniciar(async () => {
                setErro(null);
                const r = await acao();
                if (!r.ok) setErro(r.erro ?? "Não consegui excluir.");
              })
            }
            className="font-semibold text-red-700 underline-offset-4 hover:underline disabled:opacity-60"
          >
            {excluindo ? "Excluindo…" : "Sim, excluir"}
          </button>
          <button type="button" onClick={() => setConfirmando(false)} className={estiloBotao.discreto}>
            Cancelar
          </button>
        </div>
      )}
      {erro && <p className="mt-2 text-sm text-red-700">{erro}</p>}
    </section>
  );
}
