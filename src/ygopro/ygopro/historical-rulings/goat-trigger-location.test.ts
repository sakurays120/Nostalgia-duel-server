import { HistoricalRulingsDriver } from "@test-support/wasm/HistoricalRulingsDriver";
import {
	IdleCmdType,
	OcgcoreScriptConstants as C,
	YGOProMsgChainEnd,
	YGOProMsgChaining,
	YGOProMsgNewTurn,
	type YGOProMsgBase,
} from "ygopro-msg-encode";

const COMPULSORY_EVACUATION_DEVICE = 94192409;
const DESERT_SUNLIGHT = 93747864;
const MAGICIAN_OF_FAITH = 31560081;
const FEATHER_OF_THE_PHOENIX = 49140998;
const NIGHT_ASSAILANT = 16226786;
const DARK_HOLE = 53129443;
const BOOK_OF_MOON = 14087893;
const PETEN_THE_DARK_CLOWN = 52624755;
const RAIGEKI_BREAK = 4178474;
const SKULL_SERVANT = 32274490;

function chainTimeline(messages: YGOProMsgBase[]) {
	return messages
		.filter((msg) => msg instanceof YGOProMsgChaining || msg instanceof YGOProMsgChainEnd)
		.map((msg) => (msg instanceof YGOProMsgChaining ? [msg.chainCount, msg.code] : "end"));
}

