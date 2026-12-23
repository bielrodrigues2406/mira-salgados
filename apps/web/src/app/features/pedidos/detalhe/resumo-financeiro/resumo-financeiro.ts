import { Component, computed, input } from '@angular/core';

import type { PedidoDetalhe } from '../../../../core/models/pedido';
import { Icone } from '../../../../shared/components/icone/icone';
import { MoedaPipe } from '../../../../shared/pipes/moeda.pipe';
import { contagem } from '../../../../shared/utils/textos';

@Component({
  selector: 'ms-resumo-financeiro',
  imports: [Icone, MoedaPipe],
  templateUrl: './resumo-financeiro.html',
  styleUrl: './resumo-financeiro.css',
})
export class ResumoFinanceiro {
  readonly pedido = input.required<PedidoDetalhe>();

  protected readonly resumo = computed(() => this.pedido().resumo);
  /** Percentual recebido, arredondado para baixo: 99,6% ainda não é "100%". */
  protected readonly percentualRecebido = computed(() => {
    const { subtotalCentavos, totalCentavos, totalPagoCentavos } = this.resumo();
    // Desconto integral: nada a receber. Pedido sem itens: nada recebido ainda.
    if (totalCentavos <= 0) return subtotalCentavos > 0 ? 100 : 0;
    return Math.min(100, Math.floor((totalPagoCentavos * 100) / totalCentavos));
  });
  protected readonly quantidadeItens = computed(() => this.pedido().itens.length);
  /** Mistos sem sabor, e portanto sem preço: o total ainda vai subir. */
  protected readonly aDefinir = computed(() => this.pedido().misto?.aDefinir ?? 0);
  protected readonly contagem = contagem;
  /** Sinal maior que o total, depois que todos os sabores têm preço. */
  protected readonly pagoAMais = computed(() =>
    this.aDefinir() > 0 || this.pedido().status === 'CANCELADO'
      ? 0
      : Math.max(0, this.resumo().totalPagoCentavos - this.resumo().totalCentavos),
  );
  /** O desconto pode ser digitado antes dos itens; com misto sem sabor, é só esperar. */
  protected readonly descontoAcimaDosItens = computed(
    () => this.aDefinir() === 0 && this.resumo().descontoCentavos > this.resumo().subtotalCentavos,
  );
}
