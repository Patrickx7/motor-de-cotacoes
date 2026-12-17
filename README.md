# AEGIS Seguros · Motor de cotações

Sistema que emite uma negociação de proteção veicular: o vendedor cadastra o cliente e o veículo,
cota os planos com as tabelas de preço reais, gera a cotação e manda a proposta pública pelo
WhatsApp. A negociação anda pelo funil até a venda ou a perda.

- **App:** https://motor-de-cotacoes-eta.vercel.app
- **Manual de como cotar:** [docs/manual.md](docs/manual.md)
- **Decisões e o que ficou de fora:** [docs/observacoes.md](docs/observacoes.md)
- **Regras do cálculo:** [docs/playbook.md](docs/playbook.md) (R1 a R26)
- **Acessos de teste:** um administrador e um vendedor, enviados junto com a entrega.

## Stack

Next.js 16 (App Router, TypeScript), Tailwind, Supabase (Postgres, Auth e RLS) e Vitest.
Publicado na Vercel, na região de São Paulo (`gru1`), perto do banco.

## Como rodar

Precisa de Node 22.18 ou mais novo (os scripts `.mts` rodam direto no Node) e de um projeto no
Supabase.

```bash
npm install
cp .env.example .env.local   # preencha com as chaves do seu projeto Supabase
npm run db:migrate           # cria as tabelas, as funções e as políticas de RLS
npm run db:seed              # carrega o dados.json (coloque o arquivo na raiz do projeto)
npm run db:usuarios          # cria um admin e um vendedor; as senhas vão para acessos-de-teste.local.md
npm run dev                  # http://localhost:3000
```

O `dados.json` não está no repositório (ver Decisões). Sem ele, o seed não roda.

## Testes

```bash
npm test             # motor: os 10 casos de conferência, as regras e os casos de borda
npm run test:banco   # os mesmos casos, lendo as tabelas do Supabase
npm run typecheck
```

- **Casos de conferência:** os 10 casos do `dados.json` estão copiados em
  `tests/fixtures/casos-de-conferencia.json` e batem ao centavo.
- **Casos de borda:** um oráculo em Python (`tests/oraculo/oraculo.py`) implementa as mesmas
  regras de forma independente. O teste compara os dois nas pontas de todas as faixas de todas as
  tabelas: borda de cima e de baixo, teto, um centavo acima do teto, ano mínimo, cupom, adesão
  combinada e adicionais conflitantes. Os avaliadores rodam casos que não vimos, então bater só os
  10 não bastava.

## Como está organizado

| Pasta | O que tem |
|---|---|
| `src/lib/cotacao` | O motor: uma função pura `cotar(entrada, dados)` que segue o playbook. Não acessa banco nem tela. |
| `src/app/(app)` | As telas com login: Início, Negociações (funil e nova), Cotações (histórico) e Configuração. |
| `src/app/proposta/[token]` | A proposta pública, sem login. |
| `src/proxy.ts` | Manda para a tela de entrada quem não está logado. |
| `supabase/migrations` | O esquema, as funções e as políticas de RLS. |
| `scripts` | Migração, seed e criação dos usuários de teste. |
