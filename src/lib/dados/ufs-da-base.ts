import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

/** Estados atendidos pela base: os das regionais habilitadas nela (R1 + R3), em ordem. */
export async function ufsDaBase(supabase: SupabaseClient, baseId: string): Promise<string[]> {
  const { data: regionais, error: e1 } = await supabase
    .from("base_regionais")
    .select("regional_id")
    .eq("base_id", baseId);
  if (e1) throw new Error(`Erro ao ler as regionais da base: ${e1.message}`);

  const ids = (regionais ?? []).map((r) => r.regional_id as string);
  if (ids.length === 0) return [];

  const { data: ufs, error: e2 } = await supabase
    .from("regional_ufs")
    .select("uf")
    .in("regional_id", ids)
    .order("uf");
  if (e2) throw new Error(`Erro ao ler os estados: ${e2.message}`);
  return (ufs ?? []).map((u) => u.uf as string);
}
