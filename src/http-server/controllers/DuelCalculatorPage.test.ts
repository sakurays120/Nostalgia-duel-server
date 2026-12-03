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

	it("stays under the 20KB budget", () => {
		// 15 款科技背景（3 主题 × 5）全部内联为纯 CSS 渐变，仍保持单文件离线可用
		expect(statSync(CALCULATOR).size).toBeLessThanOrEqual(20 * 1024);
	});

	it("is a single self-contained file with no external resources", () => {
		expect(html).not.toMatch(/<(script|link)[^>]+(src|href)=/i);
		expect(html).not.toContain("http://");
		expect(html).not.toContain("https://");
		// 卡背只允许用 CSS/SVG 绘制，不引用图片文件
		expect(html).not.toMatch(/url\(/);
	});

	it("covers the core duel controls", () => {
		for (const label of ["伤害 −", "回复 +", "½", "撤销", "硬币", "骰子", "新决斗", "重置"]) {
			expect(html).toContain(label);
		}
		expect(html).toContain('data-v="1000"');
		expect(html).toContain('type="number"');
	});

	it("ships three switchable themes and a facing-mode toggle", () => {
		expect(html).toContain('[data-t=k]');
		expect(html).toContain('[data-t=s]');
		expect(html).toContain("data-flip");
	});

	it("ships five technology backgrounds per theme", () => {
		for (const theme of ["d", "k", "s"]) {
			for (let variant = 1; variant <= 5; variant++) {
				expect(html).toContain(`[data-bg=${theme}${variant}]`);
			}
		}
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
