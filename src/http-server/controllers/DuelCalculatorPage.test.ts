import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { Request, Response } from "express";

import { DuelCalculatorPageController } from "./DuelCalculatorPageController";

const CALCULATOR = path.join(process.cwd(), "web", "duel", "calculator.html");

function fakeResponse(): {
	res: Response;
	status: () => number;
	text: () => string;
	sentFile: () => string;
} {
	let statusCode = 200;
	let payload = "";
	let file = "";
	const res = {
		status(code: number) {
			statusCode = code;
			return this;
		},
		send(data: unknown) {
			payload = String(data);
			return this;
		},
		sendFile(target: string) {
			file = target;
			return this;
		},
	} as unknown as Response;

	return { res, status: () => statusCode, text: () => payload, sentFile: () => file };
}

const requestFor = (format: string): Request => ({ params: { format } }) as unknown as Request;

describe("DuelCalculatorPageController", () => {
	it("serves the offline calculator for goat", async () => {
		const { res, sentFile } = fakeResponse();

		await new DuelCalculatorPageController().run(requestFor("goat"), res);

		expect(sentFile()).toBe(CALCULATOR);
		expect(existsSync(sentFile())).toBe(true);
	});

	it("returns 404 for other formats", async () => {
		for (const format of ["1103", "1109"]) {
			const { res, status } = fakeResponse();
			await new DuelCalculatorPageController().run(requestFor(format), res);
			expect(status()).toBe(404);
		}
	});
});

