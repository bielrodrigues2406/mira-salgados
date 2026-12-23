# Misto, filtros e telas novas

Proposta para revisão do Antigravity, baseada em `8ffaed9` (a versão no ar). O misto está programado
([ADR 0020](adr/0020-salgado-misto.md)), nas telas atuais; o restante ainda não. As telas novas estão em [`design/telas-novas`](../design/telas-novas/README.md), em imagem e em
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

### Regras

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
- O sinal pode ser registrado antes dos sabores. Hoje a API recusa: `PAGAMENTO_ACIMA_DO_SALDO` compara com
  o saldo, que é zero enquanto não há sabor. Com misto a definir, dinheiro e PIX podem passar do total até
  agora.
- `TOTAL_MENOR_QUE_PAGO` e `DESCONTO_MAIOR_QUE_SUBTOTAL` esperam os sabores e voltam a valer ao concluir. Se
  o total final ficar abaixo do que foi pago, a tela mostra quanto devolver antes de concluir.

### Dados

`pedidos.unidades_misto` guarda a quantidade e `itens_pedido.do_misto` marca os sabores. Um pedido tem no
máximo um misto, então a tabela `mistos_pedido` da versão anterior não foi necessária. O que falta é a
quantidade menos a soma das unidades dos itens marcados, validado no agregado sob o mesmo `FOR UPDATE` do
pedido (ADR 0011) e auditado.

`produtor_id` e `preparo` continuam `NOT NULL`, porque só existem itens com sabor. A quantidade
fracionada do cento já atende partes como 20 salgados (0,2 cento).

### Efeito nos outros módulos

Como cada sabor é um item comum, produção, a receber, faturamento, itens vendidos e desconto continuam
com as contas de hoje. **Atenção:** as consultas de produção e de acerto partem de `itens_pedido`, então um
pedido só com misto a definir sumiria delas sem erro. O teste de integração `misto.spec.ts` cobre um item
normal, um misto parcial e um misto vazio.

| Ponto                                  | Efeito                                                        |
| -------------------------------------- | ------------------------------------------------------------- |
| Produção do dia e por dia              | Linha "N mistos sem sabor", somada à quantidade do dia        |
| Acerto e relatórios de período         | Aviso de mistos fora da conta; sem valor atribuído            |
| Painel                                 | Alerta de misto a definir                                     |
| Lista de pedidos                       | Etiqueta e filtro de misto sem sabor                          |
| `shared/utils/mensagens.ts`            | "N mistos a definir"; o resumo ao cliente diz que falta preço |
| Projeção e hash de notificação (PR 15) | Falta: incluir os mistos a definir ao juntar com o PR 15      |

## Informação que não pode se perder

A primeira versão das telas tinha cortado dados que existem hoje. A comparação foi feita com os
templates em `apps/web/src/app/features` e as telas foram corrigidas.

| Tela        | Hoje tem e continua                                                                                            | Muda                                                                                                     |
| ----------- | -------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Início      | Você faz hoje, total da família, sem pagamento, rascunhos, fiado, a entregar, próximos dias, ganhos, semana    | Próxima saída no mesmo cartão; alerta de misto; em dia sem nada, a próxima                               |
| Pedidos     | Busca, falta pagar, situação, entrega ou retirada, desconto, fiado, saldo                                      | Filtro de data, filtros novos; o quadro por produtor vai para a Produção                                 |
| Pedido      | Situação, pagamento, observações, itens, estorno, subtotal, telefone, resumo ao cliente, saldo em outro pedido | Itens antes do dinheiro; Cancelar no fim da tela                                                         |
| Novo pedido | Cliente com cadastro, entrega com endereço, data, horário, desconto, observação                                | Uma tela só, com itens (PR 14); sai "Guardar como rascunho" (ADR 0018), e os rascunhos antigos continuam |
| Produção    | Tela acesa, setas e calendário, endereço, observações, concluído, centos, total por preparo, período           | Por horário, Por salgado e Por pessoa; preparo e produtor filtram em todas                               |
| Relatórios  | PIX, dinheiro, fiado, sem pagamento, itens de cada produtor, descontos, por dia, ranking, ticket médio         | Cinco abas viram três: Acerto, Vendas e Fiados                                                           |
| Produtos    | Produtores, produtor padrão, inativo, preços, encerrar preço, histórico                                        | Lista de uma linha; o resto abre no produto                                                              |
| Fiados      | Tudo                                                                                                           | Só saem Planilha e Imprimir                                                                              |
| Clientes    | Tudo                                                                                                           | Nada                                                                                                     |

Alguns itens da coluna do meio não aparecem no exemplo desenhado porque o pedido mostrado não os
tem: endereço na entrega, lista de pagamentos com estorno, subtotal, desconto, fiado registrado, "Padrão do
produto" quando o produtor foi trocado e saldo devedor em outro pedido. Eles continuam no sistema.
"Copiar aviso da equipe" (PR 15) continua no pedido.

Regras que a imagem não mostra:

- **Definir** abre o pedido quando só um tem misto pendente. Com dois ou mais, abre Pedidos filtrado pelo
  período e por "Sem sabor definido".
- Pedido com parte paga e parte em fiado mostra as duas coisas: "Falta R$ 230,00, R$ 100,00 em fiado".
- "Quem recebe" no pedido já desconta o desconto, para bater com o Acerto.
- No Acerto, ao escolher uma pessoa em Quem faz, o cartão "Onde está o dinheiro" some, porque o caixa é da
  família (ADR 0017).
