import type { Metadata } from "next";
import { NaoEncontrada } from "@/components/ui/nao-encontrada";

export const metadata: Metadata = { title: "Proposta não encontrada" };

// Quem chega aqui é o cliente, sem login: nada de link para dentro do sistema.
export default function PropostaNaoEncontrada() {
  return (
    <NaoEncontrada
      titulo="Proposta não encontrada"
      texto="O link pode estar incompleto. Peça ao seu consultor da AEGIS Seguros para enviar a proposta de novo."
    />
  );
}
