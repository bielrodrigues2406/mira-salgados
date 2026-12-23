import { Component, computed, inject, input, output, signal } from '@angular/core';
import { form, FormField, FormRoot, max, min, required, validate } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';

import type { PedidoDetalhe } from '../../../../core/models/pedido';
import { mensagemDeErro } from '../../../../core/services/mensagem-de-erro';
import { PedidosService } from '../../../../core/services/pedidos.service';
import { ErrosDoCampo } from '../../../../shared/components/erros-do-campo/erros-do-campo';
import { Icone } from '../../../../shared/components/icone/icone';
import { idUnico } from '../../../../shared/utils/id-unico';
import { contagem, numero } from '../../../../shared/utils/textos';
import { MAXIMO_DE_MISTOS } from '../../maximo-de-mistos';
import type { AlteracaoDoPedido } from '../alteracao';

/**
 * Quantos salgados mistos o pedido tem e quantos já têm sabor. Sem misto,
 * mostra só o botão para incluir. Os sabores são itens comuns do pedido.
 */
@Component({
  selector: 'ms-quantidade-misto',
  imports: [ErrosDoCampo, FormField, FormRoot, Icone],
  templateUrl: './quantidade-misto.html',
  styleUrl: './quantidade-misto.css',
})
export class QuantidadeMisto {
  private readonly pedidos = inject(PedidosService);

  readonly pedido = input.required<PedidoDetalhe>();
  readonly alterado = output<AlteracaoDoPedido>();

  protected readonly id = idUnico('misto');
  protected readonly numero = numero;
  protected readonly editando = signal(false);
  protected readonly erro = signal<string | null>(null);
  protected readonly misto = computed(() => this.pedido().misto);
  protected readonly percentual = computed(() => {
    const misto = this.misto();
    return misto ? Math.floor((misto.definidas * 100) / misto.unidades) : 0;
  });

  private readonly valores = signal({ unidades: 100 });
  protected readonly formulario = form(
    this.valores,
    (campo) => {
      required(campo.unidades, { message: 'Informe quantos salgados mistos.' });
      min(campo.unidades, 1, { message: 'A quantidade mínima é 1.' });
      max(campo.unidades, MAXIMO_DE_MISTOS, { message: 'Quantidade acima do limite permitido.' });
      validate(campo.unidades, ({ value }) =>
        Number.isInteger(value())
          ? null
          : { kind: 'inteira', message: 'Informe uma quantidade inteira de salgados.' },
      );
    },
    {
      submission: {
        action: async () => {
          const { unidades } = this.valores();
          await this.gravar(unidades, `${contagem(unidades, 'misto', 'mistos')} no pedido.`);
          return undefined;
        },
      },
    },
  );

  protected abrir(): void {
    this.erro.set(null);
    this.formulario().reset({ unidades: this.misto()?.unidades ?? 100 });
    this.editando.set(true);
  }

  protected async remover(): Promise<void> {
    await this.gravar(null, 'Misto removido do pedido.');
  }

  private async gravar(unidadesMisto: number | null, aviso: string): Promise<void> {
    this.erro.set(null);
    try {
      const pedido = await firstValueFrom(
        this.pedidos.atualizar(this.pedido().id, { unidadesMisto }),
      );
      this.editando.set(false);
      this.alterado.emit({ pedido, aviso });
    } catch (falha) {
      this.erro.set(mensagemDeErro(falha));
    }
  }
}
