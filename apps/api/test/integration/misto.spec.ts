import type { NestExpressApplication } from '@nestjs/platform-express';
import { DataSource } from 'typeorm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { LogAuditoria } from '../../src/auditoria/log-auditoria.entity.js';
import { type Cenario, montarCenario, type Ref } from './helpers/cenario.js';
import { limparBanco } from './helpers/database.js';
import {
  type ClienteHttp,
  clienteAutenticado,
  dadosDe,
  erroDe,
  metaDe,
  resumoDe,
} from './helpers/http.js';
import { createTestApp } from './helpers/test-app.js';

const DIA = '2026-10-02';

interface Pedido {
  id: string;
  numero: number;
  status: string;
  statusPagamento: string;
  resumo: { totalCentavos: number; saldoDevedorCentavos: number };
  misto: { unidades: number; definidas: number; aDefinir: number } | null;
  itens: { id: string; doMisto: boolean; precoUnitarioCentavos: number }[];
  pagamentos: { id: string }[];
}

interface MistoADefinir {
  unidades: number;
  pedidos: { id: string; numero: number; unidades: number }[];
}

describe('salgado misto', () => {
  let app: NestExpressApplication;
  let api: ClienteHttp;
  let cenario: Cenario;
  let bacalhau: Ref;

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    await limparBanco(app);
    api = await clienteAutenticado(app);
    cenario = await montarCenario(api);
    bacalhau = dadosDe<Ref>(
      await api
        .post('/produtos', { nome: 'Bolinho de bacalhau', produtorPadraoId: cenario.celia.id })
        .expect(201),
    );
    await api
      .post(`/produtos/${bacalhau.id}/precos`, {
        preparo: 'FRITO',
        unidadeVenda: 'CENTO',
        precoCentavos: 22000,
      })
      .expect(201);
  });

  afterAll(async () => {
    await app.close();
  });

  async function novoPedido(dados: object = {}): Promise<Pedido> {
    return dadosDe<Pedido>(
      await api
        .post('/pedidos', {
          clienteId: cenario.ana.id,
          tipoEntrega: 'RETIRADA',
          dataEntrega: DIA,
          ...dados,
        })
        .expect(201),
    );
  }

  function adicionar(pedido: Pedido, produto: Ref, unidades: number, dados: object = {}) {
    return api.post(`/pedidos/${pedido.id}/itens`, {
      produtoId: produto.id,
      preparo: 'FRITO',
      unidadeVenda: 'CENTO',
      quantidade: unidades / 100,
      doMisto: true,
      ...dados,
    });
  }

  const mudarStatus = (pedido: Pedido, status: string) =>
    api.patch(`/pedidos/${pedido.id}/status`, { status });
  const pagar = (pedido: Pedido, forma: string, valorCentavos: number) =>
    api.post(`/pedidos/${pedido.id}/pagamentos`, { forma, valorCentavos });

  it('cada sabor entra pelo próprio preço e desconta do que falta', async () => {
    const pedido = await novoPedido({ unidadesMisto: 100 });
    expect(pedido).toMatchObject({
      misto: { unidades: 100, definidas: 0, aDefinir: 100 },
      resumo: { totalCentavos: 0 },
      itens: [],
    });

    const parcial = dadosDe<Pedido>(await adicionar(pedido, bacalhau, 20).expect(201));
    expect(parcial.misto).toEqual({ unidades: 100, definidas: 20, aDefinir: 80 });
    expect(parcial.resumo.totalCentavos).toBe(4400);

    const pronto = dadosDe<Pedido>(await adicionar(pedido, cenario.kibe, 80).expect(201));
    expect(pronto.misto).toEqual({ unidades: 100, definidas: 100, aDefinir: 0 });
    // 20 de bacalhau a R$ 220,00 o cento e 80 kibes a R$ 90,00 o cento.
    expect(pronto.resumo.totalCentavos).toBe(4400 + 7200);
    expect(pronto.itens.map((item) => [item.doMisto, item.precoUnitarioCentavos])).toEqual([
      [true, 22000],
      [true, 9000],
    ]);
  });

  it('os sabores não passam do misto, e um item comum não desconta dele', async () => {
    const pedido = await novoPedido({ unidadesMisto: 100 });
    const comItem = dadosDe<Pedido>(
      await adicionar(pedido, cenario.coxinha, 200, { doMisto: false }).expect(201),
    );
    expect(comItem.misto?.aDefinir).toBe(100);

    const { itens } = dadosDe<Pedido>(await adicionar(pedido, cenario.kibe, 60).expect(201));
    const demais = await adicionar(pedido, bacalhau, 50);
    const kibe = itens.find((item) => item.doMisto);
    const aumento = await api.patch(`/pedidos/${pedido.id}/itens/${kibe?.id ?? ''}`, {
      quantidade: 1.2,
    });
    const reducao = await api.patch(`/pedidos/${pedido.id}`, { unidadesMisto: 50 });
    const remocao = await api.patch(`/pedidos/${pedido.id}`, { unidadesMisto: null });

    for (const resposta of [demais, aumento, reducao, remocao]) {
      expect(resposta.status).toBe(422);
      expect(erroDe(resposta).code).toBe('MISTO_EXCEDIDO');
    }
    const atual = dadosDe<Pedido>(await api.get(`/pedidos/${pedido.id}`).expect(200));
    expect(atual.misto).toEqual({ unidades: 100, definidas: 60, aDefinir: 40 });

    await api.delete(`/pedidos/${pedido.id}/itens/${kibe?.id ?? ''}`).expect(200);
    const semMisto = dadosDe<Pedido>(
      await api.patch(`/pedidos/${pedido.id}`, { unidadesMisto: null }).expect(200),
    );
    expect(semMisto.misto).toBeNull();
  });

  it('recusa sabor em pedido sem misto e quantidade inválida', async () => {
    const pedido = await novoPedido();
    expect(erroDe(await adicionar(pedido, cenario.kibe, 20)).code).toBe('PEDIDO_SEM_MISTO');
    for (const unidadesMisto of [0, 1.5, 100_001]) {
      await api.patch(`/pedidos/${pedido.id}`, { unidadesMisto }).expect(400);
    }
  });

  it('dois sabores ao mesmo tempo não passam da quantidade combinada', async () => {
    const pedido = await novoPedido({ unidadesMisto: 100 });
    const respostas = await Promise.all([
      adicionar(pedido, cenario.kibe, 60),
      adicionar(pedido, bacalhau, 60),
    ]);
    expect(respostas.map((resposta) => resposta.status).toSorted()).toEqual([201, 422]);
  });

  it('confirma sem sabores, aceita sinal e só conclui com tudo definido', async () => {
    const pedido = await novoPedido({ unidadesMisto: 100 });
    await mudarStatus(pedido, 'CONFIRMADO').expect(200);

    const fiado = await pagar(pedido, 'FIADO', 1000);
    expect(erroDe(fiado).code).toBe('PAGAMENTO_ACIMA_DO_SALDO');
    const comSinal = dadosDe<Pedido>(await pagar(pedido, 'PIX', 10000).expect(201));
    expect(comSinal.statusPagamento).toBe('PARCIAL');

    const vazio = await api.patch(`/pedidos/${pedido.id}`, { unidadesMisto: null });
    expect(erroDe(vazio).code).toBe('PEDIDO_SEM_ITENS');
    const cedo = await mudarStatus(pedido, 'CONCLUIDO');
    expect(erroDe(cedo).code).toBe('MISTO_A_DEFINIR');

    // 100 kibes custam R$ 90,00: o sinal de R$ 100,00 passou do total.
    const definido = dadosDe<Pedido>(await adicionar(pedido, cenario.kibe, 100).expect(201));
    const acima = await mudarStatus(pedido, 'CONCLUIDO');
    expect(erroDe(acima).code).toBe('TOTAL_MENOR_QUE_PAGO');
    expect(erroDe(await pagar(pedido, 'PIX', 1)).code).toBe('PAGAMENTO_ACIMA_DO_SALDO');

    const sinal = definido.pagamentos[0]?.id ?? '';
    await api.delete(`/pedidos/${pedido.id}/pagamentos/${sinal}`).expect(200);
    await pagar(pedido, 'PIX', 9000).expect(201);
    const concluido = dadosDe<Pedido>(await mudarStatus(pedido, 'CONCLUIDO').expect(200));
    expect(concluido).toMatchObject({ status: 'CONCLUIDO', statusPagamento: 'PAGO' });
  });

  it('registra a quantidade do misto na auditoria', async () => {
    const pedido = await novoPedido({ unidadesMisto: 100 });
    await api.patch(`/pedidos/${pedido.id}`, { unidadesMisto: 300 }).expect(200);

    const logs = await app
      .get(DataSource)
      .getRepository(LogAuditoria)
      .find({ where: { entidadeId: pedido.id }, order: { id: 'ASC' } });
    const alteracao = logs.find((log) => log.acao === 'ATUALIZACAO');
    expect(JSON.stringify(alteracao)).toContain('300');
  });

  // O risco do misto: os relatórios partem dos itens, e um pedido ainda sem
  // sabor não tem nenhum. Ele precisa aparecer em todos, sem valor inventado.
  it('misto parcial e misto vazio aparecem em todas as consultas', async () => {
    const parcial = await novoPedido({
      unidadesMisto: 100,
      descontoCentavos: 50000,
      horarioEntrega: '15:00',
    });
    await adicionar(parcial, cenario.coxinha, 100, { doMisto: false }).expect(201);
    await adicionar(parcial, bacalhau, 20).expect(201);
    const vazio = await novoPedido({ unidadesMisto: 300, horarioEntrega: '09:00' });
    const rascunho = await novoPedido({ unidadesMisto: 50 });
    const comum = await novoPedido();
    await adicionar(comum, cenario.kibe, 100, { doMisto: false }).expect(201);
    for (const pedido of [parcial, vazio, comum]) {
      await mudarStatus(pedido, 'CONFIRMADO').expect(200);
    }
    await pagar(vazio, 'PIX', 7000).expect(201);

    const aDefinir: MistoADefinir = {
      unidades: 380,
      pedidos: [
        { id: parcial.id, numero: parcial.numero, unidades: 80 },
        { id: vazio.id, numero: vazio.numero, unidades: 300 },
      ],
    };

    const lista = await api.get('/pedidos?mistoADefinir=true').expect(200);
    expect(metaDe(lista)?.total).toBe(3);
    expect(
      dadosDe<{ numero: number; mistoADefinir: number }[]>(lista)
        .map((pedido) => [pedido.numero, pedido.mistoADefinir])
        .toSorted(([a], [b]) => Number(a) - Number(b)),
    ).toEqual([
      [parcial.numero, 80],
      [vazio.numero, 300],
      [rascunho.numero, 50],
    ]);

    const producao = dadosDe<{
      quantidadePedidos: number;
      unidades: number;
      mistoADefinir: MistoADefinir;
      faixas: { horario: string | null; unidades: number }[];
    }>(await api.get(`/relatorios/producao-do-dia?data=${DIA}`).expect(200));
    expect(producao).toMatchObject({
      quantidadePedidos: 3,
      unidades: 600,
      mistoADefinir: aDefinir,
      faixas: [
        { horario: '09:00', unidades: 300 },
        { horario: '15:00', unidades: 200 },
        { horario: null, unidades: 100 },
      ],
    });

    const semana = dadosDe<{ dias: object[] }>(
      await api.get(`/relatorios/producao-por-dia?de=${DIA}&ate=${DIA}`).expect(200),
    );
    expect(semana.dias).toMatchObject([
      { quantidadePedidos: 3, unidades: 600, mistoADefinir: aDefinir },
    ]);
    const soDaCelia = dadosDe<{ dias: object[] }>(
      await api
        .get(`/relatorios/producao-por-dia?de=${DIA}&ate=${DIA}&produtorId=${cenario.celia.id}`)
        .expect(200),
    );
    expect(soDaCelia.dias).toMatchObject([{ unidades: 120, mistoADefinir: { unidades: 0 } }]);

    // O desconto do parcial passa dos itens: ele vale zero, nunca negativo.
    expect(dadosDe(await api.get(`/relatorios/acerto?data=${DIA}`).expect(200))).toMatchObject({
      quantidadePedidos: 3,
      unidades: 220,
      valorMovimentadoCentavos: 9000,
      caixa: { totalCentavos: 7000 },
      mistoADefinir: aDefinir,
    });

    expect(
      dadosDe(await api.get(`/relatorios/faturamento?de=${DIA}&ate=${DIA}`).expect(200)),
    ).toMatchObject({
      quantidadePedidos: 3,
      unidades: 220,
      faturamentoCentavos: 9000,
      recebidoCentavos: 7000,
      aReceberCentavos: 9000,
      mistoADefinir: 380,
    });

    const porProdutor = await api.get(`/relatorios/producao?de=${DIA}&ate=${DIA}`).expect(200);
    expect(resumoDe(porProdutor)).toMatchObject({ mistoADefinir: 380 });
    const vendidos = await api.get(`/relatorios/itens-vendidos?de=${DIA}&ate=${DIA}`).expect(200);
    expect(resumoDe(vendidos)).toMatchObject({ unidades: 220, mistoADefinir: 380 });
    await api.get('/relatorios/fiados').expect(200);
    await api.get(`/clientes/${cenario.ana.id}`).expect(200);

    const painel = dadosDe<{
      hoje: { quantidadePedidos: number; unidades: number; aEntregar: { numero: number }[] };
      proximosDias: { unidades: number }[];
      familia: { mistoADefinir: MistoADefinir };
    }>(await api.get(`/painel?data=${DIA}`).expect(200));
    expect(painel.hoje).toMatchObject({ quantidadePedidos: 3, unidades: 600 });
    expect(painel.hoje.aEntregar.map((pedido) => pedido.numero)).toEqual([
      vazio.numero,
      parcial.numero,
      comum.numero,
    ]);
    expect(painel.familia.mistoADefinir).toEqual(aDefinir);
  });
});
