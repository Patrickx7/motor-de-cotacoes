# AEGIS Seguros · Motor de cotações

Sistema que emite uma negociação de proteção veicular: o vendedor cadastra o cliente e o veículo,
cota os planos com as tabelas de preço reais, gera a cotação e manda a proposta pública pelo
WhatsApp. A negociação anda pelo funil até a venda ou a perda.

Projeto de portfólio, construído com IA usando o Claude Code.

- **App:** https://motor-de-cotacoes-eta.vercel.app
- **Manual de como cotar:** [docs/manual.md](docs/manual.md)
- **Decisões e escopo:** [docs/decisoes.md](docs/decisoes.md)
- **Regras do cálculo:** [docs/regras-do-calculo.md](docs/regras-do-calculo.md)
- **Acesso de demonstração:** um administrador e um vendedor, sob pedido.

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
  combinada e adicionais conflitantes.

## Cotação automática do dia

O Supabase grátis pausa o projeto depois de uma semana sem uso. Para isso não acontecer, o vendedor
automático **Claudio** cria uma cotação aleatória por dia: a Vercel chama `/api/claudio` às 9h
(horário de Brasília, com até uma hora de atraso no plano grátis). O usuário dele é criado na
primeira execução. Precisa da variável `CRON_SECRET` na Vercel. Para desligar, desative o Claudio em
Configuração → Usuários.

## Como está organizado

| Pasta | O que tem |
|---|---|
| `src/lib/cotacao` | O motor: uma função pura `cotar(entrada, dados)` que segue as [regras do cálculo](docs/regras-do-calculo.md). Não acessa banco nem tela. |
| `src/lib/claudio` | O vendedor automático: o sorteio e a gravação da cotação do dia. |
| `src/app/(app)` | As telas com login: Início, Negociações (funil e nova), Cotações (histórico) e Configuração. |
| `src/app/proposta/[token]` | A proposta pública, sem login. |
| `src/proxy.ts` | Manda para a tela de entrada quem não está logado. |
| `supabase/migrations` | O esquema, as funções e as políticas de RLS. |
| `scripts` | Migração, seed e criação dos usuários de teste. |
