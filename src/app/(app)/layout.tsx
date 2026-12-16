import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { sair } from "@/app/entrar/acoes";
import { obterSessao } from "@/lib/auth/sessao";

// Tudo aqui depende de quem está logado: não há casca estática útil para
// pré-renderizar, então a área logada renderiza a cada requisição.
export const instant = false;

const NOME_DO_PAPEL = { admin: "Administrador", vendedor: "Vendedor" } as const;

/** Quem está logado e o botão de sair. Lê a sessão, então fica em Suspense. */
async function UsuarioLogado() {
  const { perfil } = await obterSessao();
  return (
    <div className="flex items-center gap-4">
      <div className="hidden text-right sm:block">
        <p className="text-sm font-medium">{perfil.nome}</p>
        <p className="text-xs text-marinho-300">{NOME_DO_PAPEL[perfil.papel]}</p>
      </div>
      <form action={sair}>
        <button
          type="submit"
          className="rounded-lg border border-marinho-700 px-3 py-1.5 text-sm text-marinho-100 transition hover:border-dourado-400 hover:text-white"
        >
          Sair
        </button>
      </form>
    </div>
  );
}

function CarregandoConteudo() {
  return (
    <div aria-busy className="animate-pulse space-y-3">
      <div className="h-7 w-48 rounded bg-prata-200" />
      <div className="h-4 w-72 rounded bg-prata-200" />
    </div>
  );
}

// Cada página protegida chama obterSessao() de novo: o layout não é a
// barreira de segurança, só a moldura.
export default function LayoutDoApp({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="bg-marinho-950 text-white">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4">
          <Link href="/" className="flex items-center gap-2.5" aria-label="AEGIS Seguros, início">
            <Image
              src="/marca/aegis-escudo.webp"
              alt=""
              width={512}
              height={512}
              className="size-9 rounded-md"
            />
            <span className="leading-tight">
              <span className="block text-sm font-semibold tracking-[0.2em]">AEGIS</span>
              <span className="block text-[10px] tracking-[0.3em] text-dourado-300">SEGUROS</span>
            </span>
          </Link>
          <Suspense fallback={<div className="h-8 w-32 animate-pulse rounded bg-marinho-800" />}>
            <UsuarioLogado />
          </Suspense>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <Suspense fallback={<CarregandoConteudo />}>{children}</Suspense>
      </main>
    </div>
  );
}
