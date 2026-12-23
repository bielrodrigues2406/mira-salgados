# Misto, filtros e telas novas

Proposta para revisão do Antigravity, baseada em `8ffaed9` (a versão no ar). Nada daqui foi
programado. As telas estão em [`design/telas-novas`](../design/telas-novas/README.md), em imagem e em
HTML.

## O que foi pedido

1. **Misto.** O cliente pede "300 mistos", que podem ser quaisquer salgados. O pedido entra com a
   quantidade, e os sabores são escolhidos depois, aos poucos: 100 de um salgado, ficam 200 mistos a
   definir. Cada salgado custa o preço dele.
2. **Mensagem pronta.** Mandar no WhatsApp as encomendas de um dia com horário, cliente e itens,
   podendo escolher, por exemplo, só os assados.
3. **Botões.** Tirar Planilha, que não é usada. Imprimir não funciona no celular do dono.
4. **Telas mais claras**, sem perder informação, e com filtro por data em Pedidos.
5. **Bot do grupo** com configuração simples.

O dono descartou duas ideias: deixar o produtor "a definir" no item inteiro e listar todos os
salgados do catálogo para repartir o misto. A escolha é por um botão **Adicionar salgado**.

## Misto

Telas: `Main`, `AdicionarSalgado`, `PedidoParcial`, `PedidoPronto`.

### Regra do dono

Misto não é um produto e não tem preço. É uma quantidade que será preenchida com qualquer salgado do
catálogo, e **cada salgado entra pelo próprio preço**. Exemplo do dono: em 100 mistos com 20 bolinhas de
bacalhau, as 20 custam o preço do bacalhau e as outras 80 o preço do salgado escolhido.

A versão anterior desta proposta tratava o misto como um item de R$ 110 o cento, com total fixo e rateio
entre os sabores. Estava errada e foi descartada.

### Regras propostas

- O pedido guarda a quantidade de mistos. Cada sabor escolhido vira um **item comum do pedido**, com
  preparo, produtor e preço vigente copiado na hora da escolha, e desconta do que falta definir.
- O total é a soma dos itens com sabor. Enquanto faltar sabor, a tela mostra "Total até agora" e "N
  mistos ainda sem preço". Nenhum valor é estimado.
- Qualquer salgado ativo pode entrar, em qualquer quantidade até o que falta. Passar da quantidade é
  recusado, com a opção de aumentar o misto.
- Diminuir o misto abaixo do que já foi definido é recusado, com a mensagem dizendo quanto tirar.
- Um pedido só com misto a definir pode ser confirmado. Hoje a confirmação exige um item.
- Concluir pede que os sabores sejam definidos ou que a quantidade seja reduzida, porque `CONCLUIDO` é
  terminal e o total ficaria incompleto.
- Total zero com misto a definir não pode aparecer como pago. O estado de pagamento precisa considerar o
  que ainda não tem preço.
- O sinal pode ser registrado antes dos sabores, mesmo acima do total até agora.
- Confirmado com desconto: hoje o desconto não pode passar do subtotal. Definir se a regra espera os
  sabores.

### Dados

Tabela nova, por exemplo `mistos_pedido`: `id`, `pedido_id`, `unidades` (> 0), observação e datas. Em
`itens_pedido`, uma coluna opcional `misto_id`. O que falta é `unidades` menos a soma das unidades dos
itens ligados, validado no agregado sob o mesmo `FOR UPDATE` do pedido (ADR 0011) e auditado.

`produtor_id` e `preparo` continuam `NOT NULL`, porque só existem itens com sabor. A quantidade
fracionada do cento já atende partes como 20 salgados (0,2 cento).

### Efeito nos outros módulos

Como cada sabor é um item comum, produção, a receber, faturamento, itens vendidos e desconto continuam
com as contas de hoje. Falta mostrar o que está a definir:

| Ponto                                  | Efeito                                                        |
| -------------------------------------- | ------------------------------------------------------------- |
| Produção do dia e por dia              | Linha "N mistos sem sabor", somada à quantidade do dia        |
| Acerto e relatórios de período         | Aviso de mistos fora da conta; sem valor atribuído            |
| Painel                                 | Alerta de misto a definir                                     |
| Lista de pedidos                       | Etiqueta e filtro de misto sem sabor                          |
| `shared/utils/mensagens.ts`            | "N mistos a definir"; o resumo ao cliente diz que falta preço |
| Projeção e hash de notificação (PR 15) | Incluir os mistos a definir; os sabores já entram como itens  |

