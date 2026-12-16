import type { Metadata } from "next";
import { obterSessao } from "@/lib/auth/sessao";

export const metadata: Metadata = { title: "Início" };
// Conteúdo do usuário logado: renderiza a cada requisição (ver layout).
export const instant = false;

export default async function PaginaInicio() {
  const { perfil } = await obterSessao();
  const primeiroNome = perfil.nome.split(" ")[0];

  return (
    <section>
      <h1 className="text-2xl font-semibold text-marinho-950">Olá, {primeiroNome}</h1>
      <p className="mt-1 text-prata-600">
        {perfil.papel === "admin"
          ? "Você entrou como administrador."
          : "Você entrou como vendedor."}
      </p>
    </section>
  );
}
