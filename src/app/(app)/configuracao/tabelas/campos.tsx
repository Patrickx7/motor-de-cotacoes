import { centavosParaCampo } from "@/lib/configuracao";
import { CampoSelecao, CampoTexto } from "../formulario";

/** Campos da tabela comuns a "nova" e "editar". */
export function CamposDaTabela({
  listas,
  atual,
}: {
  listas: string[];
  atual?: {
    nome: string;
    vigente_de: string;
    vigente_ate: string | null;
    adesao_padrao_centavos: number;
    lista_de_veiculos: string;
  };
}) {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <CampoTexto nome="nome" rotulo="Nome" padrao={atual?.nome} autoComplete="off" maxLength={80} className="sm:col-span-2" />
      <CampoTexto nome="vigente_de" rotulo="Vale a partir de" tipo="date" padrao={atual?.vigente_de} />
      <CampoTexto
        nome="vigente_ate"
        rotulo="Vale até"
        tipo="date"
        opcional
        padrao={atual?.vigente_ate}
        dica="Em branco: sem data para acabar."
      />
      <CampoTexto
        nome="adesao"
        rotulo="Adesão padrão"
        prefixo="R$"
        inputMode="decimal"
        padrao={atual ? centavosParaCampo(atual.adesao_padrao_centavos) : ""}
        placeholder="249,99"
        dica="Vale nas faixas que não têm adesão própria."
      />
      <CampoSelecao
        nome="lista_de_veiculos"
        rotulo="Lista de veículos"
        padrao={atual?.lista_de_veiculos}
        vazio={atual ? undefined : "Escolha…"}
        opcoes={listas.map((l) => ({ valor: l, rotulo: l }))}
        dica="Define em qual categoria cada modelo cai. As listas vêm importadas."
      />
    </div>
  );
}
