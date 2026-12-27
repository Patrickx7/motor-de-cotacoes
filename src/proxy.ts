// Roda antes de cada página: renova a sessão do Supabase nos cookies e
// manda para a tela de entrada quem não está logado. É só a primeira
// barreira; cada página e cada ação confere a sessão de novo no servidor
// (src/lib/auth/sessao.ts), e o banco tem RLS.

import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/** Rotas abertas sem login: a entrada, a proposta pública e a do Claudio (que confere o CRON_SECRET). */
function rotaPublica(caminho: string) {
  return caminho === "/entrar" || caminho === "/api/claudio" || caminho.startsWith("/proposta/");
}

export async function proxy(request: NextRequest) {
  let resposta = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesParaGravar, cabecalhos) {
          for (const { name, value } of cookiesParaGravar) {
            request.cookies.set(name, value);
          }
          resposta = NextResponse.next({ request });
          for (const { name, value, options } of cookiesParaGravar) {
            resposta.cookies.set(name, value, options);
          }
          for (const [chave, valor] of Object.entries(cabecalhos)) {
            resposta.headers.set(chave, valor);
          }
        },
      },
    },
  );

  // getClaims confere a assinatura do token (não confia só no cookie).
  const { data } = await supabase.auth.getClaims();
  const logado = Boolean(data?.claims?.sub);
  const caminho = request.nextUrl.pathname;

  if (!logado && !rotaPublica(caminho)) {
    const url = request.nextUrl.clone();
    url.pathname = "/entrar";
    url.search = "";
    return NextResponse.redirect(url);
  }

  if (logado && caminho === "/entrar") {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return resposta;
}

export const config = {
  matcher: [
    // Tudo, menos arquivos estáticos e imagens (logo, ícones).
    "/((?!_next/static|_next/image|favicon.ico|marca/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
