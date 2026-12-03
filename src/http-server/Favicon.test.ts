import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const FAVICON = path.join(process.cwd(), "web", "duel", "favicon.ico");

describe("favicon", () => {
	it("exists as a real ICO file", () => {
		expect(existsSync(FAVICON)).toBe(true);
		expect([...readFileSync(FAVICON).subarray(0, 4)]).toEqual([0, 0, 1, 0]);
	});

	it("is served by the HTTP server for every page", () => {
		const server = readFileSync(path.join(process.cwd(), "src", "http-server", "Server.ts"), "utf8");
		expect(server).toContain('app.get("/favicon.ico"');
		expect(server).toContain('"web", "duel", "favicon.ico"');
	});
});
