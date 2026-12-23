import type { StatusPedido, TipoEntrega } from './pedido';
import type { Preparo, UnidadeVenda } from './produto';

interface Referencia {
  id: string;
  nome: string;
}

/** Mistos ainda sem sabor: sem preparo, sem produtor e sem preço. */
export interface MistoADefinir {
  unidades: number;
  pedidos: { id: string; numero: number; unidades: number }[];
}

export interface ItemNaProducao {
  id: string;
  produto: Referencia;
  produtor: Referencia;
  preparo: Preparo;
  unidadeVenda: UnidadeVenda;
  quantidade: number;
  /** Salgados a fazer: um cento são cem unidades. */
  unidades: number;
  observacao: string | null;
}

export interface PedidoNaProducao {
  id: string;
  numero: number;
  status: StatusPedido;
  tipoEntrega: TipoEntrega;
  observacao: string | null;
  enderecoEntrega: string | null;
  cliente: Referencia;
  /** Inclui os mistos sem sabor. */
  unidades: number;
  mistoADefinir: number;
  itens: ItemNaProducao[];
}

export interface FaixaDeHorario {
  /** HH:MM, ou null na faixa dos pedidos sem horário. */
  horario: string | null;
  unidades: number;
  pedidos: PedidoNaProducao[];
}

export interface LinhaConsolidada {
  produto: Referencia;
  produtor: Referencia;
  unidades: number;
  centos: number;
  avulsas: number;
  /** Números dos pedidos, em ordem crescente. */
  pedidos: number[];
}

export interface GrupoDePreparo {
  preparo: Preparo;
  unidades: number;
  linhas: LinhaConsolidada[];
}

/** Pedidos confirmados e concluídos com entrega no dia. */
export interface ProducaoDoDia {
  /** AAAA-MM-DD */
  data: string;
  quantidadePedidos: number;
  quantidadeProdutores: number;
  /** Inclui os mistos sem sabor. */
  unidades: number;
  mistoADefinir: MistoADefinir;
  /** Os três preparos, sempre na mesma ordem. */
  porPreparo: { preparo: Preparo; unidades: number }[];
  /** Carga de cada produtor, da maior para a menor. */
  porProdutor: { produtor: Referencia; unidades: number }[];
  faixas: FaixaDeHorario[];
  consolidado: GrupoDePreparo[];
}

export interface SalgadoDoProdutor {
  produto: Referencia;
  preparo: Preparo;
  unidades: number;
}

export interface ProdutorNoDia {
  produtor: Referencia;
  unidades: number;
  /** Do mais feito para o menos feito. */
  salgados: SalgadoDoProdutor[];
}

export interface DiaDeProducao {
  /** AAAA-MM-DD */
  data: string;
  quantidadePedidos: number;
  /** Inclui os mistos sem sabor. */
  unidades: number;
  mistoADefinir: MistoADefinir;
  /** Da maior carga para a menor. */
  produtores: ProdutorNoDia[];
}

/** Visão da semana: todos os dias do intervalo, inclusive os vazios. */
export interface ProducaoPorDia {
  de: string;
  ate: string;
  unidades: number;
  dias: DiaDeProducao[];
}
