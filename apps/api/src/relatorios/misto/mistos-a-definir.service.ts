import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';

import {
  STATUS_EM_VIGOR,
  type StatusPedido,
  type TipoEntrega,
} from '../../pedidos/dominio/enums.js';
import { mistoADefinirEmSql } from '../../pedidos/dominio/misto.js';
import { Pedido } from '../../pedidos/pedido.entity.js';

/** Pedido em vigor com salgados mistos ainda sem sabor, e portanto sem produtor nem preço. */
export interface PedidoComMistoADefinir {
  /** AAAA-MM-DD */
  data: string;
  id: string;
  numero: number;
  status: StatusPedido;
  /** HH:MM, ou null quando o cliente não marcou horário. */
  horario: string | null;
  tipoEntrega: TipoEntrega;
  observacao: string | null;
  enderecoEntrega: string | null;
  cliente: { id: string; nome: string };
  aDefinir: number;
}

type LinhaCrua = Omit<PedidoComMistoADefinir, 'cliente'> & {
  clienteId: string;
  clienteNome: string;
};

/**
 * Os relatórios partem dos itens, e um pedido só com misto ainda não tem
 * nenhum. Esta consulta traz o que falta para ele não sumir de lá.
 */
@Injectable()
export class MistosADefinirService {
  constructor(private readonly dataSource: DataSource) {}

  async noIntervalo(de: string, ate: string): Promise<PedidoComMistoADefinir[]> {
    const linhas = await this.dataSource
      .createQueryBuilder(Pedido, 'pedido')
      .innerJoin('pedido.cliente', 'cliente')
      .select("to_char(pedido.dataEntrega, 'YYYY-MM-DD')", 'data')
      .addSelect('pedido.id', 'id')
      .addSelect('pedido.numero', 'numero')
      .addSelect('pedido.status', 'status')
      .addSelect("to_char(pedido.horarioEntrega, 'HH24:MI')", 'horario')
      .addSelect('pedido.tipoEntrega', 'tipoEntrega')
      .addSelect('pedido.observacao', 'observacao')
      .addSelect('pedido.enderecoEntrega', 'enderecoEntrega')
      .addSelect('cliente.id', 'clienteId')
      .addSelect('cliente.nome', 'clienteNome')
      .addSelect(mistoADefinirEmSql('pedido'), 'aDefinir')
      .where('pedido.dataEntrega BETWEEN :de AND :ate', { de, ate })
      .andWhere('pedido.status IN (:...status)', { status: STATUS_EM_VIGOR })
      .andWhere('pedido.unidadesMisto IS NOT NULL')
      .orderBy('pedido.dataEntrega', 'ASC')
      .addOrderBy('pedido.numero', 'ASC')
      .getRawMany<LinhaCrua>();
    return linhas
      .filter((linha) => linha.aDefinir > 0)
      .map(({ clienteId, clienteNome, ...pedido }) => ({
        ...pedido,
        cliente: { id: clienteId, nome: clienteNome },
      }));
  }
}