## Informação que não pode se perder

A primeira versão das telas tinha cortado dados que existem hoje. A comparação foi feita com os
templates em `apps/web/src/app/features` e as telas foram corrigidas.

| Tela        | Hoje tem e continua                                                                                            | Muda                                                                       |
| ----------- | -------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Início      | Você faz hoje, total da família, sem pagamento, rascunhos, fiado, a entregar, próximos dias, ganhos, semana    | Próxima saída no mesmo cartão; alerta de misto; em dia sem nada, a próxima |
| Pedidos     | Busca, falta pagar, situação, entrega ou retirada, desconto, fiado, saldo                                      | Filtro de data, filtros novos; o quadro por produtor vai para a Produção   |
| Pedido      | Situação, pagamento, observações, itens, estorno, subtotal, telefone, resumo ao cliente, saldo em outro pedido | Itens antes do dinheiro; Cancelar no fim da tela                           |
| Novo pedido | Cliente com cadastro, entrega com endereço, data, horário, desconto, observação, rascunho                      | Uma tela só, com itens; atalhos Hoje e Amanhã (base no PR 14)              |
| Produção    | Tela acesa, setas e calendário, endereço, observações, concluído, centos, total por preparo, período           | Por horário, Por salgado e Por pessoa; preparo e produtor filtram em todas |
| Relatórios  | PIX, dinheiro, fiado, sem pagamento, itens de cada produtor, descontos, por dia, ranking, ticket médio         | Cinco abas viram três: Acerto, Vendas e Fiados                             |
| Produtos    | Produtores, produtor padrão, inativo, preços, encerrar preço, histórico                                        | Lista de uma linha; o resto abre no produto                                |
| Fiados      | Tudo                                                                                                           | Só saem Planilha e Imprimir                                                |
| Clientes    | Tudo                                                                                                           | Nada                                                                       |

Alguns itens da coluna do meio não aparecem no exemplo desenhado porque o pedido mostrado não os
tem: endereço na entrega, estorno, desconto por produtor e saldo devedor em outro pedido. Eles
continuam no sistema.

## Filtro de data

Telas: `Pedidos`, `Datas`, `Filtros`, `PedidosFiltrados`.

Hoje Pedidos separa em Hoje, Próximas e Anteriores e não permite escolher data. Produção tem setas,
calendário e período; Relatórios têm período. A proposta é um componente único nas três telas:

- setas para o dia ou período vizinho, e um botão que abre o calendário;
- no calendário, um toque escolhe um dia e um segundo toque fecha um período;
- atalhos: Esta semana, Semana que vem, Este mês, Mês passado e Todas;
- em Pedidos, também Próximos (padrão), Hoje, Amanhã e Passados;
- data, busca e filtros se somam, ficam na URL e aparecem como etiquetas que dá para tirar.

O componente precisa funcionar por teclado e leitor de tela, com seleção de período anunciada.

## Mensagem do WhatsApp

Telas: `Enviar`, `EnviarAssados`.

Um botão **Enviar no WhatsApp** substitui os três de hoje. A pessoa escolhe o que vai (todos, fritos,
assados ou congelados), como organizar (horário, salgado ou pessoa) e se inclui nome do cliente e
endereço. A mensagem aparece pronta antes, com **Abrir no WhatsApp** e **Copiar mensagem**.

Se um filtro de preparo deixar de fora misto sem sabor, a mensagem avisa. O texto não leva valores.
O tamanho máximo do link `wa.me` precisa ser testado com um dia cheio; copiar é a saída segura.

Sobre Imprimir: o botão chama `window.print()` e funcionou no Chromium de computador. O dono abre o
sistema no iPhone, onde não funcionou. A causa não foi confirmada em aparelho. A proposta é tirar do
celular e manter no computador.

## O que a API já entrega e o que falta

