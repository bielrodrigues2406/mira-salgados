import type { PedidoComMistoADefinir } from './mistos-a-definir.service.js';

/** Total sem sabor e os pedidos envolvidos, para a tela avisar e levar até eles. */
export interface MistoADefinir {
  unidades: number;
  pedidos: { id: string; numero: number; unidades: number }[];
}

export function resumirADefinir(pedidos: readonly PedidoComMistoADefinir[]): MistoADefinir {
  return {
    unidades: pedidos.reduce((soma, pedido) => soma + pedido.aDefinir, 0),
    pedidos: pedidos.map(({ id, numero, aDefinir }) => ({ id, numero, unidades: aDefinir })),
  };
}
