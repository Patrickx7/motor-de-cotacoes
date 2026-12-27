import type { NextRequest } from "next/server";
import { rodarClaudio } from "@/lib/claudio/servidor";
import { criarClienteAdmin } from "@/lib/supabase/admin";

/**
 * Chamada uma vez por dia pela Vercel (crons no vercel.json), que manda o
 * CRON_SECRET no cabeçalho. Sem o segredo configurado, ninguém entra.
 */
export async function GET(request: NextRequest) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo || request.headers.get("authorization") !== `Bearer ${segredo}`) {
    return Response.json({ erro: "Não autorizado." }, { status: 401 });
  }

  try {
    return Response.json(await rodarClaudio(criarClienteAdmin()));
  } catch (erro) {
    console.error("Claudio falhou:", erro);
    return Response.json({ erro: "O Claudio não conseguiu cotar. Veja o log." }, { status: 500 });
  }
}
