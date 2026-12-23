import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { MistoADefinir } from '../../../core/models/producao';
import { mistosSemSabor } from '../../utils/textos';
import { Icone } from '../icone/icone';

/**
 * Avisa que a conta da tela está incompleta: misto sem sabor ainda não tem
 * preço nem produtor. Some quando não há nenhum.
 */
@Component({
  selector: 'ms-aviso-misto',
  imports: [Icone, RouterLink],
  templateUrl: './aviso-misto.html',
  styleUrl: './aviso-misto.css',
})
export class AvisoMisto {
  readonly unidades = input.required<number>();
  readonly pedidos = input<MistoADefinir['pedidos']>([]);

  protected readonly mistosSemSabor = mistosSemSabor;
}
