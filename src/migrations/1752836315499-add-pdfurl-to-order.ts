import {MigrationInterface, QueryRunner} from "typeorm";

export class AddPdfurlToOrder1752836315499 implements MigrationInterface {

   public async up(queryRunner: QueryRunner): Promise<any> {
        await queryRunner.query(`ALTER TABLE "order" DROP CONSTRAINT "FK_customFieldsPdfassetid_asset_id"`, undefined);
        await queryRunner.query(`ALTER TABLE "order" DROP CONSTRAINT "FK_order_pdfAsset"`, undefined);
        await queryRunner.query(`ALTER TABLE "order" DROP CONSTRAINT "FK_a05ed06fa13b2e1ec54602d769b"`, undefined);
        await queryRunner.query(`ALTER TABLE "order" DROP COLUMN "customFieldsShippinglabelid"`, undefined);
        await queryRunner.query(`ALTER TABLE "order" DROP COLUMN "customFields__fix_relational_custom_fields__"`, undefined);
        await queryRunner.query(`ALTER TABLE "order" DROP COLUMN "customFieldsPdfassetid"`, undefined);
        await queryRunner.query(`ALTER TABLE "order" ADD "customFieldsPdfurl" character varying(255)`, undefined);
   }

   public async down(queryRunner: QueryRunner): Promise<any> {
        await queryRunner.query(`ALTER TABLE "order" DROP COLUMN "customFieldsPdfurl"`, undefined);
        await queryRunner.query(`ALTER TABLE "order" ADD "customFieldsPdfassetid" integer`, undefined);
        await queryRunner.query(`ALTER TABLE "order" ADD "customFields__fix_relational_custom_fields__" boolean`, undefined);
        await queryRunner.query(`ALTER TABLE "order" ADD "customFieldsShippinglabelid" integer`, undefined);
        await queryRunner.query(`ALTER TABLE "order" ADD CONSTRAINT "FK_a05ed06fa13b2e1ec54602d769b" FOREIGN KEY ("customFieldsShippinglabelid") REFERENCES "asset"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`, undefined);
        await queryRunner.query(`ALTER TABLE "order" ADD CONSTRAINT "FK_order_pdfAsset" FOREIGN KEY ("customFieldsPdfassetid") REFERENCES "asset"("id") ON DELETE SET NULL ON UPDATE NO ACTION`, undefined);
        await queryRunner.query(`ALTER TABLE "order" ADD CONSTRAINT "FK_customFieldsPdfassetid_asset_id" FOREIGN KEY ("customFieldsPdfassetid") REFERENCES "asset"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`, undefined);
   }

}
