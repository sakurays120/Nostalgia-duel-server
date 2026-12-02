import { DataSource } from "typeorm";

/** 查卡器列表项：只带卡片列表需要的轻量字段。 */
export interface CardDatabaseListItem {
	cardId: string;
	nameCn: string | null;
	nameJp: string | null;
	nameEn: string | null;
	humanReadableCardType: string | null;
	frameType: string | null;
	attribute: string | null;
	race: string | null;
	level: string | null;
	atk: string | null;
	def: string | null;
}

/** 查卡器详情：在列表项基础上补充效果、规则与问答原文及中文翻译。 */
export interface CardDatabaseDetail extends CardDatabaseListItem {
	type: string | null;
	typeline: string | null;
	desc: string | null;
	descCn: string | null;
	intro: string | null;
	introCn: string | null;
	faq: string | null;
	faqCn: string | null;
	rulings: string | null;
	rulingsCn: string | null;
	qas: string | null;
	qasCn: string | null;
	archetype: string | null;
	banlistInfo: string | null;
	ygoprodeckUrl: string | null;
}

export type CardKind = "monster" | "spell" | "trap";

/** 目前只有 goat 有数据，1103/1109 随后续导入补充。 */
export const CARD_DATABASE_FORMATS = ["goat", "1103", "1109"] as const;
export type CardDatabaseFormat = (typeof CARD_DATABASE_FORMATS)[number];

export interface CardDatabaseQuery {
	format: CardDatabaseFormat;
	keyword?: string;
	kind?: CardKind;
	attribute?: string;
	race?: string;
	level?: string;
	atkMin?: number;
	atkMax?: number;
	page: number;
	pageSize: number;
}

export interface CardDatabasePage {
	total: number;
	page: number;
	pageSize: number;
	items: CardDatabaseListItem[];
}

const LIST_COLUMNS = `
	"card_id" AS "cardId",
	"card_name_cn" AS "nameCn",
	"card_name_jp" AS "nameJp",
	"card_name_en" AS "nameEn",
	"human_readable_card_type" AS "humanReadableCardType",
	"frame_type" AS "frameType",
	"attribute",
	"race",
	"level",
	"atk",
	"def"`;

const DETAIL_COLUMNS = `
	${LIST_COLUMNS},
	"type",
	"typeline",
	"desc" AS "desc",
	"desc_cn" AS "descCn",
	"intro",
	"intro_cn" AS "introCn",
	"faq",
	"faq_cn" AS "faqCn",
	"rulings",
	"rulings_cn" AS "rulingsCn",
	"qas",
	"qas_cn" AS "qasCn",
	"archetype",
	"banlist_info" AS "banlistInfo",
	"ygoprodeck_url" AS "ygoprodeckUrl"`;

export class CardDataWithRulesPostgresRepository {
	constructor(private readonly dataSource: DataSource) {}

	async search(query: CardDatabaseQuery): Promise<CardDatabasePage> {
		const { clause, params } = buildFilters(query);
		// 所有查询都限定赛制：同一张卡在不同赛制的资料互相独立。
		const limitIndex = params.length + 1;
		const offsetIndex = params.length + 2;
		const rows = (await this.dataSource.query(
			`SELECT ${LIST_COLUMNS} FROM "card_data_with_rules" ${clause} ORDER BY "card_id" ASC LIMIT $${limitIndex} OFFSET $${offsetIndex}`,
			[...params, query.pageSize, (query.page - 1) * query.pageSize],
		)) as CardDatabaseListItem[];
		const counted = (await this.dataSource.query(
			`SELECT COUNT(*)::int AS total FROM "card_data_with_rules" ${clause}`,
			params,
		)) as Array<{ total: number }>;

		return {
			total: counted[0]?.total ?? 0,
			page: query.page,
			pageSize: query.pageSize,
			items: rows,
		};
	}

	async findByCardId(format: CardDatabaseFormat, cardId: string): Promise<CardDatabaseDetail | null> {
		const rows = (await this.dataSource.query(
			`SELECT ${DETAIL_COLUMNS} FROM "card_data_with_rules" WHERE "card_id" = $1 AND "format" = $2 LIMIT 1`,
			[cardId, format],
		)) as CardDatabaseDetail[];

		return rows[0] ?? null;
	}
}

function buildFilters(query: CardDatabaseQuery): { clause: string; params: unknown[] } {
	const conditions: string[] = ['"format" = $1'];
	const params: unknown[] = [query.format];
	const keyword = query.keyword?.trim();

	if (keyword) {
		params.push(`%${keyword}%`, `${keyword}%`);
		const nameIndex = params.length - 1;
		const idIndex = params.length;
		conditions.push(
			`("card_name_cn" ILIKE $${nameIndex} OR "card_name_jp" ILIKE $${nameIndex} OR "card_name_en" ILIKE $${nameIndex} OR "card_id" LIKE $${idIndex})`,
		);
	}

	if (query.kind === "spell" || query.kind === "trap") {
		params.push(query.kind);
		conditions.push(`"frame_type" = $${params.length}`);
	} else if (query.kind === "monster") {
		conditions.push(`COALESCE("frame_type", '') NOT IN ('spell', 'trap')`);
	}

	if (query.attribute) {
		params.push(query.attribute);
		conditions.push(`"attribute" = $${params.length}`);
	}

	if (query.race) {
		params.push(query.race);
		conditions.push(`"race" = $${params.length}`);
	}

	if (query.level) {
		params.push(query.level);
		conditions.push(`"level" = $${params.length}`);
	}

	if (typeof query.atkMin === "number") {
		params.push(query.atkMin);
		conditions.push(`NULLIF("atk", '')::int >= $${params.length}`);
	}

	if (typeof query.atkMax === "number") {
		params.push(query.atkMax);
		conditions.push(`NULLIF("atk", '')::int <= $${params.length}`);
	}

	return {
		clause: conditions.length ? `WHERE ${conditions.join(" AND ")}` : "",
		params,
	};
}
