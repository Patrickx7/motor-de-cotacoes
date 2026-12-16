// Roda o oráculo em Python (tests/oraculo/oraculo.py) e devolve os casos de borda.
// Sem Python ou sem o dados.json, devolve null e os testes são pulados.

import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { EntradaCotacao } from "@/lib/cotacao";

export interface CasoDeBorda {
  nome: string;
  entrada: EntradaCotacao;
  esperado: unknown;
}

const script = fileURLToPath(new URL("./oraculo.py", import.meta.url));
const dados = fileURLToPath(new URL("../../dados.json", import.meta.url));

export function gerarCasosDeBorda(): CasoDeBorda[] | null {
  if (!existsSync(dados)) return null;
  const saida = join(mkdtempSync(join(tmpdir(), "oraculo-")), "casos.json");
  for (const python of ["python", "python3"]) {
    const r = spawnSync(python, [script, dados, saida], {
      encoding: "utf8",
      env: { ...process.env, PYTHONIOENCODING: "utf-8" },
    });
    if (r.error) continue; // esse comando não existe nesta máquina
    if (r.status !== 0) throw new Error(`oráculo falhou:\n${r.stderr}`);
    if (r.stderr.trim()) throw new Error(`oráculo avisou:\n${r.stderr}`);
    return (JSON.parse(readFileSync(saida, "utf8")) as { casos: CasoDeBorda[] }).casos;
  }
  return null;
}

/** Diferenças entre o motor e o oráculo, já formatadas para a mensagem do teste. */
export function descreverDiferenca(caso: CasoDeBorda, motor: unknown) {
  return [
    caso.nome,
    `  entrada: ${JSON.stringify(caso.entrada)}`,
    `  motor:   ${JSON.stringify(motor).slice(0, 700)}`,
    `  oráculo: ${JSON.stringify(caso.esperado).slice(0, 700)}`,
  ].join("\n");
}
