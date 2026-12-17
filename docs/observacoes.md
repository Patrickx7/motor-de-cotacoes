# Observações da entrega

## Decisões

- **A tabela de preços fica fora do repositório.** O repositório é público, e o `dados.json` traz
  a tabela real da operação. Ele está no `.gitignore`: o seed lê o arquivo local, e os casos de
  conferência foram copiados para os testes.
- **Primeiro o motor, depois as telas.** O cálculo é uma função pura, testada sozinha. O servidor
  lê as tabelas do banco e chama a mesma função que os testes chamam.
- **Segurança em três camadas.** O `proxy.ts` barra quem não tem login. Cada página e cada ação
  conferem a sessão e o papel de novo no servidor. O banco tem RLS em todas as tabelas: o vendedor
  só vê as próprias negociações, e só o administrador mexe na Configuração. A chave secreta do
  Supabase só existe no servidor.
- **A proposta pública usa um token aleatório**, não o número da cotação, para que ninguém consiga
  adivinhar o link de outras propostas.
- **A cotação é um retrato.** O resultado completo do motor é gravado em JSON junto da cotação. A
  proposta mostra esse retrato, então mudar a tabela depois não altera nada do que já foi gerado.
- **Fora da tabela também grava.** Veículo acima do teto, fora da lista, sem faixa ou com ano não
  coberto vira uma cotação sem planos, com o motivo na tela. Assim o vendedor sabe por que não
  cotou e pode encerrar a negociação como perdida.
- **FIPE pela API pública, com digitação à mão.** A API recusa pedidos quando passa do limite de
  uso. Nesse caso o vendedor digita marca, modelo, ano e valor.
- **O funil segue a sugestão do teste:** Novo lead → Cotação → Em negociação → Venda ou Perdida.
  A primeira cotação gerada leva a negociação de Novo lead para Cotação, e a perda pede o motivo.
- **Marca própria:** AEGIS Seguros, com logo, cores e uma proposta com cara de documento.

## O que ficou de fora

- **Lista de veículos sem tela de edição.** São cerca de 16 mil modelos, e o teste permite que ela
  fique só importada. Ela é carregada pelo seed.
- **Sem testes automatizados de tela (end-to-end).** O motor tem testes completos. As telas foram
  testadas à mão, no computador e no celular.
