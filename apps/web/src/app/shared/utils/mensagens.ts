import type { ItemPedido, PedidoDetalhe } from '../../core/models/pedido';
import type { ProducaoDoDia, ProducaoPorDia } from '../../core/models/producao';
import type { Preparo } from '../../core/models/produto';
import type {
  AcertoDiario,
  ClienteComFiado,
  Periodo,
  ProducaoDoProdutor,
} from '../../core/models/relatorios';
import { dataCurta, dataPorExtenso } from './datas';
import { formatarMoeda } from './dinheiro';
import { contagem, listaDePedidos, mistosSemSabor, numero } from './textos';
import { negrito } from './whatsapp';

// Textos prontos para colar ou abrir no WhatsApp. Curtos, em linhas, com
// negrito só nos números que importam: são lidos no celular, de relance.

const PREPARO: Record<Preparo, string> = {
  FRITO: '',
  ASSADO: ' (assado)',
  CONGELADO: ' (congelado)',
};

function salgado(nome: string, preparo: Preparo, unidades: number): string {
  return `• ${numero(unidades)} ${nome}${PREPARO[preparo]}`;
}

/** O que cada produtor faz no dia, por salgado. */
export function mensagemDaProducaoDoDia(data: string, producao: ProducaoDoDia): string {
  const porProdutor = new Map<string, { nome: string; unidades: number; linhas: string[] }>();
  for (const grupo of producao.consolidado) {
    for (const linha of grupo.linhas) {
      const atual = porProdutor.get(linha.produtor.id) ?? {
        nome: linha.produtor.nome,
        unidades: 0,
        linhas: [],
      };
      atual.unidades += linha.unidades;
      atual.linhas.push(salgado(linha.produto.nome, grupo.preparo, linha.unidades));
      porProdutor.set(linha.produtor.id, atual);
    }
  }
  const blocos = [...porProdutor.values()]
    .sort((a, b) => b.unidades - a.unidades)
    .map((carga) =>
      [`${negrito(carga.nome)}: ${numero(carga.unidades)}`, ...carga.linhas].join('\n'),
    );
  const { mistoADefinir } = producao;
  if (mistoADefinir.unidades > 0) {
    const numeros = mistoADefinir.pedidos.map((pedido) => pedido.numero);
    blocos.push(`${mistosSemSabor(mistoADefinir.unidades)} (${listaDePedidos(numeros)})`);
  }
  return [
    negrito(`Produção de ${dataPorExtenso(data).toLowerCase()}`),
    `${contagem(producao.unidades, 'salgado', 'salgados')} em ${contagem(producao.quantidadePedidos, 'encomenda', 'encomendas')}`,
    '',
    blocos.join('\n\n'),
  ].join('\n');
}

/** A semana, dia a dia; com um produtor escolhido, só a parte dele. */
export function mensagemDaSemana(
  producao: ProducaoPorDia,
  produtorId: string | null = null,
): string {
  const dias = producao.dias.flatMap((dia) => {
    const cargas = dia.produtores.filter(
      (carga) => !produtorId || carga.produtor.id === produtorId,
    );
    // Misto sem sabor ainda não é de ninguém: fora da mensagem de um produtor só.
    const mistos = produtorId ? 0 : dia.mistoADefinir.unidades;
    const unidades = cargas.reduce((soma, carga) => soma + carga.unidades, mistos);
    if (unidades === 0) return [];
    const linhas = cargas.flatMap((carga) => [
      ...(produtorId ? [] : [`${carga.produtor.nome}: ${numero(carga.unidades)}`]),
      ...carga.salgados.map((item) => salgado(item.produto.nome, item.preparo, item.unidades)),
    ]);
    if (mistos > 0) linhas.push(`• ${mistosSemSabor(mistos)}`);
    return [[`${negrito(dataCurta(dia.data))}: ${numero(unidades)}`, ...linhas].join('\n')];
  });
  const nome = produtorId
    ? producao.dias
        .flatMap((dia) => dia.produtores)
        .find((carga) => carga.produtor.id === produtorId)?.produtor.nome
    : undefined;
  const titulo = negrito(
    `Produção${nome ? ` de ${nome}` : ''}: ${dataCurta(producao.de)} a ${dataCurta(producao.ate)}`,
  );
  const linhas = [titulo, '', dias.length > 0 ? dias.join('\n\n') : 'Nada marcado.'];
  // Com mais de um dia, o total de cada salgado no período fecha a mensagem.
  if (dias.length > 1)
    linhas.push('', negrito('Total do período'), ...totaisDaSemana(producao, produtorId));
  return linhas.join('\n');
}

