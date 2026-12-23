# ADR 0020 — Salgado misto com sabores definidos depois

## Contexto

O cliente pede "300 mistos" e escolhe os sabores depois, aos poucos. Misto pode
ser qualquer salgado do catálogo e não tem preço: em 100 mistos com 20 bolinhas
de bacalhau, as 20 custam o preço do bacalhau e as outras 80, o do outro
salgado. Um produto "misto" com preço próprio erraria a conta.

## Decisão

- **Quantidade no pedido, sabores nos itens.** `pedidos.unidades_misto` guarda
  quantos mistos o cliente quer. Cada sabor é um item comum, com o próprio
  preço, preparo e produtor, marcado com `itens_pedido.do_misto`. Um pedido tem
  no máximo um misto, então não é preciso uma tabela para ele.
- **O que falta é calculado**, nunca gravado: a quantidade do misto menos as
  unidades dos itens marcados. Definir mais do que o misto é recusado
  (`MISTO_EXCEDIDO`), assim como diminuir o misto abaixo do que já tem sabor.
- **Nenhum valor é estimado.** Enquanto falta sabor, a tela mostra "total até
  agora" e quantos mistos ainda estão sem preço.
- **Confirmar** aceita pedido só com misto. **Concluir** exige todos os sabores
  (`MISTO_A_DEFINIR`), para o que foi entregue ter preço e produtor.
- **Sinal.** Com misto pendente, PIX e dinheiro podem passar do total até agora,
  e o pedido nunca aparece como pago. Fiado não pode, porque é uma dívida de
  valor conhecido. Pagamento e desconto maiores que o total só são cobrados na
  conclusão.
- **Relatórios avisam.** Eles partem dos itens, então um pedido só com misto
  sumiria sem erro. Produção, painel, acerto e relatórios levam
  `mistoADefinir`. As unidades pendentes contam no total do dia, sem preparo nem
  produtor, e ficam fora dos valores.

## Consequências

- Catálogo, preços e a parte de cada produtor não mudam: o sabor é um item.
- Um total de produção pode ser maior que a soma dos produtores; a diferença são
  os mistos sem sabor, que aparecem em linha própria.
- Quem deu um sinal maior que o total final precisa que o pagamento seja
  estornado e lançado de novo antes de concluir; a tela diz a diferença.
