import {
	HistoricalRulingsDriver,
	type HistoricalTestDuel,
} from "@test-support/wasm/HistoricalRulingsDriver";
import {
	BattleCmdType,
	IdleCmdType,
	OcgcoreScriptConstants as C,
	YGOProMsgChainEnd,
	YGOProMsgChaining,
	YGOProMsgDamage,
	YGOProMsgDamageStepStart,
	YGOProMsgHint,
	YGOProMsgNewTurn,
	YGOProMsgPayLpCost,
} from "ygopro-msg-encode";

const GOAT = "goat";
const DARK_ELF = 21417692;
const BLUE_EYES = 89631139;
const REVIVED_MONSTER = 41392891;
const CALL_OF_THE_HAUNTED = 97077563;
const MAGIC_CYLINDER = 62279055;
const SAKURETSU_ARMOR = 56120475;
const THOUSAND_EYES_IDOL = 27125110;

async function withDuel(run: (duel: HistoricalTestDuel) => void) {
	const driver = await HistoricalRulingsDriver.create("1103", GOAT);
	const duel = driver.createDuel();
	try {
		duel.idleAction = (msg) =>
			msg.prepareResponse(
				duel.turnPlayer === 1 && msg.canBp ? IdleCmdType.TO_BP : IdleCmdType.TO_EP,
			);
		run(duel);
	} finally {
		duel.endDuel();
		driver.finalize();
	}
}

function finishBattle(duel: HistoricalTestDuel, format: "goat" | undefined) {
	duel.start(1, format);
	return duel.runUntil((msg) => msg instanceof YGOProMsgNewTurn && duel.turn >= 4);
}

