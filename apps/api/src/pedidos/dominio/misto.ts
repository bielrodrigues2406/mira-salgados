import type { UnidadeVenda } from '../../produtos/preco-produto.entity.js';

export const UNIDADES_POR_CENTO = 100;

export function unidadesDe(unidadeVenda: UnidadeVenda, quantidade: number): number {
  return unidadeVenda === 'CENTO' ? Math.round(quantidade * UNIDADES_POR_CENTO) : quantidade;
}

export interface ItemParaMisto {
  doMisto: boolean;
  unidadeVenda: UnidadeVenda;
  quantidade: number;
}

/** Salgados mistos de um pedido: quantos são e quantos já têm sabor. */
export interface Misto {
  unidades: number;
  definidas: number;
  aDefinir: number;
}

export function unidadesDefinidas(itens: readonly ItemParaMisto[]): number {
  return itens
    .filter((item) => item.doMisto)
    .reduce((soma, item) => soma + unidadesDe(item.unidadeVenda, item.quantidade), 0);
}

/**
 * O misto não tem preço: é uma quantidade preenchida com qualquer salgado, e
 * cada um entra como item comum, pelo próprio preço (ADR 0020).
 */
export function resumirMisto(
  unidadesMisto: number | null,
  itens: readonly ItemParaMisto[],
): Misto | null {
  if (unidadesMisto === null) return null;
  const definidas = unidadesDefinidas(itens);
  return { unidades: unidadesMisto, definidas, aDefinir: unidadesMisto - definidas };
}

/** Salgados do misto ainda sem sabor, em SQL; `pedido` é o apelido da tabela de pedidos. */
export function mistoADefinirEmSql(pedido: string): string {
  return `(COALESCE(${pedido}.unidades_misto, 0) - COALESCE((
    SELECT SUM(CASE WHEN m.unidade_venda = 'CENTO' THEN m.quantidade * ${UNIDADES_POR_CENTO} ELSE m.quantidade END)
      FROM itens_pedido m WHERE m.pedido_id = ${pedido}.id AND m.do_misto), 0))::int`;
}
