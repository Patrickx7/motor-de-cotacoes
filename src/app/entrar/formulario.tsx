"use client";

import { useActionState, useState } from "react";
import { entrar, type EstadoEntrar } from "./acoes";

const inicial: EstadoEntrar = { erro: null, email: "" };

export function FormularioEntrar() {
  const [estado, acao, enviando] = useActionState(entrar, inicial);
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const mensagem = estado.erro;

  return (
    <form action={acao} className="flex flex-col gap-5" noValidate>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="email" className="text-sm font-medium text-marinho-800">
          E-mail
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          inputMode="email"
          required
          defaultValue={estado.email}
          placeholder="voce@aegis.com.br"
          className="h-11 rounded-lg border border-prata-300 bg-white px-3 text-marinho-950 placeholder:text-prata-400 focus:border-marinho-500 focus:outline-none"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="senha" className="text-sm font-medium text-marinho-800">
          Senha
        </label>
        <div className="relative">
          <input
            id="senha"
            name="senha"
            type={mostrarSenha ? "text" : "password"}
            autoComplete="current-password"
            required
            className="h-11 w-full rounded-lg border border-prata-300 bg-white px-3 pr-20 text-marinho-950 focus:border-marinho-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setMostrarSenha((v) => !v)}
            className="absolute inset-y-0 right-0 px-3 text-sm font-medium text-marinho-600 hover:text-marinho-900"
            aria-label={mostrarSenha ? "Esconder a senha" : "Mostrar a senha"}
          >
            {mostrarSenha ? "Esconder" : "Mostrar"}
          </button>
        </div>
      </div>

      <p
        aria-live="polite"
        className={mensagem ? "rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800" : "sr-only"}
      >
        {mensagem}
      </p>

      <button
        type="submit"
        disabled={enviando}
        className="mt-1 h-12 rounded-lg bg-marinho-950 font-semibold text-white transition hover:bg-marinho-800 disabled:cursor-wait disabled:opacity-70"
      >
        {enviando ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
