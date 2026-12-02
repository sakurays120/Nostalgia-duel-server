/**
 * 导入查卡器数据（data/card-data-with-rules.json）到 card_data_with_rules 表。
 *
 * 数据由 MySQL 导出（ygoprodeck 卡牌资料）转换而来；导入时会用本地卡库
 * cards/cards_data/goat/<8 位卡号>.json 补齐中文卡名（card_name_cn）与
 * 中文效果文本（desc_cn），其余中文列留空等待后续翻译。
 *
 * 用法：npm run import:card-data
 * 前置：npm run migration:run:prod（表由迁移创建）
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "pg";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DATA_FILE = join(ROOT, "data", "card-data-with-rules.json");
const LOCAL_CARD_DIR = join(ROOT, "cards", "cards_data", "goat");
const TABLE = "card_data_with_rules";
// 当前这份数据只覆盖 goat；1103/1109 的卡表后续用同样的结构导入。
const RAW_FORMAT = "goat";
const BATCH_SIZE = 200;

const COLUMNS = [
	"id",
	"format",
	"min_id",
	"card_id",
	"card_name_cn",
	"card_name_jp",
	"card_name_en",
	"typeline",
	"type",
	"human_readable_card_type",
	"frame_type",
	"desc",
	"desc_cn",
	"race",
	"atk",
	"def",
	"level",
	"attribute",
	"archetype",
	"ygoprodeck_url",
	"card_sets",
	"banlist_info",
	"card_images",
	"card_prices",
	"intro",
	"faq",
	"rulings",
	"qas",
	"intro_cn",
	"faq_cn",
	"rulings_cn",
	"qas_cn",
];

function readLocalCard(cardId) {
	const file = join(LOCAL_CARD_DIR, `${cardId}.json`);
	if (!existsSync(file)) {
		return null;
	}

	try {
		return JSON.parse(readFileSync(file, "utf-8"));
	} catch {
		return null;
	}
}

function stripDescriptionPrefix(text) {
	return String(text ?? "")
		.replace(/^描述[：:]\s*/, "")
		.trim();
}

function toRow(raw) {
	const local = readLocalCard(raw.card_id);
	const localName = local?.name?.trim() || null;
	const localDesc = stripDescriptionPrefix(local?.desc) || null;

	return [
		Number(raw.id),
		RAW_FORMAT,
		raw.min_id === null || raw.min_id === "" ? null : Number(raw.min_id),
		raw.card_id,
		raw.card_name_cn?.trim() || localName,
		raw.card_name_jp,
		raw.card_name_en,
		raw.typeline,
		raw.type,
		raw.humanReadableCardType,
		raw.frameType,
		raw.desc,
		localDesc,
		raw.race,
		raw.atk,
		raw.def,
		raw.level,
		raw.attribute,
		raw.archetype,
		raw.ygoprodeck_url,
		raw.card_sets,
		raw.banlist_info,
		raw.card_images,
		raw.card_prices,
		raw.intro,
		raw.faq,
		raw.rulings,
		raw.qas,
		raw.intro_cn ?? null,
		raw.faq_cn ?? null,
		raw.rulings_cn ?? null,
		raw.qas_cn ?? null,
	];
}

async function main() {
	if (!existsSync(DATA_FILE)) {
		throw new Error(`data file not found: ${DATA_FILE}`);
	}

	const rows = JSON.parse(readFileSync(DATA_FILE, "utf-8"));
	if (!Array.isArray(rows) || rows.length === 0) {
		throw new Error("data file is empty");
	}

	const client = new Client({
		host: process.env.POSTGRES_HOST ?? "localhost",
		port: process.env.POSTGRES_PORT ? Number(process.env.POSTGRES_PORT) : 5432,
		user: process.env.POSTGRES_USER,
		password: process.env.POSTGRES_PASSWORD,
		database: process.env.POSTGRES_DB,
	});
	await client.connect();

	try {
		const exists = await client.query("SELECT to_regclass($1) AS table_name", [
			`public.${TABLE}`,
		]);
		if (!exists.rows[0]?.table_name) {
			throw new Error(
				`table ${TABLE} does not exist yet — run "npm run migration:run:prod" first`,
			);
		}

		const prepared = rows.map(toRow);
		console.log(`准备导入 ${prepared.length} 条 ${RAW_FORMAT} 卡牌资料`);
		await client.query("BEGIN");
		await client.query(`TRUNCATE TABLE "${TABLE}"`);

		for (let offset = 0; offset < prepared.length; offset += BATCH_SIZE) {
			const batch = prepared.slice(offset, offset + BATCH_SIZE);
			const placeholders = batch
				.map(
					(_, rowIndex) =>
						`(${COLUMNS.map((__, colIndex) => `$${rowIndex * COLUMNS.length + colIndex + 1}`).join(", ")})`,
				)
				.join(", ");
			const values = batch.flat();
			await client.query(
				`INSERT INTO "${TABLE}" (${COLUMNS.map((column) => `"${column}"`).join(", ")}) VALUES ${placeholders}`,
				values,
			);
			process.stdout.write(`\r导入中 ${Math.min(offset + BATCH_SIZE, prepared.length)}/${prepared.length}`);
		}

		await client.query(
			`SELECT setval(pg_get_serial_sequence('${TABLE}', 'id'), COALESCE((SELECT MAX("id") FROM "${TABLE}"), 1))`,
		);
		await client.query("COMMIT");

		const stats = await client.query(
			`SELECT "format", COUNT(*)::int AS total, COUNT("card_name_cn")::int AS with_cn_name, COUNT("desc_cn")::int AS with_cn_desc, COUNT("rulings")::int AS with_rulings, COUNT("qas")::int AS with_qas FROM "${TABLE}" GROUP BY "format" ORDER BY "format"`,
		);
		console.log("\n导入完成", stats.rows[0]);
	} catch (error) {
		await client.query("ROLLBACK").catch(() => undefined);
		throw error;
	} finally {
		await client.end();
	}
}

main().catch((error) => {
	console.error("导入失败:", error.message);
	process.exit(1);
});
