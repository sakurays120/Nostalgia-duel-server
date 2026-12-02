import { Request, Response } from "express";
import { dataSource } from "../../evolution-types/src/data-source";
import {
	CARD_DATABASE_FORMATS,
	CardDataWithRulesPostgresRepository,
	CardDatabaseFormat,
	CardKind,
} from "../../shared/carddb/infrastructure/postgres/CardDataWithRulesPostgresRepository";

const DEFAULT_PAGE_SIZE = 30;
const MAX_PAGE_SIZE = 100;

export class SearchCardDatabaseController {
	constructor(
		private readonly repository: CardDataWithRulesPostgresRepository = new CardDataWithRulesPostgresRepository(
			dataSource,
		),
	) {}

	async run(req: Request, res: Response): Promise<void> {
		if (!dataSource.isInitialized) {
			res.status(503).json({
				success: false,
				error: "Card database is unavailable (Postgres not connected).",
			});
			return;
		}

		// Express always provides req.query; guard anyway for direct calls in tests.
		const query = req.query ?? {};
		const format = parseFormat(query.format);
		if (!format) {
			res.status(400).json({ success: false, error: "Unsupported card database format." });
			return;
		}

		const page = parsePositiveInt(query.page, 1);
		const rawPageSize = parsePositiveInt(query.pageSize, DEFAULT_PAGE_SIZE);
		const keyword = typeof query.q === "string" ? query.q : "";
		const kind = parseKind(query.kind);
		const attribute = typeof query.attribute === "string" ? query.attribute.trim() : "";
		const race = typeof query.race === "string" ? query.race.trim() : "";
		const level = typeof query.level === "string" ? query.level.trim() : "";
		const atkMin = parseOptionalInt(query.atkMin);
		const atkMax = parseOptionalInt(query.atkMax);

		try {
			const result = await this.repository.search({
				format,
				keyword,
				kind,
				attribute,
				race,
				level,
				atkMin,
				atkMax,
				page,
				pageSize: Math.min(rawPageSize, MAX_PAGE_SIZE),
			});
			res.status(200).json({ success: true, data: result });
		} catch (error) {
			res.status(500).json({
				success: false,
				error: error instanceof Error ? error.message : "Failed to search card database.",
			});
		}
	}
}

function parsePositiveInt(value: unknown, fallback: number): number {
	const parsed = typeof value === "string" ? Number.parseInt(value, 10) : Number.NaN;

	return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function parseOptionalInt(value: unknown): number | undefined {
	if (typeof value !== "string" || value.trim() === "") {
		return undefined;
	}
	const parsed = Number.parseInt(value, 10);

	return Number.isFinite(parsed) ? parsed : undefined;
}

function parseKind(value: unknown): CardKind | undefined {
	if (value === "monster" || value === "spell" || value === "trap") {
		return value;
	}

	return undefined;
}

function parseFormat(value: unknown): CardDatabaseFormat | null {
	// 缺省按 goat 处理；显式传入其它值时必须命中已支持的赛制集合。
	if (value === undefined || value === "") {
		return "goat";
	}
	if (typeof value !== "string") {
		return null;
	}

	return (CARD_DATABASE_FORMATS as readonly string[]).includes(value)
		? (value as CardDatabaseFormat)
		: null;
}