function totaisDaSemana(producao: ProducaoPorDia, produtorId: string | null): string[] {
  const mistos = produtorId
    ? 0
    : producao.dias.reduce((soma, dia) => soma + dia.mistoADefinir.unidades, 0);
  const totais = new Map<string, { nome: string; preparo: Preparo; unidades: number }>();
  for (const dia of producao.dias) {
    for (const carga of dia.produtores) {
      if (produtorId && carga.produtor.id !== produtorId) continue;
      for (const item of carga.salgados) {
        const chave = `${item.produto.id}|${item.preparo}`;
        const total = totais.get(chave) ?? {
          nome: item.produto.nome,
          preparo: item.preparo,
          unidades: 0,
        };
        total.unidades += item.unidades;
        totais.set(chave, total);
      }
    }
  }
  return [
    ...[...totais.values()]
      .sort((a, b) => b.unidades - a.unidades)
      .map((total) => salgado(total.nome, total.preparo, total.unidades)),
    ...(mistos > 0 ? [`• ${mistosSemSabor(mistos)}`] : []),
  ];
}

/** O que entrou no dia e o que cada produtor fez (a receber pelo dia). */
export function mensagemDoAcerto(acerto: AcertoDiario): string {
  const linhas = [
    negrito(`Acerto de ${dataPorExtenso(acerto.data).toLowerCase()}`),
    `${contagem(acerto.quantidadePedidos, 'encomenda', 'encomendas')} · ${formatarMoeda(acerto.valorMovimentadoCentavos)}`,
    '',
    `Entrou: ${negrito(formatarMoeda(acerto.caixa.totalCentavos))}`,
    `PIX ${formatarMoeda(acerto.caixa.pixCentavos)} · Dinheiro ${formatarMoeda(acerto.caixa.dinheiroCentavos)}`,
  ];
  if (acerto.fiado.valorCentavos > 0)
    linhas.push(`Fiado: ${formatarMoeda(acerto.fiado.valorCentavos)}`);
  if (acerto.semPagamento.valorCentavos > 0) {
    linhas.push(`Sem pagamento: ${formatarMoeda(acerto.semPagamento.valorCentavos)}`);
  }
  linhas.push('', negrito('Cada um fez'));
  for (const parte of acerto.produtores) {
    linhas.push(
      `${parte.produtor.nome}: ${formatarMoeda(parte.valorProduzidoCentavos)} (${contagem(parte.unidades, 'salgado', 'salgados')})`,
    );
  }
  linhas.push(...foraDaConta(acerto.mistoADefinir.unidades));
  return linhas.join('\n');
}

/** Misto sem sabor não tem preço: a mensagem diz que falta, sem estimar. */
function foraDaConta(mistos: number): string[] {
  return mistos > 0 ? ['', `Fora da conta: ${mistosSemSabor(mistos)}`] : [];
}

/** Quanto cada produtor tem a receber no período, fiado incluído. */
export function mensagemDoAReceber(
  { de, ate }: Periodo,
  producoes: readonly ProducaoDoProdutor[],
  mistosADefinir = 0,
): string {
  const linhas = [negrito(`A receber de ${dataCurta(de)} a ${dataCurta(ate)}`), ''];
  for (const producao of producoes) {
    linhas.push(
      `${producao.produtor.nome}: ${negrito(formatarMoeda(producao.aReceberCentavos))} (${contagem(producao.unidades, 'salgado', 'salgados')})`,
    );
  }
  linhas.push(...foraDaConta(mistosADefinir));
  return linhas.join('\n');
}

