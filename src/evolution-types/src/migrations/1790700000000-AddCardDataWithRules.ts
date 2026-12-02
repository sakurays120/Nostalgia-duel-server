import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * 查卡器数据表：来自 ygoprodeck 的卡牌资料（含效果介绍、FAQ、判例、问答），
 * 以及 4 个预留的中文翻译列。desc_cn 用于存放本地卡库已有的中文效果文本，
 * 让查卡器在翻译补齐前也能显示中文效果。
 */
export class AddCardDataWithRules1790700000000 implements MigrationInterface {
	name = "AddCardDataWithRules1790700000000";

	public async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			CREATE TABLE "card_data_with_rules" (
				"id" serial NOT NULL,
				"format" varchar(16) NOT NULL CHECK ("format" IN ('goat', '1103', '1109')),
				"min_id" integer NULL,
				"card_id" varchar(8) NOT NULL,
				"card_name_cn" varchar(255) NULL,
				"card_name_jp" varchar(255) NULL,
				"card_name_en" varchar(255) NULL,
				"typeline" text NULL,
				"type" varchar(255) NULL,
				"human_readable_card_type" varchar(255) NULL,
				"frame_type" varchar(64) NULL,
				"desc" text NULL,
				"desc_cn" text NULL,
				"race" varchar(255) NULL,
				"atk" varchar(255) NULL,
				"def" varchar(255) NULL,
				"level" varchar(255) NULL,
				"attribute" varchar(255) NULL,
				"archetype" varchar(255) NULL,
				"ygoprodeck_url" varchar(512) NULL,
				"card_sets" text NULL,
				"banlist_info" text NULL,
				"card_images" text NULL,
				"card_prices" text NULL,
				"intro" text NULL,
				"faq" text NULL,
				"rulings" text NULL,
				"qas" text NULL,
				"intro_cn" text NULL,
				"faq_cn" text NULL,
				"rulings_cn" text NULL,
				"qas_cn" text NULL,
				CONSTRAINT "PK_card_data_with_rules" PRIMARY KEY ("id"),
				CONSTRAINT "UQ_card_data_with_rules_format_card_id" UNIQUE ("format", "card_id")
			)
		`);

		await queryRunner.query(`
			CREATE INDEX "IDX_card_data_with_rules_frame_type" ON "card_data_with_rules" ("frame_type")
		`);
		await queryRunner.query(`
			CREATE INDEX "IDX_card_data_with_rules_attribute" ON "card_data_with_rules" ("attribute")
		`);
		await queryRunner.query(`
			CREATE INDEX "IDX_card_data_with_rules_name_en" ON "card_data_with_rules" ("card_name_en")
		`);

		await queryRunner.query(`
			COMMENT ON TABLE "card_data_with_rules" IS '查卡器卡牌资料：按赛制保存卡牌名称/类型/属性/效果/规则/问答，含预留中文字段';
			COMMENT ON COLUMN "card_data_with_rules"."format" IS '所属赛制：goat / 1103 / 1109；同一张卡在不同赛制的资料互相独立';
			COMMENT ON COLUMN "card_data_with_rules"."card_id" IS '8 位卡片密码，与卡图文件名一致；与 format 组成唯一键';
			COMMENT ON COLUMN "card_data_with_rules"."typeline" IS 'ygoprodeck 原始 typeline JSON';
			COMMENT ON COLUMN "card_data_with_rules"."human_readable_card_type" IS '可读卡牌类型，如 Effect Monster / Spell Card';
			COMMENT ON COLUMN "card_data_with_rules"."frame_type" IS '卡框类型：normal/effect/ritual/fusion/spell/trap 等，用于筛选与配色';
			COMMENT ON COLUMN "card_data_with_rules"."desc" IS '卡牌效果原文（英文）';
			COMMENT ON COLUMN "card_data_with_rules"."desc_cn" IS '卡牌效果中文，导入时从本地卡库补齐';
			COMMENT ON COLUMN "card_data_with_rules"."intro" IS '效果介绍（英文）';
			COMMENT ON COLUMN "card_data_with_rules"."faq" IS 'FAQ（英文）';
			COMMENT ON COLUMN "card_data_with_rules"."rulings" IS '判例（英文）';
			COMMENT ON COLUMN "card_data_with_rules"."qas" IS '问答（英文）';
			COMMENT ON COLUMN "card_data_with_rules"."intro_cn" IS '效果介绍中文翻译（预留）';
			COMMENT ON COLUMN "card_data_with_rules"."faq_cn" IS 'FAQ 中文翻译（预留）';
			COMMENT ON COLUMN "card_data_with_rules"."rulings_cn" IS '判例中文翻译（预留）';
			COMMENT ON COLUMN "card_data_with_rules"."qas_cn" IS '问答中文翻译（预留）';
		`);
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`DROP TABLE IF EXISTS "card_data_with_rules"`);
	}
}
