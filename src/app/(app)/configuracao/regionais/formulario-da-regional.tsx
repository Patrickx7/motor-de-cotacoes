import { UFS } from "@/lib/configuracao";
import { CampoTexto, Formulario, Marcadores } from "../formulario";
import { salvarRegional } from "./acoes";

/** Formulário de nova regional (atual ausente) e de edição. */
export function FormularioDaRegional({
  regionais,
  atual,
}: {
  /** Todas as regionais com os estados, para mostrar onde cada estado está hoje. */
  regionais: { id: string; nome: string; regional_ufs: { uf: string }[] }[];
  atual?: { id: string; nome: string };
}) {
  const donoDoEstado = new Map<string, { id: string; nome: string }>();
  for (const r of regionais) for (const u of r.regional_ufs) donoDoEstado.set(u.uf, r);
  const marcados = UFS.filter((uf) => atual && donoDoEstado.get(uf)?.id === atual.id);

  return (
    <Formulario
      acao={salvarRegional.bind(null, atual?.id ?? null)}
      rotulo={atual ? "Salvar" : "Criar regional"}
      cancelar="/configuracao/regionais"
    >
      <CampoTexto nome="nome" rotulo="Nome" padrao={atual?.nome} autoComplete="off" className="sm:max-w-md" />
      <Marcadores
        nome="ufs"
        rotulo="Estados"
        dica="Cada estado fica numa regional só. Marcar um estado de outra regional passa ele para esta."
        colunas="grid-cols-2 sm:grid-cols-3 xl:grid-cols-4"
        marcados={[...marcados]}
        opcoes={UFS.map((uf) => {
          const dono = donoDoEstado.get(uf);
          return { valor: uf, rotulo: uf, nota: dono && dono.id !== atual?.id ? dono.nome : undefined };
        })}
      />
    </Formulario>
  );
}