describe("GOAT trigger location between chains", () => {
	it.each([
		{ goat: true, flip: true, triggers: true },
		{ goat: false, flip: true, triggers: false },
		{ goat: true, flip: false, triggers: false },
	])("handles a monster returned to the hand ($goat, flip $flip)", async ({
		goat,
		flip,
		triggers,
	}) => {
		const driver = await HistoricalRulingsDriver.create("goat");
		const duel = driver.createDuel();
		try {
			duel.place(0, { szone: [{ code: COMPULSORY_EVACUATION_DEVICE }] });
			duel.place(1, {
				szone: flip ? [{ code: DESERT_SUNLIGHT }] : [],
				grave: [DARK_HOLE],
				mzone: [{ code: MAGICIAN_OF_FAITH, position: C.POS_FACEDOWN_DEFENSE }],
			});
			let compulsoryActivated = false;
			duel.idleAction = (msg) => {
				const trap = msg.activatableCards.find(
					(card) => card.code === COMPULSORY_EVACUATION_DEVICE,
				);
				if (trap) {
					compulsoryActivated = true;
					return msg.prepareResponse(IdleCmdType.ACTIVATE, trap);
				}
				return msg.prepareResponse(IdleCmdType.TO_EP);
			};
			duel.selectChainIndex = (msg) => {
				const index = msg.chains.findIndex(
					(entry) => entry.forced || (compulsoryActivated && entry.code === DESERT_SUNLIGHT),
				);
				return index < 0 ? null : index;
			};
			duel.start(1, goat ? "goat" : undefined);
			const messages = duel.runUntil((msg) => msg instanceof YGOProMsgNewTurn && msg.player === 1);
			expect(chainTimeline(messages)).toEqual([
				[1, COMPULSORY_EVACUATION_DEVICE],
				...(flip ? [[2, DESERT_SUNLIGHT]] : []),
				"end",
				...(triggers ? [[1, MAGICIAN_OF_FAITH], "end"] : []),
			]);
			if (triggers) {
				expect(
					messages.find(
						(msg) => msg instanceof YGOProMsgChaining && msg.code === MAGICIAN_OF_FAITH,
					),
				).toMatchObject({
					location: C.LOCATION_HAND,
					chainCardLocation: { location: C.LOCATION_MZONE },
				});
			}
			expect(duel.queryFieldCount(1, C.LOCATION_MZONE)).toBe(0);
			expect(duel.queryFieldCount(1, C.LOCATION_HAND)).toBe(triggers ? 2 : 1);
			expect(duel.queryFieldCount(1, C.LOCATION_GRAVE)).toBe((flip ? 1 : 0) + (triggers ? 0 : 1));
		} finally {
			duel.endDuel();
			driver.finalize();
		}
	});

	it.each([true, false])("handles Night Assailant on top of the deck (GOAT %s)", async (goat) => {
		const driver = await HistoricalRulingsDriver.create("goat");
		const duel = driver.createDuel();
		try {
			duel.place(0, {
				hand: [FEATHER_OF_THE_PHOENIX, NIGHT_ASSAILANT],
				grave: [MAGICIAN_OF_FAITH],
			});
			duel.place(1, {});
			duel.idleAction = (msg) => {
				const spell = msg.activatableCards.find((card) => card.code === FEATHER_OF_THE_PHOENIX);
				return spell
					? msg.prepareResponse(IdleCmdType.ACTIVATE, spell)
					: msg.prepareResponse(IdleCmdType.TO_EP);
			};
			const selected: number[] = [];
			duel.selectCardIndex = (msg) => {
				const assailant = msg.cards.findIndex((card) => card.code === NIGHT_ASSAILANT);
				const index = assailant < 0 ? 0 : assailant;
				selected.push(msg.cards[index]!.code);
				return index;
			};
			duel.start(1, goat ? "goat" : undefined);
			const messages = duel.runUntil((msg) => msg instanceof YGOProMsgNewTurn && msg.player === 1);
			expect(chainTimeline(messages)).toEqual([
				[1, FEATHER_OF_THE_PHOENIX],
				"end",
				...(goat ? [[1, NIGHT_ASSAILANT], "end"] : []),
			]);
			expect(selected).toEqual([
				NIGHT_ASSAILANT,
				NIGHT_ASSAILANT,
				...(goat ? [MAGICIAN_OF_FAITH] : []),
			]);
			if (goat) {
				expect(
					messages.find((msg) => msg instanceof YGOProMsgChaining && msg.code === NIGHT_ASSAILANT),
				).toMatchObject({
					location: C.LOCATION_DECK,
					sequence: 0xff,
					chainCardLocation: { location: C.LOCATION_GRAVE },
				});
			}
			const deckCount = duel.queryFieldCount(0, C.LOCATION_DECK);
			expect(duel.queryCard(0, C.LOCATION_DECK, deckCount - 1).card?.code).toBe(NIGHT_ASSAILANT);
			expect(duel.queryFieldCount(0, C.LOCATION_HAND)).toBe(goat ? 2 : 1);
		} finally {
			duel.endDuel();
			driver.finalize();
		}
	});

	it("keeps a flip trigger when the monster is set again before activation", async () => {
		const driver = await HistoricalRulingsDriver.create("goat");
		const duel = driver.createDuel();
		try {
			duel.place(0, { hand: [BOOK_OF_MOON], szone: [{ code: BOOK_OF_MOON }] });
			duel.place(1, {
				szone: [{ code: DESERT_SUNLIGHT }],
				mzone: [{ code: MAGICIAN_OF_FAITH }],
				grave: [DARK_HOLE],
			});
			let nextResponse: number | undefined;
			duel.idleAction = (msg) => {
				const book = msg.activatableCards.find((card) => card.code === BOOK_OF_MOON);
				if (book) {
					nextResponse = DESERT_SUNLIGHT;
					return msg.prepareResponse(IdleCmdType.ACTIVATE, book);
				}
				return msg.prepareResponse(IdleCmdType.TO_EP);
			};
			duel.selectChainIndex = (msg) => {
				const index = msg.chains.findIndex((entry) => entry.forced || entry.code === nextResponse);
				if (index < 0) return null;
				nextResponse = nextResponse === DESERT_SUNLIGHT ? BOOK_OF_MOON : undefined;
				return index;
			};
			duel.start(1, "goat");
			const messages = duel.runUntil((msg) => msg instanceof YGOProMsgNewTurn && msg.player === 1);
			expect(chainTimeline(messages)).toEqual([
				[1, BOOK_OF_MOON],
				[2, DESERT_SUNLIGHT],
				[3, BOOK_OF_MOON],
				"end",
				[1, MAGICIAN_OF_FAITH],
				"end",
			]);
			expect(duel.queryCard(1, C.LOCATION_MZONE, 0).card).toMatchObject({
				code: MAGICIAN_OF_FAITH,
				position: C.POS_FACEDOWN_DEFENSE,
			});
			expect(duel.queryFieldCount(1, C.LOCATION_HAND)).toBe(1);
		} finally {
			duel.endDuel();
			driver.finalize();
		}
	});

	it.each([
		true,
		false,
	])("still enforces optional when timing (destruction at CL2 %s)", async (missesTiming) => {
		const driver = await HistoricalRulingsDriver.create("goat");
		const duel = driver.createDuel();
		try {
			duel.place(0, {
				szone: missesTiming ? [{ code: COMPULSORY_EVACUATION_DEVICE }] : [],
				mzone: [{ code: SKULL_SERVANT }],
			});
			duel.place(1, {
				szone: [{ code: RAIGEKI_BREAK }],
				hand: [SKULL_SERVANT],
				mzone: [{ code: PETEN_THE_DARK_CLOWN }],
				deck: [PETEN_THE_DARK_CLOWN],
			});
			let canActivateBreak = !missesTiming;
			duel.idleAction = (msg) => {
				const trap = msg.activatableCards.find(
					(card) => card.code === COMPULSORY_EVACUATION_DEVICE,
				);
				if (trap) {
					canActivateBreak = true;
					return msg.prepareResponse(IdleCmdType.ACTIVATE, trap);
				}
				return msg.prepareResponse(IdleCmdType.TO_EP);
			};
			duel.selectChainIndex = (msg) => {
				const index = msg.chains.findIndex(
					(entry) =>
						entry.code === PETEN_THE_DARK_CLOWN ||
						(canActivateBreak && entry.code === RAIGEKI_BREAK),
				);
				return index < 0 ? null : index;
			};
			duel.selectCardIndex = (msg) => {
				const target = msg.player === 0 ? SKULL_SERVANT : PETEN_THE_DARK_CLOWN;
				const index = msg.cards.findIndex((card) => card.code === target);
				return index < 0 ? 0 : index;
			};
			duel.start(1, "goat");
			const messages = duel.runUntil((msg) => msg instanceof YGOProMsgNewTurn && msg.player === 1);
			expect(chainTimeline(messages)).toEqual(
				missesTiming
					? [[1, COMPULSORY_EVACUATION_DEVICE], [2, RAIGEKI_BREAK], "end"]
					: [[1, RAIGEKI_BREAK], "end", [1, PETEN_THE_DARK_CLOWN], "end"],
			);
			expect(duel.queryFieldCount(1, C.LOCATION_MZONE)).toBe(missesTiming ? 0 : 1);
		} finally {
			duel.endDuel();
			driver.finalize();
		}
	});
});
