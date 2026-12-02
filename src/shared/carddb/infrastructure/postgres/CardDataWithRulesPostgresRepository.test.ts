import { DataSource } from "typeorm";

import { CardDataWithRulesPostgresRepository } from "./CardDataWithRulesPostgresRepository";

function fakeDataSource(results: unknown[][]): { ds: DataSource; sql: string[]; params: unknown[][] } {
	const sql: string[] = [];
	const params: unknown[][] = [];
	let call = 0;
	const ds = {
		query(statement: string, values: unknown[] = []) {
			sql.push(statement.replace(/\s+/g, " ").trim());
			params.push(values);
			const result = results[call] ?? [];
			call += 1;

			return Promise.resolve(result);
		},
	} as unknown as DataSource;

	return { ds, sql, params };
}

describe("CardDataWithRulesPostgresRepository", () => {
	it("always scopes the query to one format", async () => {
		const { ds, sql, params } = fakeDataSource([[], [{ total: 0 }]]);
		const repository = new CardDataWithRulesPostgresRepository(ds);

		const page = await repository.search({ format: "goat", page: 1, pageSize: 30 });

		expect(page.total).toBe(0);
		expect(sql[0]).toContain('FROM "card_data_with_rules" WHERE "format" = $1');
		expect(sql[0]).toContain("LIMIT $2 OFFSET $3");
		expect(sql[1]).toContain('SELECT COUNT(*)::int AS total FROM "card_data_with_rules" WHERE "format" = $1');
		expect(params[0]).toEqual(["goat", 30, 0]);
		expect(params[1]).toEqual(["goat"]);
	});

	it("builds every supported filter with positional parameters", async () => {
		const { ds, sql, params } = fakeDataSource([[], [{ total: 12 }]]);
		const repository = new CardDataWithRulesPostgresRepository(ds);

		const page = await repository.search({
			format: "goat",
			keyword: "青眼",
			kind: "monster",
			attribute: "LIGHT",
			race: "Dragon",
			level: "8",
			atkMin: 3000,
			atkMax: 3000,
			page: 2,
			pageSize: 10,
		});

		const statement = sql[0];
		expect(page.total).toBe(12);
		expect(statement).toContain('"format" = $1');
		expect(statement).toContain('"card_name_cn" ILIKE $2');
		expect(statement).toContain('"card_id" LIKE $3');
		expect(statement).toContain('COALESCE("frame_type", \'\') NOT IN (\'spell\', \'trap\')');
		expect(statement).toContain('"attribute" = $4');
		expect(statement).toContain('"race" = $5');
		expect(statement).toContain('"level" = $6');
		expect(statement).toContain('NULLIF("atk", \'\')::int >= $7');
		expect(statement).toContain('NULLIF("atk", \'\')::int <= $8');
		expect(statement).toContain("LIMIT $9 OFFSET $10");
		expect(params[0]).toEqual([
			"goat",
			"%青眼%",
			"青眼%",
			"LIGHT",
			"Dragon",
			"8",
			3000,
			3000,
			10,
			10,
		]);
	});

	it("maps spell and trap to the frame type column", async () => {
		const { ds, sql, params } = fakeDataSource([[], [{ total: 0 }]]);
		const repository = new CardDataWithRulesPostgresRepository(ds);

		await repository.search({ format: "goat", kind: "trap", page: 1, pageSize: 5 });

		expect(sql[0]).toContain('"frame_type" = $2');
		expect(params[0]).toEqual(["goat", "trap", 5, 0]);
	});

	it("loads a single card by format and padded id", async () => {
		const { ds, sql, params } = fakeDataSource([
			[{ cardId: "00032864", nameEn: "The 13th Grave" }],
		]);
		const repository = new CardDataWithRulesPostgresRepository(ds);

		const card = await repository.findByCardId("goat", "00032864");

		expect(card?.nameEn).toBe("The 13th Grave");
		expect(sql[0]).toContain('WHERE "card_id" = $1 AND "format" = $2');
		expect(params[0]).toEqual(["00032864", "goat"]);
	});

	it("returns null when the card does not exist", async () => {
		const { ds } = fakeDataSource([[]]);
		const repository = new CardDataWithRulesPostgresRepository(ds);

		await expect(repository.findByCardId("goat", "00000000")).resolves.toBeNull();
	});
});
