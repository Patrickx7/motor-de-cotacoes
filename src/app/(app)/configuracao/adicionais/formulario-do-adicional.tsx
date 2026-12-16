import { centavosParaCampo } from "@/lib/configuracao";
import { CampoTexto, Formulario, Marcadores } from "../formulario";
import { salvarAdicional } from "./acoes";

export function FormularioDoAdicional({
  todos,
  atual,
}: {
  todos: { id: string; nome: string }[];
  atual?: { id: string; nome: string; preco_centavos: number; conflita_com: string[] };
}) {
  const outros = todos.filter((a) => a.id !== atual?.id);
  return (
    <Formulario
      acao={salvarAdicional.bind(null, atual?.id ?? null)}
      rotulo={atual ? "Salvar" : "Criar adicional"}
      cancelar="/configuracao/adicionais"
    >
      <div className="grid gap-5 sm:grid-cols-[1fr_12rem]">
        <CampoTexto nome="nome" rotulo="Nome" padrao={atual?.nome} autoComplete="off" maxLength={120} />
        <CampoTexto
          nome="preco"
          rotulo="Preço sugerido"
          prefixo="R$"
          inputMode="decimal"
          padrao={atual ? centavosParaCampo(atual.preco_centavos) : ""}
          placeholder="0,00"
        />
      </div>
      <p className="-mt-3 text-sm text-prata-500">
        É o preço que vem preenchido ao incluir o adicional num plano. Na cotação vale o preço de cada plano e regional.
      </p>
      {outros.length > 0 && (
        <Marcadores
          nome="conflita_com"
          rotulo="Não pode ir junto com"
          dica="O vendedor não consegue marcar os dois na mesma cotação."
          marcados={atual?.conflita_com ?? []}
          opcoes={outros.map((a) => ({ valor: a.id, rotulo: a.nome }))}
        />
      )}
    </Formulario>
  );
}
