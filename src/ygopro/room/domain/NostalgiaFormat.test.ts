import { GameMode } from "ygopro-msg-encode";
import { getNostalgiaFormat, NOSTALGIA_FORMAT_IDS } from "./NostalgiaFormat";

const expectedFormats = {
	"1103": { rule: 0, duelRule: 2, banListName: "OCG 1103" },
	"1109": { rule: 0, duelRule: 2, banListName: "OCG 1109" },
	goat: { rule: 1, duelRule: 1, banListName: "2005.04.01 W/O Exarion" },
} as const;

describe("NostalgiaFormat", () => {
	it.each(["1103", "1109", "goat"] as const)("defines the fixed %s OCG match environment", (id) => {
		const format = getNostalgiaFormat(id);
		const expected = expectedFormats[id];

		expect(format?.id).toBe(id);
		expect(format?.rule).toBe(expected.rule);
		expect(format?.duelRule).toBe(expected.duelRule);
		expect(format?.mode).toBe(GameMode.MATCH);
		expect(format?.startLp).toBe(8000);
		expect(format?.bestOf).toBe(3);
		expect(format?.banListName).toBe(expected.banListName);
	});

	it("exposes only immutable enabled format IDs", () => {
		expect(NOSTALGIA_FORMAT_IDS).toEqual(["1103", "1109", "goat"]);
		expect(Object.isFrozen(NOSTALGIA_FORMAT_IDS)).toBe(true);
		expect(getNostalgiaFormat("1104")).toBeNull();
	});
});
