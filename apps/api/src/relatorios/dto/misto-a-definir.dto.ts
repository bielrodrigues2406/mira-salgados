import type { MistoADefinir } from '../misto/misto-a-definir.js';

export class MistoADefinirDto {
  unidades: number;
  pedidos: { id: string; numero: number; unidades: number }[];

  static de(misto: MistoADefinir): MistoADefinirDto {
    return Object.assign(new MistoADefinirDto(), {
      unidades: misto.unidades,
      pedidos: misto.pedidos.map(({ id, numero, unidades }) => ({ id, numero, unidades })),
    });
  }
}
