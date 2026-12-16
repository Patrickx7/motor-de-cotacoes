import { CampoSelecao, CampoTexto, Formulario, Marcadores } from "../formulario";
import { salvarBase } from "./acoes";

export const NOME_DO_PUBLICO: Record<string, string> = { interno: "Equipe interna", externo: "Parceiros externos" };

export function FormularioDaBase({
  regionais,
  atual,
}: {
  regionais: { id: string; nome: string }[];
  atual?: { id: string; nome: string; publico: string; regionais: string[] };
}) {
  return (
    <Formulario
      acao={salvarBase.bind(null, atual?.id ?? null)}
      rotulo={atual ? "Salvar" : "Criar base"}
      cancelar="/configuracao/bases"
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <CampoTexto nome="nome" rotulo="Nome" padrao={atual?.nome} autoComplete="off" />
        <CampoSelecao
          nome="publico"
          rotulo="Público"
          padrao={atual?.publico ?? "interno"}
          opcoes={Object.entries(NOME_DO_PUBLICO).map(([valor, rotulo]) => ({ valor, rotulo }))}
        />
      </div>
      <Marcadores
        nome="regionais"
        rotulo="Regionais que a base atende"
        dica="A base só cota veículos que circulam nos estados dessas regionais."
        marcados={atual?.regionais ?? []}
        opcoes={regionais.map((r) => ({ valor: r.id, rotulo: r.nome }))}
        colunas="grid-cols-2 sm:grid-cols-3"
      />
    </Formulario>
  );
}
