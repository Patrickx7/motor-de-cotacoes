import { formatarCelular } from "@/lib/formatos";
import { CampoSelecao, CampoTexto } from "../formulario";

/** Campos comuns a "novo" e "editar" usuário. */
export function CamposDoUsuario({
  bases,
  atual,
}: {
  bases: { id: string; nome: string }[];
  atual?: { nome: string; whatsapp: string | null; papel: string; base_id: string | null };
}) {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <CampoTexto nome="nome" rotulo="Nome" padrao={atual?.nome} autoComplete="off" className="sm:col-span-2" />
      <CampoTexto
        nome="whatsapp"
        rotulo="WhatsApp"
        tipo="tel"
        inputMode="tel"
        opcional
        padrao={atual?.whatsapp ? formatarCelular(atual.whatsapp) : ""}
        placeholder="(11) 98765-4321"
        dica="Aparece na proposta como contato do consultor."
      />
      <CampoSelecao
        nome="papel"
        rotulo="Papel"
        padrao={atual?.papel ?? "vendedor"}
        opcoes={[
          { valor: "vendedor", rotulo: "Vendedor" },
          { valor: "admin", rotulo: "Administrador" },
        ]}
        dica="O administrador vê a equipe toda e mexe na Configuração."
      />
      <CampoSelecao
        nome="base_id"
        rotulo="Base"
        padrao={atual?.base_id}
        vazio="Sem base"
        opcoes={bases.map((b) => ({ valor: b.id, rotulo: b.nome }))}
        dica="A equipe de vendas: define em quais regionais a pessoa cota."
        className="sm:col-span-2"
      />
    </div>
  );
}
