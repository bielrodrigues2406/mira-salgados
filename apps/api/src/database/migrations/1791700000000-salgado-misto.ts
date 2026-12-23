import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Salgados mistos (ADR 0020): o pedido guarda quantos são, e cada sabor
 * escolhido é um item comum, com o próprio preço, marcado como do misto.
 */
export class SalgadoMisto1791700000000 implements MigrationInterface {
  name = 'SalgadoMisto1791700000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE pedidos
        ADD COLUMN unidades_misto integer,
        ADD CONSTRAINT ck_pedidos_unidades_misto_positiva CHECK (unidades_misto > 0)
    `);
    await queryRunner.query(`
      ALTER TABLE itens_pedido ADD COLUMN do_misto boolean NOT NULL DEFAULT false
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    // Sem a quantidade, os mistos ainda sem sabor sumiriam do pedido.
    await queryRunner.query(`DO $$ BEGIN
      IF EXISTS (SELECT 1 FROM pedidos WHERE unidades_misto IS NOT NULL) THEN
        RAISE EXCEPTION 'Há pedidos com salgados mistos; reversão interrompida para preservar os dados.';
      END IF;
    END $$`);
    await queryRunner.query('ALTER TABLE itens_pedido DROP COLUMN do_misto');
    await queryRunner.query(`
      ALTER TABLE pedidos
        DROP CONSTRAINT ck_pedidos_unidades_misto_positiva,
        DROP COLUMN unidades_misto
    `);
  }
}
