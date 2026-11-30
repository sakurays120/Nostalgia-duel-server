import { HistoricalRulingsDriver } from "@test-support/wasm/HistoricalRulingsDriver";
import {
	BattleCmdType,
	IdleCmdType,
	OcgcoreScriptConstants as C,
	YGOProMsgAttack,
	YGOProMsgChainEnd,
	YGOProMsgChaining,
	YGOProMsgSelectEffectYn,
} from "ygopro-msg-encode";

const ORDEAL = 39537362;
const BOX = 21598948;
const DARK_SOUL = 52860176;
const SKULL_SERVANT = 32274490;
const DARK_MAGICIAN = 46986414;
const KURIBOH = 40640057;
const MIND_CONTROL = 37520316;
const SNATCH_STEAL = 45986603;
const CALL_OF_THE_HAUNTED = 97077563;

describe("GOAT battle and control rulings", () => {
	it.each([
		[ORDEAL, true],
		[BOX, true],
		[ORDEAL, false],
		[BOX, false],
	])("offers trap %i at battle start and handles acceptance %s", async (code, acceptAtStart) => {
		const driver = await HistoricalRulingsDriver.create("goat");
		const duel = driver.createDuel();
		try {
			duel.place(0, { hand: [SKULL_SERVANT], szone: [{ code }] });
			duel.place(1, { mzone: [{ code: DARK_MAGICIAN }] });
			let offeredAtStart = false;
			let attackDeclared = false;
			duel.idleAction = (msg) =>
				msg.prepareResponse(
					duel.turnPlayer === 1 && msg.canBp ? IdleCmdType.TO_BP : IdleCmdType.TO_EP,
				);
			duel.selectChainIndex = (msg) => {
				const index = msg.chains.findIndex((entry) => entry.code === code);
				if (index < 0) return null;
				if (duel.phase === C.PHASE_BATTLE_START && !attackDeclared) {
					offeredAtStart ||= msg.specialCount > 0;
					return acceptAtStart ? index : null;
				}
				return attackDeclared ? index : null;
			};
			duel.battleAction = (msg) => {
				const attacker = msg.attackableCards[0];
				if (!attacker) return msg.prepareResponse(BattleCmdType.TO_EP);
				attackDeclared = true;
				return msg.prepareResponse(BattleCmdType.ATTACK, attacker);
			};
			duel.start(1, "goat");
			const messages = duel.runUntil((msg) => msg instanceof YGOProMsgChainEnd);
			expect(offeredAtStart).toBe(true);
			expect(messages.some((msg) => msg instanceof YGOProMsgAttack)).toBe(!acceptAtStart);
			expect(messages.some((msg) => msg instanceof YGOProMsgSelectEffectYn)).toBe(false);
			expect(
				messages.filter((msg) => msg instanceof YGOProMsgChaining).map((msg) => msg.code),
			).toEqual([code]);

			if (acceptAtStart) {
				const attack = duel.runUntil(
					(msg) => msg instanceof YGOProMsgChaining && msg.code === code,
				);
				expect(attack.some((msg) => msg instanceof YGOProMsgAttack)).toBe(true);
				expect(attack.at(-1)).toBeInstanceOf(YGOProMsgChaining);
			}
		} finally {
			duel.endDuel();
			driver.finalize();
		}
	});

	it.each([
		[false, 2],
		[true, 3],
	])("fills all remaining zones when the last zone is taken: %s (destroys %i)", async (fillLastZone, destroyedCount) => {
		const driver = await HistoricalRulingsDriver.create("goat");
		const duel = driver.createDuel();
		try {
			duel.place(0, {
				mzone: [{ code: DARK_SOUL }, ...Array.from({ length: 4 }, () => ({ code: DARK_MAGICIAN }))],
				...(fillLastZone && { szone: [{ code: CALL_OF_THE_HAUNTED }], grave: [DARK_MAGICIAN] }),
			});
			duel.place(1, {
				mzone: [{ code: SKULL_SERVANT }, { code: KURIBOH }, { code: SKULL_SERVANT }],
			});
			let activated = false;
			duel.selectChainIndex = (msg) => {
				const index = msg.chains.findIndex((entry) => entry.code === CALL_OF_THE_HAUNTED);
				return activated && index >= 0 ? index : null;
			};
			let selected = false;
			duel.idleAction = (msg) => {
				const soul = msg.activatableCards.find((card) => card.code === DARK_SOUL);
				expect(soul).toBeDefined();
				activated = true;
				return msg.prepareResponse(IdleCmdType.ACTIVATE, soul);
			};
			duel.selectCardIndices = (msg) => {
				if (fillLastZone) {
					return [msg.cards.findIndex((card) => card.code === DARK_MAGICIAN)];
				}
				expect(msg).toMatchObject({ player: 0, min: 1, max: 1, cancelable: 0 });
				expect(msg.cards).toHaveLength(3);
				const index = msg.cards.findIndex((card) => card.code === KURIBOH);
				expect(index).toBeGreaterThanOrEqual(0);
				selected = true;
				return [index];
			};
			duel.start(1, "goat");
			duel.runUntil((msg) => msg instanceof YGOProMsgChainEnd);
			expect(selected).toBe(!fillLastZone);
			expect(duel.queryCard(0, C.LOCATION_MZONE, 0).card?.code).toBe(
				fillLastZone ? DARK_MAGICIAN : KURIBOH,
			);
			expect(duel.queryFieldCount(0, C.LOCATION_MZONE)).toBe(5);
			expect(duel.queryFieldCount(1, C.LOCATION_MZONE)).toBe(0);
			expect(duel.queryFieldCount(1, C.LOCATION_GRAVE)).toBe(destroyedCount);
		} finally {
			duel.endDuel();
			driver.finalize();
		}
	});

	it.each([
		MIND_CONTROL,
		SNATCH_STEAL,
	])("destroys the target of %i when a chain fills the last monster zone", async (code) => {
		const driver = await HistoricalRulingsDriver.create("goat");
		const duel = driver.createDuel();
		try {
			duel.place(0, {
				mzone: Array.from({ length: 4 }, () => ({ code: DARK_MAGICIAN })),
				hand: [code],
				szone: [{ code: CALL_OF_THE_HAUNTED }],
				grave: [DARK_MAGICIAN],
			});
			duel.place(1, { mzone: [{ code: SKULL_SERVANT }] });
			let activated = false;
			duel.idleAction = (msg) => {
				const spell = msg.activatableCards.find((card) => card.code === code);
				expect(spell).toBeDefined();
				activated = true;
				return msg.prepareResponse(IdleCmdType.ACTIVATE, spell);
			};
			duel.selectChainIndex = (msg) => {
				const index = msg.chains.findIndex((entry) => entry.code === CALL_OF_THE_HAUNTED);
				return activated && index >= 0 ? index : null;
			};
			duel.start(1, "goat");
			const messages = duel.runUntil((msg) => msg instanceof YGOProMsgChainEnd);
			expect(
				messages.filter((msg) => msg instanceof YGOProMsgChaining).map((msg) => msg.code),
			).toEqual([code, CALL_OF_THE_HAUNTED]);
			expect(duel.queryFieldCount(0, C.LOCATION_MZONE)).toBe(5);
			expect(duel.queryFieldCount(1, C.LOCATION_MZONE)).toBe(0);
			expect(duel.queryFieldCount(1, C.LOCATION_GRAVE)).toBe(1);
		} finally {
			duel.endDuel();
			driver.finalize();
		}
	});
});
