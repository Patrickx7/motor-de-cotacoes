import "server-only";

import { headers } from "next/headers";

// Envio pelo WhatsApp sem API: o link wa.me abre o WhatsApp do próprio vendedor
// (aplicativo no celular, WhatsApp Web no computador) com a conversa do cliente
// e a mensagem já escrita. O vendedor só aperta enviar.

/** Endereço do app (https://…) tirado do pedido atual, para montar links absolutos. */
export async function origemDoApp() {
  const cabecalhos = await headers();
  const host = cabecalhos.get("x-forwarded-host") ?? cabecalhos.get("host");
  if (!host) return "";
  const protocolo = cabecalhos.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${protocolo}://${host}`;
}

/** Link do WhatsApp do cliente com a proposta na mensagem. */
export function enviarPropostaPeloWhatsapp(celular: string, nomeDoCliente: string, urlDaProposta: string) {
  const primeiroNome = nomeDoCliente.trim().split(/\s+/)[0];
  const texto = `Olá, ${primeiroNome}! Segue a sua proposta de proteção veicular da AEGIS Seguros: ${urlDaProposta}`;
  return `https://wa.me/55${celular}?text=${encodeURIComponent(texto)}`;
}
