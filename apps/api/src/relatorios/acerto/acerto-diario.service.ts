import { Injectable } from '@nestjs/common';
import { DataSource, In } from 'typeorm';

import { type Centavos, decimalParaCentavos } from '../../common/utils/dinheiro.js';
import { STATUS_EM_VIGOR } from '../../pedidos/dominio/enums.js';
import { ItemPedido } from '../../pedidos/itens/item-pedido.entity.js';
import { Pagamento } from '../../pedidos/pagamentos/pagamento.entity.js';
import type { Preparo, UnidadeVenda } from '../../produtos/preco-produto.entity.js';
import { MistosADefinirService } from '../misto/mistos-a-definir.service.js';
import {
  type AcertoDiario,
  calcularAcerto,
  type ItemDoAcerto,
  type PagamentosDoPedido,
} from './acerto-diario.js';

interface ItemCru {
  data: string;
  pedidoId: string;
  numero: number;
  desconto: string;
  produtoId: string;
  produtoNome: string;
  produtorId: string;
  produtorNome: string;
  preparo: Preparo;
  unidadeVenda: UnidadeVenda;
  quantidade: string;
  precoUnitario: string;
}

interface PagamentosCrus {
  pedidoId: string;
  pix: string;
  dinheiro: string;
  fiado: string;
}

@Injectable()
export class AcertoDiarioService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly mistos: MistosADefinirService,
  ) {}

  /**
   * Pedidos confirmados e concluídos com entrega na data, com os pagamentos
   * que tiverem, registrados em qualquer dia (decisão D2). Os valores chegam
   * do banco como texto e viram centavos antes de qualquer conta.
   */
  async daData(data: string): Promise<AcertoDiario> {
    return (await this.porDia(data, data)).get(data) ?? calcularAcerto([], []);
  }

  /**
   * Acerto de cada dia do intervalo, com as mesmas regras de daData, em três
   * consultas. Cada dia é calculado à parte.
   * Dias sem pedidos ficam fora do mapa.
   */
  async porDia(de: string, ate: string): Promise<Map<string, AcertoDiario>> {
    const [itens, mistos] = await Promise.all([
      this.itens('pedido.dataEntrega BETWEEN :de AND :ate', { de, ate }),
      this.mistos.noIntervalo(de, ate),
    ]);

    const pedidoIds = [
      ...new Set([...itens.map((item) => item.pedidoId), ...mistos.map((misto) => misto.id)]),
    ];
    const pagamentos =
      pedidoIds.length === 0
        ? []
        : await this.dataSource
            .createQueryBuilder(Pagamento, 'pagamento')
            .select('pagamento.pedidoId', 'pedidoId')
            .addSelect(
              "COALESCE(SUM(pagamento.valor) FILTER (WHERE pagamento.forma = 'PIX'), 0)",
              'pix',
            )
            .addSelect(
              "COALESCE(SUM(pagamento.valor) FILTER (WHERE pagamento.forma = 'DINHEIRO'), 0)",
              'dinheiro',
            )
            .addSelect(
              "COALESCE(SUM(pagamento.valor) FILTER (WHERE pagamento.forma = 'FIADO'), 0)",
              'fiado',
            )
            .where({ pedidoId: In(pedidoIds) })
            .andWhere('pagamento.estornadoEm IS NULL')
            .groupBy('pagamento.pedidoId')
            .getRawMany<PagamentosCrus>();

    const somas = pagamentos.map(paraPagamentos);
    const porData = Map.groupBy(itens, (item) => item.data);
    const mistosPorData = Map.groupBy(mistos, (misto) => misto.data);
    return new Map(
      [...new Set([...porData.keys(), ...mistosPorData.keys()])].map((data) => [
        data,
        calcularAcerto(
          (porData.get(data) ?? []).map(paraItemDoAcerto),
          somas,
          mistosPorData.get(data),
        ),
      ]),
    );
  }

  /**
   * Quanto cada produtor tem a receber no período: os salgados que fez, com a
   * parte dos descontos de cada pedido, fiado incluído. É a mesma conta do
   * acerto, então a soma dos dias fecha com o período.
   */
  async aReceberNoPeriodo(de: string, ate: string): Promise<Map<string, Centavos>> {
    const itens = await this.itens('pedido.dataEntrega BETWEEN :de AND :ate', { de, ate });
    return new Map(
      calcularAcerto(itens.map(paraItemDoAcerto), []).produtores.map((parte) => [
        parte.produtor.id,
        parte.valorProduzido,
      ]),
    );
  }

  private itens(filtro: string, parametros: Record<string, string>): Promise<ItemCru[]> {
    return (
      this.dataSource
        .createQueryBuilder(ItemPedido, 'item')
        .innerJoin('item.pedido', 'pedido')
        .innerJoin('item.produto', 'produto')
        .innerJoin('item.produtor', 'produtor')
        .select("to_char(pedido.dataEntrega, 'YYYY-MM-DD')", 'data')
        .addSelect('pedido.id', 'pedidoId')
        .addSelect('pedido.numero', 'numero')
        .addSelect('pedido.desconto', 'desconto')
        .addSelect('produto.id', 'produtoId')
        .addSelect('produto.nome', 'produtoNome')
        .addSelect('produtor.id', 'produtorId')
        .addSelect('produtor.nome', 'produtorNome')
        .addSelect('item.preparo', 'preparo')
        .addSelect('item.unidadeVenda', 'unidadeVenda')
        .addSelect('item.quantidade', 'quantidade')
        .addSelect('item.precoUnitario', 'precoUnitario')
        .where(filtro, parametros)
        .andWhere('pedido.status IN (:...status)', { status: STATUS_EM_VIGOR })
        // Ordem estável: o desempate do rateio do desconto não pode variar.
        .orderBy('pedido.numero', 'ASC')
        .addOrderBy('item.criadoEm', 'ASC')
        .addOrderBy('item.id', 'ASC')
        .getRawMany<ItemCru>()
    );
  }
}

function paraItemDoAcerto(item: ItemCru): ItemDoAcerto {
  return {
    pedidoId: item.pedidoId,
    numero: item.numero,
    descontoDoPedido: decimalParaCentavos(item.desconto),
    produto: { id: item.produtoId, nome: item.produtoNome },
    produtor: { id: item.produtorId, nome: item.produtorNome },
    preparo: item.preparo,
    unidadeVenda: item.unidadeVenda,
    quantidade: Number(item.quantidade),
    precoUnitario: decimalParaCentavos(item.precoUnitario),
  };
}

function paraPagamentos(soma: PagamentosCrus): PagamentosDoPedido {
  return {
    pedidoId: soma.pedidoId,
    pix: decimalParaCentavos(soma.pix),
    dinheiro: decimalParaCentavos(soma.dinheiro),
    fiado: decimalParaCentavos(soma.fiado),
  };
}
