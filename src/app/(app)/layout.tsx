import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { sair } from "@/app/entrar/acoes";
import { obterSessao } from "@/lib/auth/sessao";
import { AreaDoConteudo, MenuInferior, MenuLateral, type ItemDoMenu, type SecaoDoMenu } from "./navegacao";

// Tudo aqui depende de quem está logado: não há casca estática útil para
// pré-renderizar, então a área logada renderiza a cada requisição.
export const instant = false;

const NOME_DO_PAPEL = { admin: "Administrador", vendedor: "Vendedor" } as const;

// Só entram no menu as telas que já existem (nada de link para tela vazia).
const SECOES: SecaoDoMenu[] = [
  { titulo: "Principal", itens: [{ href: "/", rotulo: "Início", icone: "inicio" }] },
  {
    titulo: "Negociações",
    itens: [
      { href: "/negociacoes", rotulo: "Funil", icone: "funil" },
      { href: "/negociacoes/nova", rotulo: "Nova negociação", rotuloCurto: "Nova", icone: "nova" },
      { href: "/cotacoes", rotulo: "Cotações", icone: "cotacoes" },
    ],
  },
];

// Só o administrador vê (e cada página da Configuração confere de novo no servidor).
const CONFIGURACAO: SecaoDoMenu = {
  titulo: "Configuração",
  itens: [
    { href: "/configuracao/regionais", rotulo: "Regionais e bases", icone: "regioes", ativoEm: ["/configuracao/bases"] },
    {
      href: "/configuracao/planos",
      rotulo: "Planos e serviços",
      icone: "produtos",
      ativoEm: ["/configuracao/servicos", "/configuracao/adicionais"],
    },
    { href: "/configuracao/tabelas", rotulo: "Tabelas de preço", icone: "tabelas" },
    { href: "/configuracao/usuarios", rotulo: "Usuários", icone: "usuarios" },
  ],
};

// No celular a barra de baixo tem pouco espaço: a Configuração vira um item só.
const CONFIGURACAO_NO_CELULAR: ItemDoMenu = {
  href: "/configuracao",
  rotulo: "Configuração",
  rotuloCurto: "Ajustes",
  icone: "configuracao",
};

async function MenuDoComputador() {
  const { perfil } = await obterSessao();
  return <MenuLateral secoes={perfil.papel === "admin" ? [...SECOES, CONFIGURACAO] : SECOES} />;
}

async function MenuDoCelular() {
  const { perfil } = await obterSessao();
  const itens = SECOES.flatMap((s) => s.itens);
  return <MenuInferior itens={perfil.papel === "admin" ? [...itens, CONFIGURACAO_NO_CELULAR] : itens} />;
}

function Logo({ className }: { className: string }) {
  return (
    <Link href="/" aria-label="AEGIS Seguros, início">
      <Image src="/marca/aegis-logo-claro.webp" alt="AEGIS Seguros" width={800} height={278} className={className} />
    </Link>
  );
}

function BotaoSair() {
  return (
    <form action={sair}>
      <button
        type="submit"
        className="text-sm text-marinho-200 underline-offset-4 transition hover:text-white hover:underline"
      >
        Sair
      </button>
    </form>
  );
}

/** Quem está logado. Lê a sessão, então fica em Suspense. */
async function UsuarioLogado() {
  const { perfil } = await obterSessao();
  return (
    <div className="flex items-end justify-between gap-3">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-white">{perfil.nome}</p>
        {perfil.nome !== NOME_DO_PAPEL[perfil.papel] && (
          <p className="text-xs text-marinho-300">{NOME_DO_PAPEL[perfil.papel]}</p>
        )}
      </div>
      <BotaoSair />
    </div>
  );
}

function CarregandoConteudo() {
  return (
    <div aria-busy className="animate-pulse space-y-3">
      <div className="h-3 w-24 rounded bg-prata-200" />
      <div className="h-8 w-64 rounded bg-prata-200" />
      <div className="h-4 w-80 rounded bg-prata-200" />
    </div>
  );
}

// Cada página protegida chama obterSessao() de novo: o layout não é a
// barreira de segurança, só a moldura.
export default function LayoutDoApp({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-dvh lg:pl-64">
      {/* Computador: coluna marinho fixa, como o painel da tela de entrada. */}
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col justify-between overflow-hidden bg-marinho-950 px-6 py-8 lg:flex">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-24 left-10 h-[70%] w-24 origin-top rotate-[28deg] bg-gradient-to-b from-dourado-300/20 to-transparent blur-2xl"
        />
        <div className="relative -mx-3 flex flex-col gap-10">
          <Logo className="ml-3 h-auto w-36" />
          <Suspense fallback={<MenuLateral secoes={SECOES} />}>
            <MenuDoComputador />
          </Suspense>
        </div>
        <div className="relative border-t border-marinho-800 pt-5">
          <Suspense fallback={<div className="h-9 animate-pulse rounded bg-marinho-900" />}>
            <UsuarioLogado />
          </Suspense>
        </div>
      </aside>

      {/* Celular: faixa marinho no topo e menu embaixo. */}
      <header className="flex items-center justify-between bg-marinho-950 px-4 py-3 lg:hidden">
        <Logo className="h-auto w-28" />
        <BotaoSair />
      </header>

      <AreaDoConteudo>
        <Suspense fallback={<CarregandoConteudo />}>{children}</Suspense>
      </AreaDoConteudo>

      <Suspense fallback={<MenuInferior itens={SECOES.flatMap((s) => s.itens)} />}>
        <MenuDoCelular />
      </Suspense>
    </div>
  );
}
