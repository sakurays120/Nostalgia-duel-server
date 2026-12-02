import { Request, Response } from "express";
import { dataSource } from "../../evolution-types/src/data-source";
import {
	CardDataWithRulesPostgresRepository,
	CardDatabasePage,
} from "../../shared/carddb/infrastructure/postgres/CardDataWithRulesPostgresRepository";
import { GetCardDatabaseDetailController } from "./GetCardDatabaseDetailController";
import { SearchCardDatabaseController } from "./SearchCardDatabaseController";

function fakeResponse(): {
	res: Response;
	statusCode: () => number;
	jsonBody: () => any;
} {
	let statusCode = 200;
	let payload: any = null;
	const res = {
		status(code: number) {
			statusCode = code;
			return this;
		},
		json(data: unknown) {
			payload = data;
			return this;
		},
	} as unknown as Response;

	return { res, statusCode: () => statusCode, jsonBody: () => payload };
}

function setInitialized(value: boolean): void {
	Object.defineProperty(dataSource, "isInitialized", { value, configurable: true });
}

function fakeRepository() {
	const emptyPage: CardDatabasePage = { total: 0, page: 1, pageSize: 30, items: [] };

	return {
		search: jest.fn().mockResolvedValue(emptyPage),
		findByCardId: jest.fn().mockResolvedValue(null),
	} as unknown as CardDataWithRulesPostgresRepository & {
		search: jest.Mock;
		findByCardId: jest.Mock;
	};
}

describe("SearchCardDatabaseController", () => {
	let originalInitialized: boolean;

	beforeEach(() => {
		originalInitialized = dataSource.isInitialized;
		setInitialized(true);
	});

	afterEach(() => {
		setInitialized(originalInitialized);
	});

	it("maps query parameters, defaults paging and caps the page size", async () => {
		const repository = fakeRepository();
		const { res, jsonBody } = fakeResponse();

		await new SearchCardDatabaseController(repository).run(
			{
				query: {
					q: "青眼",
					kind: "spell",
					attribute: "LIGHT",
					race: "Dragon",
					level: "4",
					atkMin: "1000",
					atkMax: "2500",
					page: "3",
					pageSize: "500",
				},
			} as unknown as Request,
			res,
		);

		expect(repository.search).toHaveBeenCalledWith({
			format: "goat",
			keyword: "青眼",
			kind: "spell",
			attribute: "LIGHT",
			race: "Dragon",
			level: "4",
			atkMin: 1000,
			atkMax: 2500,
			page: 3,
			pageSize: 100,
		});
		expect(jsonBody()).toEqual({
			success: true,
			data: { total: 0, page: 1, pageSize: 30, items: [] },
		});
	});

	it("falls back to page 1 and the default page size", async () => {
		const repository = fakeRepository();
		const { res } = fakeResponse();

		await new SearchCardDatabaseController(repository).run(
			{ query: {} } as unknown as Request,
			res,
		);

		expect(repository.search).toHaveBeenCalledWith(
			expect.objectContaining({ format: "goat", page: 1, pageSize: 30, kind: undefined }),
		);
	});

	it("rejects unknown card kinds instead of passing them through", async () => {
		const repository = fakeRepository();
		const { res } = fakeResponse();

		await new SearchCardDatabaseController(repository).run(
			{ query: { kind: "ritual" } } as unknown as Request,
			res,
		);

		expect(repository.search).toHaveBeenCalledWith(
			expect.objectContaining({ kind: undefined }),
		);
	});

	it("passes an explicit format through to the repository", async () => {
		const repository = fakeRepository();
		const { res } = fakeResponse();

		await new SearchCardDatabaseController(repository).run(
			{ query: { format: "1103" } } as unknown as Request,
			res,
		);

		expect(repository.search).toHaveBeenCalledWith(expect.objectContaining({ format: "1103" }));
	});

	it("rejects formats outside the supported set", async () => {
		const repository = fakeRepository();
		const { res, statusCode } = fakeResponse();

		await new SearchCardDatabaseController(repository).run(
			{ query: { format: "1104" } } as unknown as Request,
			res,
		);

		expect(statusCode()).toBe(400);
		expect(repository.search).not.toHaveBeenCalled();
	});

	it("passes an explicit format through to the repository", async () => {
		const repository = fakeRepository();
		const { res } = fakeResponse();

		await new SearchCardDatabaseController(repository).run(
			{ query: { format: "1103" } } as unknown as Request,
			res,
		);

		expect(repository.search).toHaveBeenCalledWith(expect.objectContaining({ format: "1103" }));
	});

	it("rejects formats outside the supported set", async () => {
		const repository = fakeRepository();
		const { res, statusCode } = fakeResponse();

		await new SearchCardDatabaseController(repository).run(
			{ query: { format: "1104" } } as unknown as Request,
			res,
		);

		expect(statusCode()).toBe(400);
		expect(repository.search).not.toHaveBeenCalled();
	});

	it("returns 503 when Postgres is not connected", async () => {
		setInitialized(false);
		const repository = fakeRepository();
		const { res, statusCode, jsonBody } = fakeResponse();

		await new SearchCardDatabaseController(repository).run(
			{ query: {} } as unknown as Request,
			res,
		);

		expect(statusCode()).toBe(503);
		expect(jsonBody().success).toBe(false);
		expect(repository.search).not.toHaveBeenCalled();
	});
});

