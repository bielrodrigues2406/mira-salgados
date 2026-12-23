# Telas novas

Protótipo das telas da [proposta de misto, filtros e telas](../../docs/proposta-misto-filtros-e-telas.md).
São 24 telas de celular (390 px de largura). Clientes, telefones, endereços e valores são de exemplo.

- `imagens/`: cada tela pronta em PNG, com o dobro da resolução.
- `project/`: a mesma tela em HTML, com estilos embutidos. Abre direto no navegador; o
  `support.js` citado no arquivo é do editor de design e não faz falta para ver a tela.
- `project/canvas.json`: ordem e agrupamento das telas no editor.

| Grupo     | Telas                                                                                         |
| --------- | --------------------------------------------------------------------------------------------- |
| Pedidos   | `Pedidos`, `Datas`, `Filtros`, `PedidosFiltrados`, `NovoPedido`                               |
| Início    | `Inicio`, `InicioFolga`                                                                       |
| Misto     | `Main` (300 a definir), `AdicionarSalgado`, `PedidoParcial`, `PedidoPronto`                   |
| Produção  | `Producao`, `ProducaoSalgado`, `ProducaoPessoa`, `ProducaoPeriodo`, `Enviar`, `EnviarAssados` |
| Relatório | `Relatorios`, `Vendas`                                                                        |
| Produtos  | `Produtos`, `Produto`                                                                         |
| Bot       | `BotConectar`, `BotPronto`, `BotLista`                                                        |

O protótipo anterior, que deu origem ao sistema no ar, continua em [`design/canvas`](../canvas).
