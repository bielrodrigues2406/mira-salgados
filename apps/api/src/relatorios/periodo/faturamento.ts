import { type Centavos, centavos, somar } from '../../common/utils/dinheiro.js';

export interface DiaDeFaturamento {
  /** AAAA-MM-DD */
  data: string;
  quantidadePedidos: number;
  unidades: number;
  /** Itens menos descontos. */
  faturamento: Centavos;
  descontos: Centavos;
  /** DINHEIRO e PIX. */
  recebido: Centavos;
  fiado: Centavos;
  /** O que falta receber, pedido a pedido: um sinal maior que o total não abate os outros. */
  aReceber: Centavos;
  /** Mistos sem sabor, fora das unidades e dos valores. */
  mistoADefinir: number;
}

export interface Faturamento {
  quantidadePedidos: number;
  unidades: number;
  faturamento: Centavos;
  descontos: Centavos;
  recebido: Centavos;
  fiado: Centavos;
  /** Faturado e ainda não recebido em dinheiro ou PIX, fiado incluído (D1). */
  aReceber: Centavos;
  /** Faturamento por pedido, arredondado ao centavo. */
  ticketMedio: Centavos;
  mistoADefinir: number;
  /** Só os dias com pedidos, em ordem de data. */
  porDia: DiaDeFaturamento[];
}

export function resumirFaturamento(dias: readonly DiaDeFaturamento[]): Faturamento {
  const quantidadePedidos = dias.reduce((total, dia) => total + dia.quantidadePedidos, 0);
  const faturamento = somar(...dias.map((dia) => dia.faturamento));
  return {
    quantidadePedidos,
    unidades: dias.reduce((total, dia) => total + dia.unidades, 0),
    faturamento,
    descontos: somar(...dias.map((dia) => dia.descontos)),
    recebido: somar(...dias.map((dia) => dia.recebido)),
    fiado: somar(...dias.map((dia) => dia.fiado)),
    aReceber: somar(...dias.map((dia) => dia.aReceber)),
    ticketMedio: centavos(
      quantidadePedidos === 0 ? 0 : Math.round(faturamento / quantidadePedidos),
    ),
    mistoADefinir: dias.reduce((total, dia) => total + dia.mistoADefinir, 0),
    porDia: [...dias],
  };
}
