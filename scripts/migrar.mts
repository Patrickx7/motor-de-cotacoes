// Aplica no banco as migrações de supabase/migrations que ainda não rodaram,
// em ordem, cada uma numa transação. Uso: npm run db:migrate
// Lê o DATABASE_URL do .env.local e nunca imprime a conexão.

import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import pg from "pg";

process.loadEnvFile(fileURLToPath(new URL("../.env.local", import.meta.url)));
const pasta = fileURLToPath(new URL("../supabase/migrations/", import.meta.url));

const cliente = new pg.Client({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

try {
  await cliente.connect();
  await cliente.query(`
    create schema if not exists interno;
    create table if not exists interno.migracoes (
      nome text primary key,
      aplicada_em timestamptz not null default now()
    );
  `);
  const { rows } = await cliente.query<{ nome: string }>("select nome from interno.migracoes");
  const aplicadas = new Set(rows.map((r) => r.nome));
  const arquivos = readdirSync(pasta).filter((f) => f.endsWith(".sql")).sort();
  const pendentes = arquivos.filter((f) => !aplicadas.has(f));

  if (pendentes.length === 0) console.log("Nenhuma migração pendente.");
  for (const arquivo of pendentes) {
    const sql = readFileSync(pasta + arquivo, "utf8");
    await cliente.query("begin");
    try {
      await cliente.query(sql);
      await cliente.query("insert into interno.migracoes (nome) values ($1)", [arquivo]);
      await cliente.query("commit");
      console.log(`aplicada: ${arquivo}`);
    } catch (erro) {
      await cliente.query("rollback");
      console.error(`falhou: ${arquivo} → ${(erro as Error).message}`);
      process.exitCode = 1;
      break;
    }
  }
} catch (erro) {
  console.error(`Não foi possível conectar ao banco: ${(erro as { code?: string }).code ?? "erro"}`);
  process.exitCode = 1;
} finally {
  await cliente.end();
}