- Em período longo, Fiado e Sem pagamento mostram até cinco números de pedido e um link para a lista.
- Em Produtos, a linha mostra o preço vigente que existir, com "unidade" quando não for cento, e "sem preço"
  quando não houver. Inativos ficam em um filtro no fim da lista.

## Filtro de data

Telas: `Pedidos`, `Datas`, `Filtros`, `PedidosFiltrados`.

Hoje Pedidos separa em Hoje, Próximas e Anteriores e não permite escolher data. Produção tem setas,
calendário e período; Relatórios têm período. A proposta é um componente único nas três telas:

- setas para o dia ou período vizinho, e um botão que abre o calendário;
- no calendário, um toque escolhe um dia e um segundo toque fecha um período;
- atalhos: Esta semana, Semana que vem, Semana passada, Este mês, Mês passado e Todas;
- em Pedidos, também Próximos (padrão), Hoje, Amanhã e Passados;
- ao buscar um nome ou número, o resultado oferece **Buscar em todas as datas**, para pedido antigo não
  sumir por causa do padrão "De hoje em diante";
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
| Busca por nome em Produtos                             | Falta; `FiltroProdutosDto` só tem `ativo`                                   |
| Mistos sem sabor no Início                             | Falta em `GET /painel`                                                      |
| Próxima produção além de seis dias                     | Falta; `DIAS_A_FRENTE` é 6                                                  |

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
  nova: o agendador só resume o próprio dia. Cada envio pode ser uma regra própria, com um campo de
  antecedência (0 ou 1 dia). Assim a chave atual, que já usa a regra, não confunde os dois.
- Encomenda para amanhã que entrar depois da lista da véspera sai como complemento. `avaliarJanelaResumo` e
  `EnfileiradorNotificacoesService` precisam considerar a antecedência.
- A lista pode levar todas as encomendas ou só as que têm assados, e mostra "N mistos a definir". O aviso
  de encomenda nova usa a mesma escolha e o mesmo ajuste de nome do cliente.
- Pedido só com misto a definir precisa passar em `encomendaCorrespondeARegra` e em
  `carregarPedidosParaResumo`, que hoje descartam pedido sem itens.
- O que falta definir e o nome do cliente entram no hash **e** em `mudancaRelevanteParaRegra`. Sem isso, a
  mudança não gera aviso. Na regra só de assados, mudar só o que falta definir não avisa.
- Escolher sabores um por um não pode encher o grupo. Mudança de sabor espera 60 segundos sem novas
  mudanças, e encomenda que nasce com misto a definir espera o mesmo tempo antes do primeiro aviso.
- Código do grupo (JID), espera em segundos, janela de recuperação e modalidades ficam com o valor
  padrão, fora da tela. Envios incertos só aparecem quando houver algum.
- Prévia, teste, pausa e histórico continuam. No histórico dá para ver o texto, copiar, reenviar e marcar
  como entregue. Se o aparelho cair, a tela mostra "Desconectado" e o caminho para conectar de novo.

**Nome do cliente no grupo.** O dono autorizou. O ADR 0019 exclui dados pessoais da projeção e precisa
ser revisto para aceitar só o nome, com a opção de desligar na tela. Trocar o cliente do pedido passa
a mudar o hash e gerar correção. Telefone, endereço e valores continuam fora do bot.

## Ordem sugerida

1. Misto (feito). Mensagem do WhatsApp e saída de Planilha e Imprimir.
2. Filtro de data e as telas de Pedidos, Início, Produção, Relatórios e Produtos. Novo pedido em uma
   tela depende dos PRs 13 e 14.
3. Bot: PRs 15 e 16 com o misto, a véspera, a tela simples, a instalação e o teste em grupo separado.

A migration do misto é a `1791700000000`, depois das `1791500000000` e `1791600000000` dos PRs 14 e 15.

## Decisões do dono

- **Nome do cliente no grupo do bot:** pode aparecer.
- **Quando a lista sai:** sem limitação. A tela permite véspera, próprio dia ou os dois.
- **Preço do misto:** cada salgado custa o preço dele. Misto não tem preço próprio.

## Revisão do Antigravity

A revisão foi feita sobre a primeira versão, em que o misto era um produto de preço fixo. Os
pontos que mudam a proposta foram conferidos no código.

**Entrou:** total em caixa, Semana passada, linha do misto no Dia a dia, número dos pedidos em Por salgado,
quantidade de pedidos e lista completa em Mais vendidos, "Falta receber" em Vendas, endereço do cadastro no
pedido, busca em todas as datas, histórico do bot, complemento da véspera, espera entre sabores, busca de
produtos na API e o teste com misto vazio.

**Não entrou:**

| Sugestão                                                            | Motivo                                                                                           |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Bloquear bacalhau e outros salgados mais caros (`permitidoNoMisto`) | Contraria o dono: qualquer salgado entra, pelo preço dele                                        |
| Misto como produto composto, com preço pronto e congelado           | Misto não tem preço. Sem isso, `produtor_id` e `preparo` seguem `NOT NULL` e o catálogo não muda |
| Tabela de composição e rateio do valor entre sabores                | Cada sabor é um item com o próprio valor; não há o que ratear                                    |
| Definir sabores em pedido concluído                                 | O argumento era que o total não muda, e agora muda. Os sabores são definidos antes de concluir   |
| Aviso repetido quando muda só um frito em regra só de assados       | Já tratado: `mudancaRelevanteParaRegra` compara apenas os itens do filtro                        |

**Falta revisar no modelo novo:**

1. Quantidade de misto no pedido e sabores como itens comuns ligados a ela.
2. Confirmar, concluir e calcular o pagamento com misto ainda sem preço.
3. Sinal e desconto registrados antes dos sabores.
