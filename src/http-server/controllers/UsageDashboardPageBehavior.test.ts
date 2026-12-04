import {
	renderUsageDashboardPage,
	UsageDashboardPageController,
} from "./UsageDashboardPageController";
import { Request, Response } from "express";

describe("UsageDashboardPageBehavior", () => {
	const html1103 = renderUsageDashboardPage("1103");
	const html1109 = renderUsageDashboardPage("1109");
	const htmlGoat = renderUsageDashboardPage("goat");

	it("shares the leaderboard tabs style, icons and goat shortcuts", () => {
		for (const html of [html1103, html1109, htmlGoat]) {
			expect(html).toContain('<nav class="tabs">');
			expect(html).toContain("scrollbar-width: none");
			expect(html).toContain(".tabs::-webkit-scrollbar");
			expect(html).toContain(".ico { display: inline-flex");
			expect(html).toContain('<i class="ico">房</i>房间列表');
			expect(html).toContain('<i class="ico">录</i>录像下载');
			expect(html).toContain('<i class="ico">梯</i>天梯排行');
			expect(html).toContain('<i class="ico">率</i>使用率');
		}
		expect(htmlGoat).toContain('<i class="ico">胜</i>卡组胜率');
		expect(htmlGoat).toContain('href="/leaderboards/goat/cards" class="tab-btn gold-link"');
		expect(htmlGoat).toContain('href="/leaderboards/goat/calculator" class="tab-btn"');
		expect(html1103).not.toContain("/leaderboards/1103/cards");
		expect(html1103).not.toContain("/leaderboards/1103/calculator");
	});

	it("renders page with correct format isolation and brand title", () => {
		expect(html1103).toContain('var FORMAT = "1103";');
		expect(html1109).toContain('var FORMAT = "1109";');
		expect(html1103).toContain("1103 使用率");
		expect(html1109).toContain("1109 使用率");
		expect(html1103).toContain("/leaderboards/1103");
		expect(html1109).toContain("/leaderboards/1109");
	});

	it("contains six metric tabs: deck, monster, spell, trap, extra, side", () => {
		expect(html1109).toContain('data-metric="deck"');
		expect(html1109).toContain('data-metric="monster"');
		expect(html1109).toContain('data-metric="spell"');
		expect(html1109).toContain('data-metric="trap"');
		expect(html1109).toContain('data-metric="extra"');
		expect(html1109).toContain('data-metric="side"');
	});

	it("contains period selector and statistics elements", () => {
		expect(html1109).toContain('id="select-period"');
		expect(html1109).toContain('id="stat-total-decks"');
		expect(html1109).toContain('id="stat-side-known-decks"');
		expect(html1109).toContain('id="stat-window-range"');
		expect(html1109).toContain('id="stat-data-end"');
		expect(html1109).toContain('id="stat-published-at"');
		expect(html1109).toContain('id="stat-notice"');
	});

	it("contains refresh button and pagination controls", () => {
		expect(html1109).toContain('id="btn-refresh-usage"');
		expect(html1109).toContain('id="btn-prev-page"');
		expect(html1109).toContain('id="btn-next-page"');
		expect(html1109).toContain('id="page-info"');
	});

	it("includes script logic for URL synchronization and resetting page to 1 on period/tab switch", () => {
		expect(html1109).toContain("history.pushState");
		expect(html1109).toContain("state.page = 1");
		expect(html1109).toContain('"/api/ladder/" + FORMAT + "/usage');
		expect(html1109).toContain('"/api/ladder/" + FORMAT + "/usage/periods"');
		expect(html1109).toContain("https://ygocdb.com/card/");
	});

	it("does not query usage data when no published period is available", async () => {
		const script = renderUsageDashboardPage("goat").match(/<script>([\s\S]*?)<\/script>/)?.[1];
		expect(script).toBeDefined();

		const domHandlers = new Map<string, () => void>();
		const elements = new Map<string, any>();
		const makeElement = () => ({
			innerHTML: "",
			textContent: "",
			value: "",
			style: { display: "" },
			classList: { add: jest.fn(), remove: jest.fn() },
			addEventListener: jest.fn(),
			appendChild: jest.fn(),
		});
		const documentMock = {
			getElementById: jest.fn((id: string) => {
				if (!elements.has(id)) elements.set(id, makeElement());
				return elements.get(id);
			}),
			querySelectorAll: jest.fn(() => []),
			createElement: jest.fn(() => makeElement()),
			addEventListener: jest.fn((event: string, handler: () => void) => {
				domHandlers.set(event, handler);
			}),
		};
		const fetchMock = jest.fn(async (url: string) => {
			if (url.includes("/usage/periods")) {
				return {
					ok: true,
					json: async () => ({ format: "goat", periods: [] }),
				};
			}
			return {
				ok: false,
				status: 404,
				json: async () => ({
					error: "Usage statistics not ready for format goat and period 2026H2",
				}),
			};
		});
		const windowMock = {
			location: { search: "", pathname: "/leaderboards/goat/usage" },
			addEventListener: jest.fn(),
		};
		const historyMock = { pushState: jest.fn() };

		new Function("fetch", "document", "window", "history", script!)(
			fetchMock,
			documentMock,
			windowMock,
			historyMock,
		);

		domHandlers.get("DOMContentLoaded")?.();
		await new Promise((resolve) => setImmediate(resolve));

		expect(fetchMock).toHaveBeenCalledTimes(1);
		expect(elements.get("usage-table-body")?.innerHTML).toContain("暂无可用的半年度统计");
		expect(elements.get("usage-table-body")?.innerHTML).not.toContain(
			"Usage statistics not ready",
		);
	});

	it("handles controller HTTP status codes correctly", () => {
		const controller = new UsageDashboardPageController();
		const res404: Partial<Response> = {
			status: jest.fn().mockReturnThis(),
			send: jest.fn().mockReturnThis(),
		};
		controller.run({ params: { format: "invalid" } } as unknown as Request, res404 as Response);
		expect(res404.status).toHaveBeenCalledWith(404);

		const res200: Partial<Response> = {
			status: jest.fn().mockReturnThis(),
			setHeader: jest.fn().mockReturnThis(),
			send: jest.fn().mockReturnThis(),
		};
		controller.run({ params: { format: "1109" } } as unknown as Request, res200 as Response);
		expect(res200.status).toHaveBeenCalledWith(200);
	});

	it("5.1 links named deck types to deck-detail with target='_blank' while leaving OTHERS without link", () => {
		expect(html1109).toContain("/deck-detail?deckTypeCode=");
		expect(html1109).toContain('target="_blank"');
		expect(html1109).toContain('d.code !== "OTHERS"');
	});
});
