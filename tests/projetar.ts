/** Mantém do resultado só os campos que o caso esperado traz. */
export function projetar(real: unknown, esperado: unknown): unknown {
  if (Array.isArray(esperado)) {
    if (!Array.isArray(real)) return real;
    return esperado.map((item, i) => projetar(real[i], item));
  }
  if (esperado && typeof esperado === "object") {
    if (!real || typeof real !== "object") return real;
    const r = real as Record<string, unknown>;
    return Object.fromEntries(
      Object.keys(esperado).map((k) => [
        k,
        projetar(r[k], (esperado as Record<string, unknown>)[k]),
      ]),
    );
  }
  return real;
}
