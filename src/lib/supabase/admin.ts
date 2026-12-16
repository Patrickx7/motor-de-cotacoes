import "server-only";

import { createClient } from "@supabase/supabase-js";

/**
 * Cliente do Supabase com a chave secreta: ignora o RLS.
 * Só para o servidor, depois de conferir quem está pedindo (gravar a
 * cotação calculada, abrir a proposta pública, criar usuários).
 * O "server-only" faz o build falhar se isto for importado no navegador.
 */
export function criarClienteAdmin() {
  const chave = process.env.SUPABASE_SECRET_KEY;
  if (!chave) throw new Error("SUPABASE_SECRET_KEY não configurada");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, chave, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
