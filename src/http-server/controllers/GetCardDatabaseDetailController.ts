import { Request, Response } from "express";
import { dataSource } from "../../evolution-types/src/data-source";
import {
	CARD_DATABASE_FORMATS,
	CardDataWithRulesPostgresRepository,
	CardDatabaseFormat,
} from "../../shared/carddb/infrastructure/postgres/CardDataWithRulesPostgresRepository";

export class GetCardDatabaseDetailController {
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
		const format = parseFormat(req.query?.format);
		if (!format) {
			res.status(400).json({ success: false, error: "Unsupported card database format." });
			return;
		}

		const cardId = String(req.params.cardId ?? "").replace(/\D/g, "");
		if (!cardId) {
			res.status(400).json({ success: false, error: "A numeric card id is required." });
			return;
		}

		try {
			const card = await this.repository.findByCardId(format, cardId.padStart(8, "0"));
			if (!card) {
				res.status(404).json({ success: false, error: "Card not found." });
				return;
			}
			res.status(200).json({ success: true, data: card });
		} catch (error) {
			res.status(500).json({
				success: false,
				error: error instanceof Error ? error.message : "Failed to load card detail.",
			});
		}
	}
}

function parseFormat(value: unknown): CardDatabaseFormat | null {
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
