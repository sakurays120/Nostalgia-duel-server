import path from "node:path";
import { Request, Response } from "express";

const CALCULATOR_FILE = path.join(process.cwd(), "web", "duel", "calculator.html");

/** 决斗计算器：单文件离线页面，直接在浏览器打开即可使用。 */
export class DuelCalculatorPageController {
	async run(req: Request, res: Response): Promise<void> {
		const formatParam = req.params.format;
		const format = Array.isArray(formatParam) ? formatParam[0] : (formatParam ?? "");

		// 入口只在 goat 决斗专区提供。
		if (format !== "goat") {
			res.status(404).send("Not Found");
			return;
		}

		res.sendFile(CALCULATOR_FILE);
	}
}
