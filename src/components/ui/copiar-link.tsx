"use client";

import { useEffect, useState } from "react";

/**
 * Copia o endereço completo de uma página do app (ex.: a proposta pública) para colar onde o
 * vendedor quiser: outro número de WhatsApp, e-mail, Instagram.
 */
export function CopiarLink({ caminho, className }: { caminho: string; className?: string }) {
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    if (!copiado) return;
    const t = setTimeout(() => setCopiado(false), 2000);
    return () => clearTimeout(t);
  }, [copiado]);

  async function copiar() {
    const url = new URL(caminho, window.location.origin).toString();
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Sem acesso à área de transferência (navegador antigo ou página sem https).
      window.prompt("Copie o link da proposta:", url);
      return;
    }
    setCopiado(true);
  }

  return (
    <button type="button" onClick={copiar} className={className} aria-live="polite">
      {copiado ? "Link copiado" : "Copiar link"}
    </button>
  );
}
