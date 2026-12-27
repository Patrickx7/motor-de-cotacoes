# Regras do cálculo

O motor (`src/lib/cotacao/motor.ts`) segue estas regras. Os comentários do código e os testes usam
os mesmos números. Dinheiro é sempre inteiro, em centavos, e as datas são `AAAA-MM-DD`.

A cotação termina em **erro** (falta algo para cotar), **fora da tabela** (o veículo não tem preço,
com o motivo) ou **ok** (os planos com os valores).

## Regional e tabela de preços

- **R1.** O estado de circulação define a regional. Cada estado fica em uma só.
- **R2.** Sem estado, só cota a base que atende uma única regional.
- **R3.** A base precisa existir e atender a regional do veículo.
- **R4.** Vale a tabela da regional vigente na data, contando o primeiro e o último dia. Se houver
  mais de uma, a que começou por último.

## Categoria do veículo

- **R5.** Carro pode ser carro, importado, caminhonete especial ou van. Moto e caminhão têm uma
  categoria cada, e caminhão não consulta a lista de veículos.
- **R6.** Cada tabela de preços usa a sua lista de veículos.
- **R7.** Marca e modelo são comparados sem acento, em maiúsculas e só com letras e números.
- **R8.** O modelo é procurado dentro da marca. Nome exato (versão) ganha de começo do nome
  (família); entre famílias, a mais longa; se empatar, a categoria de menor `desempate`. Se não
  achar, fica fora da tabela.
- **R9.** A marca pode ter ano mínimo na categoria. Veículo mais antigo fica fora da tabela.

## Faixa e planos

- **R10.** O valor FIPE define a faixa de preço, e as duas pontas fazem parte dela. Categoria sem
  faixa fica fora da tabela.
- **R11.** O fim da maior faixa é o teto. Acima dele, fica fora da tabela.
- **R12.** Aparecem os planos com mensalidade na faixa e que atendem a regional, na ordem cadastrada.
- **R13.** Sem nenhum plano na faixa, ou com um plano escolhido que não apareceu, é erro.

## Valores

- **R14.** A adesão é a da faixa ou, se ela não tiver, a padrão da tabela. É igual em todos os planos.
- **R15.** A participação também é igual em todos os planos: valor fixo ou percentual da FIPE.
- **R16.** O rastreador é só um aviso de exigência, sem preço.
- **R17.** Percentual da FIPE e cupom arredondam meio centavo para cima.
- **R18.** Os serviços de cada plano mudam conforme a regional.
- **R19.** Os adicionais e os preços deles também. Marcar um que o plano não oferece não tem efeito.
- **R20.** O adicional soma na mensalidade final. A de tabela e a adesão não mudam.
- **R21.** Adicionais que se excluem não entram juntos no mesmo plano.
- **R22.** O cupom de 5, 10 ou 15% desconta da mensalidade, já com os adicionais, em todos os planos.
- **R23.** A adesão pode ser combinada por plano. A original continua guardada.
- **R24.** A mensalidade não é editável: é a de tabela, mais adicionais, menos cupom.

## Validade e registro

- **R25.** A proposta vale por 7 dias.
- **R26.** A cotação gerada é um retrato completo que não muda, nem quando a tabela muda. Veículo
  fora da tabela também é registrado, com o motivo.
