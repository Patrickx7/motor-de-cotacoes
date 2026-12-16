import { NOME_DO_TIPO_DE_SERVICO } from "@/lib/configuracao";
import { CampoSelecao, CampoTexto, Formulario } from "../formulario";
import { salvarServico } from "./acoes";

export function FormularioDoServico({ atual }: { atual?: { id: string; nome: string; tipo: string | null } }) {
  return (
    <Formulario
      acao={salvarServico.bind(null, atual?.id ?? null)}
      rotulo={atual ? "Salvar" : "Criar serviço"}
      cancelar="/configuracao/servicos"
    >
      <CampoTexto
        nome="nome"
        rotulo="Nome"
        padrao={atual?.nome}
        autoComplete="off"
        maxLength={200}
        dica="Do jeito que aparece na cotação e na proposta."
      />
      <CampoSelecao
        nome="tipo"
        rotulo="Tipo"
        padrao={atual?.tipo ?? "beneficio"}
        opcoes={Object.entries(NOME_DO_TIPO_DE_SERVICO).map(([valor, rotulo]) => ({ valor, rotulo }))}
        className="sm:max-w-xs"
      />
    </Formulario>
  );
}
