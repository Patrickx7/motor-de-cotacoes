import type { ReactNode } from "react";
import { estiloRotulo } from "./estilos";

/** Rótulo + controle + dica ou erro. O controle recebe o id e o estado de erro de fora. */
export function Campo({
  id,
  rotulo,
  erro,
  dica,
  opcional,
  className,
  children,
}: {
  id: string;
  rotulo: string;
  erro?: string;
  dica?: ReactNode;
  opcional?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`flex flex-col gap-1.5 ${className ?? ""}`}>
      <label htmlFor={id} className={estiloRotulo}>
        {rotulo}
        {opcional && <span className="ml-1.5 font-normal text-prata-500">(opcional)</span>}
      </label>
      {children}
      {erro ? (
        <p id={`${id}-erro`} className="text-sm text-red-700">
          {erro}
        </p>
      ) : dica ? (
        <p id={`${id}-dica`} className="text-sm text-prata-500">
          {dica}
        </p>
      ) : null}
    </div>
  );
}
