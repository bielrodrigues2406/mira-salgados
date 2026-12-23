import { describe, expect, it } from 'vitest';

import { resumirMisto } from './misto.js';

describe('salgado misto', () => {
  it('pedido sem misto não tem nada a definir', () => {
    expect(resumirMisto(null, [{ doMisto: false, unidadeVenda: 'CENTO', quantidade: 2 }])).toBe(
      null,
    );
  });

  it('desconta só os sabores do misto, em centos ou unidades', () => {
    const itens = [
      { doMisto: true, unidadeVenda: 'CENTO', quantidade: 0.2 },
      { doMisto: true, unidadeVenda: 'UNIDADE', quantidade: 80 },
      { doMisto: false, unidadeVenda: 'CENTO', quantidade: 3 },
    ] as const;

    expect(resumirMisto(300, itens)).toEqual({ unidades: 300, definidas: 100, aDefinir: 200 });
  });

  it('sem nenhum sabor, falta a quantidade toda', () => {
    expect(resumirMisto(300, [])).toEqual({ unidades: 300, definidas: 0, aDefinir: 300 });
  });
});