describe("GetCardDatabaseDetailController", () => {
	let originalInitialized: boolean;

	beforeEach(() => {
		originalInitialized = dataSource.isInitialized;
		setInitialized(true);
	});

	afterEach(() => {
		setInitialized(originalInitialized);
	});

	it("pads the card id to eight digits before querying", async () => {
		const repository = fakeRepository();
		const { res } = fakeResponse();

		await new GetCardDatabaseDetailController(repository).run(
			{ params: { cardId: "32864" } } as unknown as Request,
			res,
		);

		expect(repository.findByCardId).toHaveBeenCalledWith("goat", "00032864");
	});

	it("scopes the detail lookup to the requested format", async () => {
		const repository = fakeRepository();
		const { res } = fakeResponse();

		await new GetCardDatabaseDetailController(repository).run(
			{ params: { cardId: "32864" }, query: { format: "1103" } } as unknown as Request,
			res,
		);

		expect(repository.findByCardId).toHaveBeenCalledWith("1103", "00032864");
	});

	it("scopes the detail lookup to the requested format", async () => {
		const repository = fakeRepository();
		const { res } = fakeResponse();

		await new GetCardDatabaseDetailController(repository).run(
			{ params: { cardId: "32864" }, query: { format: "1103" } } as unknown as Request,
			res,
		);

		expect(repository.findByCardId).toHaveBeenCalledWith("1103", "00032864");
	});

	it("returns 404 when the card is missing", async () => {
		const repository = fakeRepository();
		const { res, statusCode } = fakeResponse();

		await new GetCardDatabaseDetailController(repository).run(
			{ params: { cardId: "99999999" } } as unknown as Request,
			res,
		);

		expect(statusCode()).toBe(404);
	});

	it("rejects non numeric ids", async () => {
		const repository = fakeRepository();
		const { res, statusCode } = fakeResponse();

		await new GetCardDatabaseDetailController(repository).run(
			{ params: { cardId: "abc" } } as unknown as Request,
			res,
		);

		expect(statusCode()).toBe(400);
		expect(repository.findByCardId).not.toHaveBeenCalled();
	});

	it("returns 503 when Postgres is not connected", async () => {
		setInitialized(false);
		const repository = fakeRepository();
		const { res, statusCode } = fakeResponse();

		await new GetCardDatabaseDetailController(repository).run(
			{ params: { cardId: "32864" } } as unknown as Request,
			res,
		);

		expect(statusCode()).toBe(503);
		expect(repository.findByCardId).not.toHaveBeenCalled();
	});
});