describe("GOAT battle rulings on the bundled WASM", () => {
	it("resolves battle damage triggers before the flip effect chain", async () => {
		const airknight = 18036057;
		const manEaterBug = 54652250;
		await withDuel((duel) => {
			duel.place(1, { mzone: [{ code: airknight }] });
			duel.place(0, {
				mzone: [{ code: manEaterBug, position: C.POS_FACEDOWN_DEFENSE }],
			});
			duel.battleAction = (msg) => {
				const attacker = msg.attackableCards[0];
				return attacker
					? msg.prepareResponse(BattleCmdType.ATTACK, attacker)
					: msg.prepareResponse(BattleCmdType.TO_EP);
			};
			const messages = finishBattle(duel, GOAT);
			const timing = messages.flatMap((msg): (number | string)[] => {
				if (msg instanceof YGOProMsgDamage) return ["damage"];
				if (msg instanceof YGOProMsgChaining) return [msg.code];
				if (msg instanceof YGOProMsgChainEnd) return ["chain end"];
				return [];
			});
			expect(timing).toEqual(["damage", airknight, "chain end", manEaterBug, "chain end"]);
		});
	});

	it("does not offer My Body as a Shield against a flip effect in the damage step", async () => {
		const shield = 69279219;
		await withDuel((duel) => {
			duel.place(1, { mzone: [{ code: BLUE_EYES }], szone: [{ code: shield }] });
			duel.place(0, { mzone: [{ code: 54652250, position: C.POS_FACEDOWN_DEFENSE }] });
			const offered: number[] = [];
			duel.selectChainIndex = (msg) => {
				offered.push(...msg.chains.map((card) => card.code));
				return null;
			};
			duel.battleAction = (msg) => {
				const attacker = msg.attackableCards[0];
				return attacker
					? msg.prepareResponse(BattleCmdType.ATTACK, attacker)
					: msg.prepareResponse(BattleCmdType.TO_EP);
			};
			const messages = finishBattle(duel, GOAT);
			expect(
				messages.some((msg) => msg instanceof YGOProMsgChaining && msg.code === 54652250),
			).toBe(true);
			expect(offered).not.toContain(shield);
			expect(duel.queryFieldCount(1, C.LOCATION_GRAVE)).toBe(1);
		});
	});

	it("can negate Cross Counter but cannot start a second chain before damage calculation", async () => {
		const crossCounter = 37083210;
		const sevenTools = 3819470;
		await withDuel((duel) => {
			duel.place(1, { mzone: [{ code: 62651957 }], szone: [{ code: sevenTools }] });
			duel.place(0, {
				mzone: [{ code: 13039848, position: C.POS_FACEDOWN_DEFENSE }],
				szone: [{ code: crossCounter }, { code: crossCounter }],
			});
			duel.battleAction = (msg) => {
				const attacker = msg.attackableCards[0];
				return attacker
					? msg.prepareResponse(BattleCmdType.ATTACK, attacker)
					: msg.prepareResponse(BattleCmdType.TO_EP);
			};
			duel.selectChainIndex = (msg) => {
				const index = msg.chains.findIndex(
					(card) => card.code === crossCounter || card.code === sevenTools,
				);
				return index < 0 ? null : index;
			};
			const messages = finishBattle(duel, GOAT);
			expect(messages.filter((msg) => msg instanceof YGOProMsgChaining)).toMatchObject([
				{ code: crossCounter, chainCount: 1 },
				{ code: sevenTools, chainCount: 2 },
			]);
			const chainEnd = messages.findIndex((msg) => msg instanceof YGOProMsgChainEnd);
			const damageCalculation = messages.findIndex(
				(msg) => msg instanceof YGOProMsgHint && msg.type === 1 && msg.desc === 42,
			);
			expect(chainEnd).toBeGreaterThanOrEqual(0);
			expect(damageCalculation).toBeGreaterThan(chainEnd);
		});
	});

	it("closes damage calculation after the activation of Limiter Removal is negated", async () => {
		const xHeadCannon = 62651957;
		const airknight = 18036057;
		const limiterRemoval = 23171610;
		const solemnJudgment = 41420027;
		await withDuel((duel) => {
			duel.place(1, {
				mzone: [{ code: xHeadCannon }],
				szone: [{ code: limiterRemoval }, { code: limiterRemoval }],
			});
			duel.place(0, { mzone: [{ code: airknight }], szone: [{ code: solemnJudgment }] });
			duel.battleAction = (msg) => {
				const attacker = msg.attackableCards[0];
				return attacker
					? msg.prepareResponse(BattleCmdType.ATTACK, attacker)
					: msg.prepareResponse(BattleCmdType.TO_EP);
			};
			let calculatingDamage = false;
			duel.selectChainIndex = (msg) => {
				if (!calculatingDamage) return null;
				const index = msg.chains.findIndex(
					(card) => card.code === limiterRemoval || card.code === solemnJudgment,
				);
				return index < 0 ? null : index;
			};
			duel.start(1, GOAT);
			const messages = duel.runUntil((msg) => {
				if (msg instanceof YGOProMsgHint && msg.type === 1 && msg.desc === 42) {
					calculatingDamage = true;
				}
				return msg instanceof YGOProMsgNewTurn && duel.turn >= 4;
			});
			const timing = messages.flatMap((msg): (number | string)[][] => {
				if (msg instanceof YGOProMsgChaining) return [[msg.code, msg.chainCount]];
				if (msg instanceof YGOProMsgChainEnd) return [["chain end"]];
				if (msg instanceof YGOProMsgDamage) return [["damage"]];
				return [];
			});
			expect(timing).toEqual([
				[limiterRemoval, 1],
				[solemnJudgment, 2],
				["chain end"],
				["damage"],
				[airknight, 1],
				["chain end"],
			]);
			expect(duel.queryFieldCount(1, C.LOCATION_MZONE)).toBe(0);
			expect(duel.queryFieldCount(0, C.LOCATION_MZONE)).toBe(1);
		});
	});

	it("can chain Limiter Removal to Injection Fairy Lily during damage calculation", async () => {
		const injectionFairyLily = 79575620;
		const limiterRemoval = 23171610;
		await withDuel((duel) => {
			duel.place(1, { mzone: [{ code: 62651957 }], szone: [{ code: limiterRemoval }] });
			duel.place(0, { mzone: [{ code: injectionFairyLily }] });
			duel.battleAction = (msg) => {
				const attacker = msg.attackableCards[0];
				return attacker
					? msg.prepareResponse(BattleCmdType.ATTACK, attacker)
					: msg.prepareResponse(BattleCmdType.TO_EP);
			};
			let calculatingDamage = false;
			duel.selectChainIndex = (msg) => {
				if (!calculatingDamage) return null;
				const index = msg.chains.findIndex(
					(card) => card.code === injectionFairyLily || card.code === limiterRemoval,
				);
				return index < 0 ? null : index;
			};
			duel.start(1, GOAT);
			const messages = duel.runUntil((msg) => {
				if (msg instanceof YGOProMsgHint && msg.type === 1 && msg.desc === 42) {
					calculatingDamage = true;
				}
				return msg instanceof YGOProMsgNewTurn && duel.turn >= 4;
			});
			expect(messages.filter((msg) => msg instanceof YGOProMsgChaining)).toMatchObject([
				{ code: injectionFairyLily, chainCount: 1 },
				{ code: limiterRemoval, chainCount: 2 },
			]);
		});
	});

	it.each([
		[GOAT, C.POS_FACEUP_ATTACK, 0],
		[GOAT, C.POS_FACEUP_DEFENSE, 1],
		[undefined, C.POS_FACEUP_ATTACK, 1],
	] as const)("resolves equal zero values with format %s and defender position %i", async (format, position, remaining) => {
		await withDuel((duel) => {
			duel.place(1, { mzone: [{ code: THOUSAND_EYES_IDOL }] });
			duel.place(0, { mzone: [{ code: THOUSAND_EYES_IDOL, position }] });
			duel.battleAction = (msg) => {
				const attacker = msg.attackableCards[0];
				return attacker
					? msg.prepareResponse(BattleCmdType.ATTACK, attacker)
					: msg.prepareResponse(BattleCmdType.TO_EP);
			};
			const messages = finishBattle(duel, format);
			expect(duel.queryFieldCount(0, C.LOCATION_MZONE)).toBe(remaining);
			expect(duel.queryFieldCount(1, C.LOCATION_MZONE)).toBe(remaining);
			expect(duel.queryFieldCount(0, C.LOCATION_GRAVE)).toBe(1 - remaining);
			expect(duel.queryFieldCount(1, C.LOCATION_GRAVE)).toBe(1 - remaining);
			expect(messages.some((msg) => msg instanceof YGOProMsgDamageStepStart)).toBe(true);
			expect(messages.some((msg) => msg instanceof YGOProMsgDamage)).toBe(false);
		});
	});

	it.each([
		[GOAT, CALL_OF_THE_HAUNTED, [DARK_ELF, BLUE_EYES, DARK_ELF], 2],
		[undefined, CALL_OF_THE_HAUNTED, [DARK_ELF, BLUE_EYES], 1],
		[GOAT, MAGIC_CYLINDER, [DARK_ELF, BLUE_EYES], 1],
	] as const)("offers the correct attackers for format %s and trap %i", async (format, trap, attackOrder, payments) => {
		await withDuel((duel) => {
			duel.place(1, { mzone: [{ code: DARK_ELF }, { code: BLUE_EYES }] });
			duel.place(0, { grave: [REVIVED_MONSTER], szone: [{ code: trap }] });
			const selected: number[] = [];
			duel.battleAction = (msg) => {
				const attacker = msg.attackableCards.find(
					(card) => card.code === [DARK_ELF, BLUE_EYES, DARK_ELF][selected.length],
				);
				if (!attacker) return msg.prepareResponse(BattleCmdType.TO_EP);
				selected.push(attacker.code);
				return msg.prepareResponse(BattleCmdType.ATTACK, attacker);
			};
			duel.selectChainIndex = (msg) => {
				const index = msg.chains.findIndex((card) => card.code === trap && selected.length === 1);
				return index < 0 ? null : index;
			};
			duel.answerYesNo = () => false;
			const messages = finishBattle(duel, format);
			expect(selected).toEqual(attackOrder);
			expect(messages.filter((msg) => msg instanceof YGOProMsgPayLpCost)).toHaveLength(payments);
		});
	});

	it("opens a new attack declaration window when the same monster attacks again", async () => {
		await withDuel((duel) => {
			duel.place(1, { mzone: [{ code: DARK_ELF }] });
			duel.place(0, {
				grave: [REVIVED_MONSTER],
				szone: [{ code: CALL_OF_THE_HAUNTED }, { code: SAKURETSU_ARMOR }],
			});
			let attacks = 0;
			duel.battleAction = (msg) => {
				const attacker = msg.attackableCards[0];
				if (!attacker) return msg.prepareResponse(BattleCmdType.TO_EP);
				attacks++;
				return msg.prepareResponse(BattleCmdType.ATTACK, attacker);
			};
			let armorActivated = false;
			duel.selectChainIndex = (msg) => {
				const expected = attacks === 1 ? CALL_OF_THE_HAUNTED : SAKURETSU_ARMOR;
				const index = msg.chains.findIndex((card) => card.code === expected);
				if (index < 0) return null;
				if (expected === SAKURETSU_ARMOR) armorActivated = true;
				return index;
			};
			duel.answerYesNo = () => false;
			finishBattle(duel, GOAT);
			expect(attacks).toBe(2);
			expect(armorActivated).toBe(true);
			expect(duel.queryFieldCount(1, C.LOCATION_GRAVE)).toBe(1);
		});
	});
});