describe("calculator.html", () => {
	const html = readFileSync(CALCULATOR, "utf-8");

	it("stays under the 64KB budget", () => {
		// 科技风样式 + 数字轮 + 键盘 + 动画 + 两张透明 PNG 硬币全部内联
		expect(statSync(CALCULATOR).size).toBeLessThanOrEqual(64 * 1024);
	});

	it("is a single self-contained file with no external resources", () => {
		expect(html).not.toMatch(/<(script|link)[^>]+(src|href)=/i);
		// 唯一外链是查卡器 API 基址；其余资源仍全部内联
		expect(html).toContain("http://175.178.246.210:7922");
		expect(html.match(/http:\/\//g)).toHaveLength(1);
		expect(html).not.toContain("https://");
		// 卡背只允许用 CSS/SVG 绘制，不引用图片文件
		expect(html).not.toMatch(/url\(/);
	});

	it("switches calculator card detail between Chinese and original", () => {
		expect(html).toContain('data-lang="cn"');
		expect(html).toContain('data-lang="en"');
		expect(html).toContain('<i class="fi cn">中</i>');
		expect(html).toContain('<i class="fi en">EN</i>');
		expect(html).toContain("let cdLang='cn',cdCard=null");
		expect(html).toContain("const f=k=>cdLang==='cn'?c[k+'Cn']:c[k]");
		for (const field of ["desc", "intro", "faq", "rulings", "qas"]) {
			expect(html).toContain(`f('${field}')`);
		}
	});

	it("offers a format selector with a goat-only card lookup", () => {
		expect(html).toContain('<select id="fmt" title="卡片格式">');
		expect(html).toContain('<option value="goat">goat</option>');
		expect(html).toContain("fmt:'goat'");
		expect(html).toContain('<button id="cq"><i class="ico">查</i>卡片查询</button>');
		expect(html).toContain("S.fmt==='goat'?'':'none'");
		expect(html).toContain("'/api/card-db?format=goat&q='");
		expect(html).toContain("'&page='+cdPage+'&pageSize=30'");
		expect(html).toContain("fetch(API+'/api/card-db/'");
		expect(html).toContain('id="cdq"');
		expect(html).toContain('id="cdgrid"');
		expect(html).toContain('id="cdDetail"');
		expect(html).toContain('id="cd"');
		expect(html).toContain("if($('#cdDetail').style.display!=='none')showSearch()");
	});

	it("does not log display settings and keeps them on reset", () => {
		expect(html).not.toContain("type:'set'");
		expect(html).not.toContain("localStorage.removeItem(K)");
		expect(html).toContain("$('#fl').onclick=()=>{S.flip^=1;save();draw()}");
		expect(html).toContain("$('#mu').onclick=()=>{S.mu^=1;save();draw()");
		expect(html).toContain("$('#rs').onclick=()=>{if(confirm('确定重置？将重置双方血量并清空记录')){S.lp=[8000,8000];S.log=[];save()");
	});

	it("uses the shared circular icon style across controls", () => {
		expect(html).toContain(".ico{display:inline-flex");
		for (const icon of ["←", "⇄", "骰", "币", "记", "撤", "重", "查", "入", "伤", "复", "确"]) {
			expect(html).toContain(`class="ico">${icon}</i>`);
		}
	});

	it("links back to the goat leaderboard", () => {
		expect(html).toContain('<a class="bk" href="/leaderboards/goat"><i class="ico">←</i>返回</a>');
	});

	it("covers the core duel controls", () => {
		for (const label of ["撤销", "硬币", "骰子", "新决斗", "重置"]) {
			expect(html).toContain(label);
		}
		expect(html).toContain('data-k="00"');
	});

	it("orders the tool buttons and colours coin and dice", () => {
		const tools = html.match(/<div class="tools">([\s\S]*?)<\/div>/)?.[1] ?? "";
		expect([...tools.matchAll(/<button id="(\w+)"/g)].map((m) => m[1])).toEqual([
			"di", "co", "lg", "un", "rs", "cq",
		]);
		expect(tools).toContain('id="di" class="dice"');
		expect(tools).toContain('id="co" class="coin"');
		expect(html).toContain(".tools .coin{background:#d7b25a");
		expect(html).toContain(".tools .dice{background:#eaf6ff;color:#0a1c30");
		expect(html).toContain(".tools #rs{grid-column:span 2;background:#b3261e");
	});

	it("opens the keypad from each panel without quick-value buttons", () => {
		expect(html.match(/class="kv"><i class="ico">入<\/i>输入<\/button>/g)).toHaveLength(2);
		expect(html).not.toContain('class="vs"');
		expect(html).not.toContain('data-v="');
		expect(html).toContain("<div class=\"ops\"><button class=\"kv\"><i class=\"ico\">入</i>输入</button>");
	});

	it("shows a large victory dialog that closes on outside click", () => {
		expect(html).toContain("#bd .w{width:clamp(320px,50vw,720px)");
		expect(html).toContain("min-height:50vh");
		expect(html).toContain("#bd h2{font-size:clamp(24px,4vw,56px)");
		expect(html).toContain("if(e.target===$('#bd'))$('#bd').classList.remove('on')");
	});

	it("closes the record drawer when clicking outside", () => {
		expect(html).toContain("document.addEventListener('click'");
		expect(html).toContain("!e.target.closest('#log')");
		expect(html).toContain("!e.target.closest('#lg')");
	});

	it("ships an in-panel numeric keypad with damage and heal keys", () => {
		expect(html).toContain('class="d2"');
		expect(html).toContain('class="h2"');
		expect(html).toContain('<button id="sg" class="sg">−</button>');
		expect(html).toContain("id=\"pv\"");
	});

	it("centres the input button on half a row", () => {
		expect(html).toContain(".ops{display:flex;justify-content:center;width:100%}");
		expect(html).toContain(".ops .kv{width:50%");
	});

	it("switches the unit with the digit count and resets the pad on close", () => {
		expect(html).toContain("ph=buf.length<=1?'k':'o'");
		expect(html).toContain("ph==='k'&&raw<100?raw*1000:raw");
		expect(html).toContain("function resetPad(){buf='';ph='k';sign='-';paintPad()}");
		expect(html).toContain("function closePad(){$('#pad').classList.remove('on');resetPad()}");
		expect(html).toContain("if(e.target.classList.contains('d2'))return setSign('-')");
		expect(html).toContain("if(e.target.classList.contains('h2'))return setSign('+')");
	});

	it("uses the neon tech skin with translucent panels and tube digits", () => {
		expect(html).toContain("--bg:#031024");
		expect(html).toContain("--tube:#8ff2ff");
		expect(html).toContain("clip-path:polygon(");
		expect(html).toContain('content:"LIFE POINT"');
		expect(html).toContain('content:"DUEL TIME"');
		expect(html).toContain('class="rl"');
		expect(html).toContain("translateY(-'+Number(txt[k]||0)+'em)");
	});

	it("inlines transparent PNG coin faces for the toss", () => {
		expect(html.match(/data:image\/png;base64,/g)).toHaveLength(2);
		expect(html).toContain("const CB=\"data:image/png;base64,");
		expect(html).toContain(",CF=\"data:image/png;base64,");
		expect(html).toContain("function fxIcon(kind,face)");
		expect(html).toContain("kind==='coin'?(r==='正面'?'front':'back'):r");
		expect(html).not.toContain("🌑");
	});

	it("animates coin and dice results with auto-dismiss", () => {
		expect(html).toContain("@keyframes toss");
		expect(html).toContain("@keyframes roll");
		expect(html).toContain("setTimeout(closeFx,5000)");
		expect(html).toContain("box.classList.add('done')");
	});

	it("records every action and rolls back both life totals", () => {
		for (const type of ["lp", "undo", "rollback"]) {
			expect(html).toContain(`type:'${type}'`);
		}
		expect(html).toContain("push({type:kind");
		expect(html).toContain("playFx('coin')");
		expect(html).toContain("playFx('dice')");
		expect(html).toContain("x.before.slice()");
		expect(html).toContain("S.lp=x.lp.slice()");
	});

	it("ships one neon tech skin with no theme or background selector", () => {
		expect(html).toContain('<body data-t="k">');
		expect(html).not.toContain("暗黑卡背");
		expect(html).not.toContain("赛事");
		expect(html).not.toContain('id="th"');
		expect(html).not.toContain('id="bg"');
		expect(html).not.toContain("data-bg=");
		expect(html).not.toContain("@keyframes bgpan");
		expect(html).toContain("data-flip");
	});

	it("lays out three columns on landscape phones and tablets", () => {
		expect(html).toContain("orientation:landscape");
		expect(html).toContain("max-height:620px");
		expect(html).toContain("screen.orientation.lock");
	});

	it("persists the duel in localStorage and synthesises audio at runtime", () => {
		expect(html).toContain("localStorage");
		expect(html).toContain("AudioContext");
	});

	it("has a valid inline script", () => {
		const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1] ?? "";
		expect(script.length).toBeGreaterThan(0);
		expect(() => new Function(script)).not.toThrow();
	});
});
