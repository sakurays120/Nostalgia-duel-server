import { Request, Response } from "express";
import { CardSearchPageController, renderCardSearchPage } from "./CardSearchPageController";

function fakeResponse(): { res: Response; status: () => number; body: () => string } {
	let statusCode = 200;
	let payload = "";
	const res = {
		status(code: number) {
			statusCode = code;
			return this;
		},
		send(data: unknown) {
			payload = String(data);
			return this;
		},
		setHeader() {
			return this;
		},
	} as unknown as Response;

	return { res, status: () => statusCode, body: () => payload };
}

function requestWithFormat(format: string): Request {
	return { params: { format } } as unknown as Request;
}

describe("CardSearchPage", () => {
	const html = renderCardSearchPage("goat");

	it("renders the search filters and paging controls", () => {
		expect(html).toContain('id="q"');
		expect(html).toContain('id="kind"');
		expect(html).toContain('id="attribute"');
		expect(html).toContain('id="race"');
		expect(html).toContain('id="level"');
		expect(html).toContain('id="atkMin"');
		expect(html).toContain('id="atkMax"');
		expect(html).toContain('id="btn-search"');
		expect(html).toContain('id="btn-reset"');
		expect(html).toContain('id="btn-prev"');
		expect(html).toContain('id="btn-next"');
	});

	it("puts the card detail on the left and the toolbar above the results", () => {
		// 左侧固定详情栏，右侧为搜索 + 筛选 + 结果
		expect(html).toContain("grid-template-columns: var(--detail-w) minmax(0, 1fr)");
		expect(html.indexOf('id="detail"')).toBeLessThan(html.indexOf('class="content"'));
		expect(html.indexOf('class="toolbar"')).toBeLessThan(html.indexOf('id="grid"'));
		// 搜索框与筛选同处一条工具栏
		expect(html).toContain('<div class="search">');
		expect(html).toContain('placeholder="搜索卡名或卡号，回车确认"');
	});

	it("keeps the detail column visible on desktop and as a sheet on phones", () => {
		expect(html).toContain("position: sticky; top: 72px;");
		expect(html).toContain("transform: translateY(102%)");
		expect(html).toContain(".detail.open { transform: translateY(0); }");
		expect(html).toContain("function isMobile()");
	});

	it("puts the card detail on the left and the toolbar above the results", () => {
		// 左侧固定详情栏，右侧为搜索 + 筛选 + 结果
		expect(html).toContain("grid-template-columns: var(--detail-w) minmax(0, 1fr)");
		expect(html.indexOf('id="detail"')).toBeLessThan(html.indexOf('class="content"'));
		expect(html.indexOf('class="toolbar"')).toBeLessThan(html.indexOf('id="grid"'));
		// 搜索框与筛选同处一条工具栏
		expect(html).toContain('<div class="search">');
		expect(html).toContain('placeholder="搜索卡名或卡号，回车确认"');
	});

	it("keeps the detail column visible on desktop and as a sheet on phones", () => {
		expect(html).toContain("position: sticky; top: 72px;");
		expect(html).toContain("transform: translateY(102%)");
		expect(html).toContain(".detail.open { transform: translateY(0); }");
		expect(html).toContain("function isMobile()");
	});

	it("uses circular icons on search and page controls", () => {
		expect(html).toContain(".ico { display: inline-flex;");
		expect(html).toContain('id="btn-search"><i class="ico">查</i>搜索</button>');
		expect(html).toContain('id="btn-reset"><i class="ico">重</i>重置</button>');
		expect(html).toContain('id="btn-prev"><i class="ico">←</i>上一页</button>');
		expect(html).toContain('id="btn-next"><i class="ico">→</i>下一页</button>');
	});

	it("switches card detail between Chinese and original text", () => {
		expect(html).toContain("detail-title");
		expect(html).toContain('class="tag"');
		expect(html).toContain('class="lang-btn active" data-lang="cn"');
		expect(html).toContain('data-lang="en"');
		expect(html).toContain('<i class="fi cn">中</i>');
		expect(html).toContain('<i class="fi en">EN</i>');
		expect(html).toContain("var detailLang = 'cn'");
		expect(html).toContain("card[key + 'Cn'] : card[key]");
		for (const section of ["卡片效果", "效果介绍", "常见问题", "卡片规则", "卡片问题"]) {
			expect(html).toContain(section);
		}
		for (const field of ["desc", "intro", "faq", "rulings", "qas"]) {
			expect(html).toContain(`langField(card, "${field}")`);
		}
	});

	it("loads artwork from the goat card image directory at a 59:86 ratio", () => {
		expect(html).toContain('var CARD_IMAGE_BASE = "/cards/card_img_full/goat";');
		expect(html).toContain("aspect-ratio: 59 / 86");
		expect(html).toContain('function imageUrl(cardId) { return CARD_IMAGE_BASE + "/" + cardId + ".webp"; }');
	});

	it("scopes every request to the goat format", () => {
		expect(html).toContain('var FORMAT = "goat";');
		expect(html).toContain('params.set("format", FORMAT);');
		expect(html).toContain('"?format=" + encodeURIComponent(FORMAT)');
	});

	it("scopes every request to the goat format", () => {
		expect(html).toContain('var FORMAT = "goat";');
		expect(html).toContain('params.set("format", FORMAT);');
		expect(html).toContain('"?format=" + encodeURIComponent(FORMAT)');
	});

	it("queries the card database API only", () => {
		expect(html).toContain('fetch("/api/card-db?" + collectQuery())');
		expect(html).toContain(
			'fetch("/api/card-db/" + encodeURIComponent(cardId) + "?format=" + encodeURIComponent(FORMAT))',
		);
		expect(html).not.toContain("/api/cards");
	});

	it("returns 404 for formats other than goat", async () => {
		const notGoat = fakeResponse();
		await new CardSearchPageController().run(requestWithFormat("1109"), notGoat.res);
		expect(notGoat.status()).toBe(404);
	});

	it("serves the page for goat", async () => {
		const goat = fakeResponse();
		await new CardSearchPageController().run(requestWithFormat("goat"), goat.res);
		expect(goat.status()).toBe(200);
		expect(goat.body()).toContain("goat 查卡器");
	});
});
