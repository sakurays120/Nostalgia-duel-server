import { HistoricalRulingsDriver } from "@test-support/wasm/HistoricalRulingsDriver";
import { IdleCmdType, YGOProMsgChainEnd, YGOProMsgChaining } from "ygopro-msg-encode";

const SANGAN = 26202165;
const THESTALOS = 26205777;
const SOUL_EXCHANGE = 68005187;
const SKULL_SERVANT = 32274490;
const DARK_HOLE = 53129443;
const WITCH = 78010363;

describe("GOAT forced trigger order", () => {
	it.each([
		false,
		true,
	])("queues the tribute before the summon, with Soul Exchange = %s", async (exchange) => {
		const driver = await HistoricalRulingsDriver.create("goat");
		const duel = driver.createDuel();
		try {
			duel.place(0, {
				hand: exchange ? [THESTALOS, SOUL_EXCHANGE] : [THESTALOS],
				mzone: exchange ? [] : [{ code: SANGAN }],
			});
			duel.place(1, { hand: [SKULL_SERVANT], mzone: exchange ? [{ code: SANGAN }] : [] });
			duel.idleAction = (msg) => {
				const spell = msg.activatableCards.find((card) => card.code === SOUL_EXCHANGE);
				if (spell) return msg.prepareResponse(IdleCmdType.ACTIVATE, spell);
				const monarch = msg.summonableCards.find((card) => card.code === THESTALOS);
				expect(monarch).toBeDefined();
				return msg.prepareResponse(IdleCmdType.SUMMON, monarch);
			};
			duel.selectChainIndex = (msg) => {
				expect(msg.chains.filter((entry) => entry.forced)).toHaveLength(0);
				return null;
			};
			duel.start(1, "goat");
			if (exchange) duel.runUntil((msg) => msg instanceof YGOProMsgChainEnd);
			const messages = duel.runUntil((msg) => msg instanceof YGOProMsgChainEnd);
			expect(messages.filter((msg) => msg instanceof YGOProMsgChaining)).toMatchObject([
				{ chainCount: 1, code: SANGAN },
				{ chainCount: 2, code: THESTALOS },
			]);
		} finally {
			duel.endDuel();
			driver.finalize();
		}
	});

	it.each([
		SANGAN,
		WITCH,
	])("lets the player choose %i first when both cards are sent together", async (first) => {
		const driver = await HistoricalRulingsDriver.create("goat");
		const duel = driver.createDuel();
		try {
			duel.place(0, { hand: [DARK_HOLE], mzone: [{ code: SANGAN }, { code: WITCH }] });
			duel.place(1, {});
			duel.idleAction = (msg) => {
				const spell = msg.activatableCards.find((card) => card.code === DARK_HOLE);
				expect(spell).toBeDefined();
				return msg.prepareResponse(IdleCmdType.ACTIVATE, spell);
			};
			duel.selectChainIndex = (msg) => {
				const forced = msg.chains.filter((entry) => entry.forced).map((entry) => entry.code);
				if (!forced.length) return null;
				expect(forced).toEqual(expect.arrayContaining([SANGAN, WITCH]));
				return msg.chains.findIndex((entry) => entry.forced && entry.code === first);
			};
			duel.start(1, "goat");
			duel.runUntil((msg) => msg instanceof YGOProMsgChainEnd);
			const messages = duel.runUntil((msg) => msg instanceof YGOProMsgChainEnd);
			expect(messages.filter((msg) => msg instanceof YGOProMsgChaining)).toMatchObject([
				{ chainCount: 1, code: first },
				{ chainCount: 2, code: first === SANGAN ? WITCH : SANGAN },
			]);
		} finally {
			duel.endDuel();
			driver.finalize();
		}
	});
});