/** Lembrete gentil de fiado, para mandar ao cliente. Nome inteiro: o cliente pode ser uma empresa. */
export function mensagemDeCobranca(fiado: ClienteComFiado): string {
  const pedidos = fiado.pedidos.map(
    (pedido) =>
      `• ${dataCurta(pedido.dataEntrega)} (pedido #${String(pedido.numero)}): ${formatarMoeda(pedido.emAbertoCentavos)}`,
  );
  return [
    `Olá, ${fiado.cliente.nome.trim()}! Tudo bem?`,
    `Passando para lembrar do valor em aberto das suas encomendas na Mira Salgados:`,
    '',
    ...pedidos,
    '',
    `Total: ${negrito(formatarMoeda(fiado.emAbertoCentavos))}`,
    '',
    'Pode ser por PIX ou dinheiro. Agradecemos a preferência!',
  ].join('\n');
}

/** "300 mistos" e, embaixo, os sabores já escolhidos e o que falta escolher. */
function linhasDoMisto({ misto, itens }: PedidoDetalhe): string[] {
  if (!misto) return [];
  const sabores = itens.filter((item) => item.doMisto);
  return [
    `• ${contagem(misto.unidades, 'salgado misto', 'salgados mistos')}`,
    ...sabores.map(
      (item) => `   ${numero(unidadesDoItem(item))} ${item.produto.nome}${PREPARO[item.preparo]}`,
    ),
    ...(misto.aDefinir > 0 ? [`   ${numero(misto.aDefinir)} a escolher`] : []),
  ];
}

function unidadesDoItem(item: ItemPedido): number {
  return item.unidadeVenda === 'CENTO' ? Math.round(item.quantidade * 100) : item.quantidade;
}

/** Confirmação para o cliente: itens, quando e quanto. */
export function mensagemDeConfirmacao(pedido: PedidoDetalhe): string {
  const quando = pedido.horarioEntrega
    ? `${dataCurta(pedido.dataEntrega)} às ${pedido.horarioEntrega}`
    : dataCurta(pedido.dataEntrega);
  const itens = pedido.itens
    .filter((item) => !item.doMisto)
    .map(
      (item) =>
        `• ${contagem(unidadesDoItem(item), 'unidade', 'unidades')} de ${item.produto.nome}${PREPARO[item.preparo]}`,
    );
  const aDefinir = pedido.misto?.aDefinir ?? 0;
  const { resumo } = pedido;
  const linhas = [
    `Olá, ${pedido.cliente.nome.trim()}! Seu pedido ${negrito(`#${String(pedido.numero)}`)} na Mira Salgados está anotado:`,
    '',
    ...itens,
    ...linhasDoMisto(pedido),
    '',
    `${pedido.tipoEntrega === 'ENTREGA' ? 'Entrega' : 'Retirada'}: ${negrito(quando)}`,
  ];
  if (pedido.tipoEntrega === 'ENTREGA' && pedido.enderecoEntrega) {
    linhas.push(`Endereço: ${pedido.enderecoEntrega}`);
  }
  if (aDefinir > 0) {
    // Sem preço para o que falta escolher: nada de total fechado nem de "pago".
    if (resumo.totalCentavos > 0)
      linhas.push(`Total até agora: ${negrito(formatarMoeda(resumo.totalCentavos))}`);
    if (resumo.totalPagoCentavos > 0)
      linhas.push(`Já pago: ${formatarMoeda(resumo.totalPagoCentavos)}`);
    linhas.push(
      `Falta escolher os sabores de ${contagem(aDefinir, 'salgado', 'salgados')}; o valor depende deles.`,
      '',
      'Qualquer mudança, é só avisar por aqui.',
    );
    return linhas.join('\n');
  }
  linhas.push(`Total: ${negrito(formatarMoeda(resumo.totalCentavos))}`);
  if (resumo.totalPagoCentavos > 0 && resumo.saldoDevedorCentavos > 0) {
    linhas.push(
      `Já pago: ${formatarMoeda(resumo.totalPagoCentavos)} · Falta: ${formatarMoeda(resumo.saldoDevedorCentavos)}`,
    );
  } else if (resumo.saldoDevedorCentavos === 0 && resumo.totalCentavos > 0) {
    linhas.push('Pagamento recebido. Agradecemos a preferência!');
  }
  linhas.push('', 'Qualquer mudança, é só avisar por aqui.');
  return linhas.join('\n');
}
