import { NOME_DO_TIPO_DE_VEICULO } from "@/lib/configuracao";
import { CampoSelecao, CampoTexto, Formulario, Marcadores } from "../formulario";
import { salvarPlano } from "./acoes";

export function FormularioDoPlano({
  regionais,
  atual,
}: {
  regionais: { id: string; nome: string; regional_ufs?: { uf: string }[] }[];
  atual?: {
    id: string;
    nome: string;
    descricao: string | null;
    tipo_veiculo: string | null;
    ordem: number;
    regionais: string[];
  };
}) {
  return (
    <Formulario
      acao={salvarPlano.bind(null, atual?.id ?? null)}
      rotulo={atual ? "Salvar dados do plano" : "Criar plano"}
      cancelar={atual ? undefined : "/configuracao/planos"}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <CampoTexto nome="nome" rotulo="Nome" padrao={atual?.nome} autoComplete="off" maxLength={60} />
        <CampoSelecao
          nome="tipo_veiculo"
          rotulo="Para qual veículo"
          padrao={atual?.tipo_veiculo ?? "carro"}
          vazio="Qualquer veículo"
          opcoes={Object.entries(NOME_DO_TIPO_DE_VEICULO).map(([valor, rotulo]) => ({ valor, rotulo }))}
        />
        <CampoTexto
          nome="descricao"
          rotulo="Descrição"
          padrao={atual?.descricao}
          opcional
          maxLength={160}
          dica="Uma frase curta que aparece abaixo do nome na cotação e na proposta."
          className="sm:col-span-2"
        />
        <CampoTexto
          nome="ordem"
          rotulo="Ordem"
          tipo="number"
          inputMode="numeric"
          padrao={atual?.ordem ?? 10}
          dica="Menor aparece primeiro na comparação."
        />
      </div>
      <Marcadores
        nome="regionais"
        rotulo="Vendido nas regionais"
        dica="O plano só aparece na cotação das regionais marcadas e onde a tabela tiver mensalidade para ele."
        marcados={atual?.regionais ?? regionais.map((r) => r.id)}
        opcoes={regionais.map((r) => ({
          valor: r.id,
          rotulo: r.nome,
          nota: r.regional_ufs ? `${r.regional_ufs.length} ${r.regional_ufs.length === 1 ? "estado" : "estados"}` : undefined,
        }))}
        colunas="sm:grid-cols-2"
      />
    </Formulario>
  );
}