| Necessidade                                            | Situação                                                                    |
| ------------------------------------------------------ | --------------------------------------------------------------------------- |
| Pedidos por dia ou período, situação e falta receber   | Pronto: `de`, `ate`, `status`, `faltaPagar`, `ordem`                        |
| Pedidos por entrega ou retirada, ou com misto pendente | Falta filtro em `FiltroPedidosDto`                                          |
| Salgados por pedido na lista                           | Falta em `PedidoResumo`, que só tem `quantidadeItens`                       |
| Total "falta receber" do filtro inteiro                | Falta; a página atual não basta para somar                                  |
| Mensagem de um dia com cliente, horário e itens        | Pronto: `ProducaoDoDia.faixas`                                              |
| Produção Por horário e mensagem de vários dias         | Falta; o período só devolve totais por dia, produtor e salgado              |
| Próxima saída e próxima produção da pessoa             | Pronto: `hoje.aEntregar` e `proximosDias` do painel (hoje e mais seis dias) |
| PIX e dinheiro separados num período                   | Falta; o acerto é por dia e `Faturamento` só tem `recebidoCentavos`         |

## Bot do grupo

Telas: `BotConectar`, `BotPronto`, `BotLista`.

O código está nos PRs [13](https://github.com/bielrodrigues2406/mira-salgados/pull/13),
[14](https://github.com/bielrodrigues2406/mira-salgados/pull/14),
[15](https://github.com/bielrodrigues2406/mira-salgados/pull/15) e
[16](https://github.com/bielrodrigues2406/mira-salgados/pull/16), empilhados e abertos. Não há registro
de teste com número real, e o `instalar.sh` ainda não liga o perfil `notificacoes` nem gera os segredos
dele.

O que o código faz hoje: um aviso imediato para encomendas com assados, com correção e cancelamento, e
um resumo às 7h do próprio dia, só dos assados. Os dois nascem desligados. O dono não reconheceu a
configuração das 7h, e a tela atual expõe opções técnicas que não fazem sentido para ele.

Proposta:

- A tela mostra só o grupo e dois avisos: **Lista das encomendas** e **Encomenda nova ou alterada**.
- A lista pode sair **na véspera**, no próprio dia ou nos dois, cada um com o seu horário. A véspera é
  nova: o agendador só resume o próprio dia. A chave do resumo no ADR 0019 usa regra, destino e data;
  com os dois envios ligados, a mesma data de entrega gera duas listas e não pode ser tratada como
  duplicata.
- A lista pode levar todas as encomendas ou só as que têm assados, e mostra "N mistos a definir".
- Código do grupo (JID), espera em segundos, janela de recuperação e modalidades ficam com o valor
  padrão, fora da tela. Envios incertos só aparecem quando houver algum.
- Prévia, teste, pausa e histórico continuam.

**Nome do cliente no grupo.** O dono autorizou. O ADR 0019 exclui dados pessoais da projeção e precisa
ser revisto para aceitar só o nome, com a opção de desligar na tela. Trocar o cliente do pedido passa
a mudar o hash e gerar correção. Telefone, endereço e valores continuam fora do bot.

## Ordem sugerida

1. Misto, mensagem do WhatsApp e saída de Planilha e Imprimir.
2. Filtro de data e as telas de Pedidos, Início, Produção, Relatórios e Produtos. Novo pedido em uma
   tela depende dos PRs 13 e 14.
3. Bot: PRs 15 e 16 com o misto, a véspera, a tela simples, a instalação e o teste em grupo separado.

A migration do misto precisa de um timestamp maior que `1791600000000`, porque os PRs 14 e 15 já usam
`1791500000000` e `1791600000000`.

## Decisões do dono

- **Nome do cliente no grupo do bot:** pode aparecer.
- **Quando a lista sai:** sem limitação. A tela permite véspera, próprio dia ou os dois.
- **Preço do misto:** cada salgado custa o preço dele. Misto não tem preço próprio.

## Pontos para o Antigravity revisar

1. O modelo do misto: quantidade no pedido e sabores como itens comuns ligados a ela.
2. Confirmar, concluir e calcular o pagamento com misto ainda sem preço.
3. Sinal e desconto registrados antes dos sabores.
4. Se alguma informação das telas de hoje ainda ficou de fora.
5. Se a junção de Acerto diário com Por produtor respeita o ADR 0017.
6. O efeito do misto no hash e nas correções do bot.
