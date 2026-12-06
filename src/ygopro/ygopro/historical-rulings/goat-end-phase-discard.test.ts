import { HistoricalRulingsDriver } from "@test-support/wasm/HistoricalRulingsDriver";
import {
	OcgcoreScriptConstants as C,
	YGOProMsgChainEnd,
	YGOProMsgChaining,
	YGOProMsgNewTurn,
} from "ygopro-msg-encode";

const THUNDER_DRAGON = 31786629;
const FORCED_REQUISITION = 74923978;
const RAIGEKI_BREAK = 4178474;
const NIGHT_ASSAILANT = 16226786;
const MANTICORE_OF_DARKNESS = 77121851;
const MAGICIAN_OF_FAITH = 31560081;
const VORSE_RAIDER = 14898066;
const SKULL_SERVANT = 32274490;

describe("GOAT end phase hand size adjustment", () => {
	it.each([true, false])("opens the discard response window with GOAT rules = %s", async (goat) => {
		const driver = await HistoricalRulingsDriver.create("goat");
		const duel = driver.createDuel();
		try {
			duel.place(0, {
				hand: [THUNDER_DRAGON, ...Array<number>(5).fill(SKULL_SERVANT)],
				szone: [{ code: FORCED_REQUISITION }],
				mzone: [{ code: SKULL_SERVANT }],
			});
			duel.place(1, {
				hand: [NIGHT_ASSAILANT],
				szone: [{ code: RAIGEKI_BREAK }],
				grave: [MAGICIAN_OF_FAITH],
			});
			const activated: number[] = [];
			duel.selectChainIndex = (msg) => {
				const code = [FORCED_REQUISITION, RAIGEKI_BREAK][activated.length];
				const index = msg.chains.findIndex((entry) => entry.code === code);
				if (index < 0 || code === undefined) return null;
				activated.push(code);
				return index;
			};
			duel.selectCardIndex = (msg) => {
				const index = msg.cards.findIndex((card) => card.code === THUNDER_DRAGON);
				return index < 0 ? 0 : index;
			};
			duel.start(1, goat ? "goat" : undefined);
			const messages = duel.runUntil((msg) => msg instanceof YGOProMsgNewTurn && msg.player === 1);
			const chains = messages.filter(
				(msg) => msg instanceof YGOProMsgChaining || msg instanceof YGOProMsgChainEnd,
			);
			expect(
				chains.map((msg) =>
					msg instanceof YGOProMsgChaining ? [msg.chainCount, msg.code] : "end",
				),
			).toEqual(
				goat
					? [[1, FORCED_REQUISITION], [2, RAIGEKI_BREAK], "end", [1, NIGHT_ASSAILANT], "end"]
					: [],
			);
			expect(duel.queryFieldCount(0, C.LOCATION_HAND)).toBe(6);
			expect(duel.queryFieldCount(1, C.LOCATION_HAND)).toBe(1);
		} finally {
			duel.endDuel();
			driver.finalize();
		}
	});

	it("special summons Manticore in the same End Phase after discarding it", async () => {
		const driver = await HistoricalRulingsDriver.create("goat");
		const duel = driver.createDuel();
		try {
			duel.place(0, {});
			duel.place(1, {
				hand: [MANTICORE_OF_DARKNESS, VORSE_RAIDER, ...Array<number>(4).fill(SKULL_SERVANT)],
			});
			duel.selectCardIndex = (msg) => {
				const index = msg.cards.findIndex((card) => card.code === MANTICORE_OF_DARKNESS);
				return index < 0 ? 0 : index;
			};
			duel.start(1, "goat");
			duel.runUntil((msg) => msg instanceof YGOProMsgNewTurn && msg.player === 1);
			const messages = duel.runUntil((msg) => msg instanceof YGOProMsgNewTurn && msg.player === 0);
			expect(messages.filter((msg) => msg instanceof YGOProMsgChaining)).toMatchObject([
				{ chainCount: 1, code: MANTICORE_OF_DARKNESS },
			]);
			expect(duel.queryFieldCount(1, C.LOCATION_MZONE)).toBe(1);
			expect(duel.queryFieldCount(1, C.LOCATION_HAND)).toBe(5);
		} finally {
			duel.endDuel();
			driver.finalize();
		}
	});

	it("checks the hand limit again when a discard trigger returns a card to hand", async () => {
		const driver = await HistoricalRulingsDriver.create("goat");
		const duel = driver.createDuel();
		try {
			duel.place(0, {
				hand: [NIGHT_ASSAILANT, ...Array<number>(5).fill(SKULL_SERVANT)],
				grave: [MAGICIAN_OF_FAITH],
			});
			duel.place(1, {});
			duel.selectCardIndex = (msg) => {
				const index = msg.cards.findIndex((card) => card.code === NIGHT_ASSAILANT);
				return index < 0 ? 0 : index;
			};
			duel.start(1, "goat");
			const messages = duel.runUntil((msg) => msg instanceof YGOProMsgNewTurn && msg.player === 1);
			expect(messages.filter((msg) => msg instanceof YGOProMsgChaining)).toMatchObject([
				{ chainCount: 1, code: NIGHT_ASSAILANT },
			]);
			expect(duel.queryFieldCount(0, C.LOCATION_HAND)).toBe(6);
			expect(duel.queryFieldCount(0, C.LOCATION_GRAVE)).toBe(2);
		} finally {
			duel.endDuel();
			driver.finalize();
		}
	});
});
