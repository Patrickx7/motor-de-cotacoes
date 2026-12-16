import type { Metadata } from "next";
import Link from "next/link";
import { NaoEncontrada } from "@/components/ui/nao-encontrada";

export const metadata: Metadata = { title: "Página não encontrada" };

export default function NotFound() {
  return (
    <NaoEncontrada
      titulo="Página não encontrada"
      texto="O endereço está errado ou o que você procura não existe mais."
      acao={
        <Link
          href="/"
          className="inline-flex h-11 items-center rounded-lg bg-white px-5 text-sm font-semibold text-marinho-950 transition hover:bg-creme-100"
        >
          Voltar ao início
        </Link>
      }
    />
  );
}
