import { readFile } from "node:fs/promises";
import path from "node:path";

import { DirScriptReaderEx, type OcgcoreDuel, type OcgcoreWrapper } from "koishipro-core.js";
import { YGOProYrp } from "ygopro-yrp-encode";
import {
	OcgcoreScriptConstants as C,
	YGOProMsgResponseBase,
	YGOProMsgRetry,
	type YGOProMsgBase,
} from "ygopro-msg-encode";

import {
	GOAT_DAMAGE_SUBSTEPS,
	GOAT_END_PHASE_DISCARD_RESPONSE,
	GOAT_ORDER_FORCED_TRIGGERS,
	GOAT_PRESERVE_TRIGGERING_STATE,
} from "@shared/room/domain/GoatDuelOptions";
import { createDuelCoreWrapper } from "@ygopro/ocgcore-worker/duel-core";
import { YGOProCardSearchRepository } from "@ygopro/card/infrastructure/YGOProCardSearchRepository";
import type { NostalgiaFormatId } from "@ygopro/room/domain/NostalgiaFormat";
import { YGOProResourceLoader } from "@ygopro/ygopro/YGOProResourceLoader";
import {
	resolveFormatPath,
	resolveFormatPreloadScriptPaths,
	resolvePools,
} from "@ygopro/ygopro/ResourcePoolResolver";
import LoggerFactory from "src/shared/logger/infrastructure/LoggerFactory";
import { config } from "src/config";

export type PlaybackMessage = { msgType: string } & Record<string, unknown>;

export interface ReplayPlaybackResult {
	playerNames: string[];
	startLp: number;
	startHand: number;
	drawCount: number;
	messages: PlaybackMessage[];
	cardNames: Record<string, string>;
	/**
	 * True when the recorded response stream ends before the duel does
	 * (e.g. the live duel was cut short by a disconnect/timeout, so no
	 * MSG_WIN was ever recorded). The partial stream is still returned.
	 */
	truncated: boolean;
	/** Engine build used for the simulation (only goat has versioned engines). */
	engineVersion?: { id: string; label: string };
	/** Duel start time from the replay header, ISO string when available. */
	startedAt?: string;
}

export class ReplayPlaybackError extends Error {
	constructor(
		message: string,
		readonly clientMessage: string,
	) {
		super(message);
	}
}

// ============================================================
// Engine versioning (goat only)
// ============================================================
//
// The goat core (vendor/goat-core/libocgcore.wasm) is rebuilt whenever rulings
// are patched. A replay recorded under an older engine only replays correctly
// under that same build — the recorded responses encode the old ruling flow.
// Older builds live under vendor/goat-core/versions. Versions may share a
// build when the duel options fully select the recorded behavior.
interface GoatEngineVersion {
	id: string;
	label: string;
	/** Deployment cutoff for legacy replays without an explicit rule bit. */
	since: number | null;
	/** Path relative to vendor/goat-core. */
	wasmFile: string;
	/** Rule bits enabled when this engine is selected explicitly. */
	ruleOptions?: number;
}

const LEGACY_GOAT_ENGINE_VERSIONS: GoatEngineVersion[] = [
	{
		id: "20261111",
		label: "旧版（2026-11-12 强夺规则修复前）",
		since: null,
		wasmFile: "versions/libocgcore-20261111.wasm",
	},
	{
		id: "20261112",
		label: "旧版（2026-11-12 强夺规则修复）",
		since: Date.parse("2026-11-12T23:24:05+08:00") / 1000,
		wasmFile: "versions/libocgcore-20261112.wasm",
	},
];

const FORCED_TRIGGER_ORDER_GOAT_ENGINE: GoatEngineVersion = {
	id: "20261130",
	label: "旧版（按触发先后排列强制效果）",
	since: null,
	wasmFile: "versions/libocgcore-20261130.wasm",
	ruleOptions: GOAT_ORDER_FORCED_TRIGGERS,
};

const END_PHASE_DISCARD_GOAT_ENGINE: GoatEngineVersion = {
	id: "20261206",
	label: "旧版（可响应结束阶段手牌调整）",
	since: null,
	wasmFile: "versions/libocgcore-20261206.wasm",
	ruleOptions: GOAT_ORDER_FORCED_TRIGGERS | GOAT_END_PHASE_DISCARD_RESPONSE,
};
const PRESERVE_TRIGGERING_STATE_GOAT_ENGINE: GoatEngineVersion = {
	...END_PHASE_DISCARD_GOAT_ENGINE,
	id: "20261206-trigger-location",
	wasmFile: "libocgcore.wasm",
	label: "连锁中判定触发并另开处理（无论在哪）",
	ruleOptions:
		GOAT_ORDER_FORCED_TRIGGERS | GOAT_END_PHASE_DISCARD_RESPONSE | GOAT_PRESERVE_TRIGGERING_STATE,
};
const DEFAULT_GOAT_ENGINE: GoatEngineVersion = {
	...PRESERVE_TRIGGERING_STATE_GOAT_ENGINE,
	id: "20261207-damage-substeps",
	label: "GOAT 六段伤害步骤",
	ruleOptions: (PRESERVE_TRIGGERING_STATE_GOAT_ENGINE.ruleOptions ?? 0) | GOAT_DAMAGE_SUBSTEPS,
};
const GOAT_ENGINE_VERSIONS = [
	...LEGACY_GOAT_ENGINE_VERSIONS,
	FORCED_TRIGGER_ORDER_GOAT_ENGINE,
	END_PHASE_DISCARD_GOAT_ENGINE,
	PRESERVE_TRIGGERING_STATE_GOAT_ENGINE,
	DEFAULT_GOAT_ENGINE,
];

export function listGoatEngineVersions(): { id: string; label: string }[] {
	return GOAT_ENGINE_VERSIONS.map(({ id, label }) => ({ id, label }));
}

/**
 * Uses the replay rule bits for versioned builds. Older recordings are
 * matched to the legacy engine by their duel start time.
 */
function resolveGoatEngineVersion(
	duelOptions: number,
	startedAtSec: number | undefined,
	requestedId?: string,
): GoatEngineVersion {
	if (requestedId) {
		const version = GOAT_ENGINE_VERSIONS.find((item) => item.id === requestedId);
		if (!version) {
			throw new ReplayPlaybackError(`Unknown engine version: ${requestedId}`, "未知的引擎版本。");
		}
		return version;
	}
	if (duelOptions & GOAT_DAMAGE_SUBSTEPS) return DEFAULT_GOAT_ENGINE;
	if (duelOptions & GOAT_PRESERVE_TRIGGERING_STATE) return PRESERVE_TRIGGERING_STATE_GOAT_ENGINE;
	if (duelOptions & GOAT_END_PHASE_DISCARD_RESPONSE) return END_PHASE_DISCARD_GOAT_ENGINE;
	if (duelOptions & GOAT_ORDER_FORCED_TRIGGERS) return FORCED_TRIGGER_ORDER_GOAT_ENGINE;
	if (startedAtSec && startedAtSec > 0) {
		let chosen = LEGACY_GOAT_ENGINE_VERSIONS[0]!;
		for (const version of LEGACY_GOAT_ENGINE_VERSIONS) {
			if (version.since === null || version.since <= startedAtSec) {
				chosen = version;
			}
		}
		return chosen;
	}
	return LEGACY_GOAT_ENGINE_VERSIONS.at(-1)!;
}

interface FormatCore {
	wrapper: OcgcoreWrapper;
	preloadScriptPaths: string[];
}

const formatCoreCache = new Map<string, Promise<FormatCore>>();

const GOAT_CORE_DIR = "vendor/goat-core";

async function createFormatCore(formatId: string, engine?: GoatEngineVersion): Promise<FormatCore> {
	const logger = LoggerFactory.getLogger();
	const pools = resolvePools({
		resourcesDir: config.resources.dir,
		profile: config.resources.profile,
		logger,
	});
	const formatPath = resolveFormatPath(pools, formatId);

	let wrapper: OcgcoreWrapper;
	if (engine && engine.wasmFile !== DEFAULT_GOAT_ENGINE.wasmFile) {
		// Older engine build: the Emscripten glue (libocgcore.cjs) is unchanged
		// across builds, so we only swap the wasm payload via instantiateWasm,
		// exactly like the live-duel worker injects its precompiled module.
		const wasmBinary = await readFile(path.resolve(GOAT_CORE_DIR, engine.wasmFile));
		const wasmModule = await WebAssembly.compile(wasmBinary);
		wrapper = await createDuelCoreWrapper("goat", {
			instantiateWasm: (info, receiveInstance) => {
				WebAssembly.instantiate(wasmModule, info).then(
					(instance) => receiveInstance(instance),
					(error) => {
						throw error;
					},
				);
				return {};
			},
		});
	} else {
		wrapper = await createDuelCoreWrapper(formatId as NostalgiaFormatId);
	}

	wrapper.setScriptReader(await DirScriptReaderEx(formatPath, pools.base));
	const storage = await YGOProResourceLoader.get().getFormatCardStorage(formatId);
	wrapper.setCardReader(storage.toCardReader());
	return { wrapper, preloadScriptPaths: resolveFormatPreloadScriptPaths(formatPath) };
}

function getFormatCore(formatId: string, engine?: GoatEngineVersion): Promise<FormatCore> {
	const cacheKey = `${formatId}:${engine?.wasmFile ?? "default"}`;
	let cached = formatCoreCache.get(cacheKey);
	if (!cached) {
		cached = createFormatCore(formatId, engine);
		cached.catch(() => formatCoreCache.delete(cacheKey));
		formatCoreCache.set(cacheKey, cached);
	}
	return cached;
}

/**
 * Mirrors the ygopro client replay loader: the stored deck arrays are already
 * reversed by DuelRecord.toReplayDeck, so they are inserted FORWARD at
 * sequence 0 (each insert pushes existing cards down). This reproduces the
 * live deck order exactly — verified against real server recordings: a
 * backward iteration diverges from the recorded response stream within a few
 * prompts (the engine rejects misaligned responses with MSG_RETRY).
 */
function loadDeck(duel: OcgcoreDuel, deck: { main: number[]; extra: number[] }, player: number) {
	for (let i = 0; i < deck.main.length; i++) {
		duel.newCard({
			code: deck.main[i]!,
			owner: player,
			player,
			location: C.LOCATION_DECK,
			sequence: 0,
			position: C.POS_FACEDOWN_DEFENSE,
		});
	}
	for (let i = 0; i < deck.extra.length; i++) {
		duel.newCard({
			code: deck.extra[i]!,
			owner: player,
			player,
			location: C.LOCATION_EXTRA,
			sequence: 0,
			position: C.POS_FACEDOWN_DEFENSE,
		});
	}
}

const MAX_PROCESS_CALLS = 20000;
const MAX_EMPTY_RESULTS = 50;

/**
 * Drives the WASM core through the recorded duel exactly like a replaying
 * client: engine messages are collected, response prompts are answered from
 * the recorded response stream, MSG_RETRY re-feeds the previous response.
 *
 * Returns the emitted messages plus a `truncated` flag: when the recorded
 * responses run out mid-duel (the live duel ended abnormally and no further
 * responses were ever recorded) the partial stream is returned as-is instead
 * of failing, so the player page can show everything that was recorded.
 */
function driveDuel(
	duel: OcgcoreDuel,
	responses: Uint8Array[],
): { messages: YGOProMsgBase[]; truncated: boolean } {
	const messages: YGOProMsgBase[] = [];
	let responseIndex = 0;
	let lastResponse: Uint8Array | null = null;
	let emptyResults = 0;
	let truncated = false;

	for (let iteration = 0; iteration < MAX_PROCESS_CALLS; iteration++) {
		const result = duel.process();
		let outOfResponses = false;
		for (const msg of result.messages ?? []) {
			if (msg instanceof YGOProMsgRetry) {
				if (lastResponse !== null) {
					duel.setResponse(lastResponse);
				}
				continue;
			}
			if (msg instanceof YGOProMsgResponseBase) {
				const response = responses[responseIndex++];
				if (!response) {
					outOfResponses = true;
					truncated = true;
					break;
				}
				lastResponse = response;
				duel.setResponse(response);
				continue;
			}
			messages.push(msg);
		}
		if (outOfResponses) {
			break;
		}
		if (result.status === 2) {
			break;
		}
		if (result.length === 0) {
			if (++emptyResults > MAX_EMPTY_RESULTS) {
				truncated = true;
				break;
			}
		} else {
			emptyResults = 0;
		}
	}
	return { messages, truncated };
}

function toJsonSafe(value: unknown): unknown {
	if (value instanceof Uint8Array || Buffer.isBuffer(value)) {
		return Array.from(value as Uint8Array);
	}
	if (typeof value === "bigint") {
		return Number(value);
	}
	if (Array.isArray(value)) {
		return value.map(toJsonSafe);
	}
	if (value !== null && typeof value === "object") {
		const out: Record<string, unknown> = {};
		for (const [key, entry] of Object.entries(value)) {
			out[key] = toJsonSafe(entry);
		}
		return out;
	}
	return value;
}

function serializeMessages(messages: YGOProMsgBase[]): PlaybackMessage[] {
	return messages.map((msg) => {
		const plain = toJsonSafe(msg) as Record<string, unknown>;
		// discriminator key must not collide with data fields like Win.type / Hint.type
		return { msgType: msg.constructor.name, ...plain };
	});
}

const MAX_TRACKED_CODES = 4096;

function collectCardCodes(payload: unknown, into: Set<number>): void {
	if (into.size >= MAX_TRACKED_CODES || payload === null || typeof payload !== "object") {
		return;
	}
	if (Array.isArray(payload)) {
		for (const item of payload) {
			collectCardCodes(item, into);
		}
		return;
	}
	for (const [key, value] of Object.entries(payload)) {
		if (
			(key === "code" || key === "code1" || key === "code2" || key === "alias") &&
			typeof value === "number" &&
			Number.isInteger(value) &&
			value > 0 &&
			value <= 0x7fffffff
		) {
			into.add(value >>> 0);
		} else {
			collectCardCodes(value, into);
		}
	}
}

export async function simulateReplayPlayback(
	formatId: string,
	replayData: Buffer,
	options: { engine?: string } = {},
): Promise<ReplayPlaybackResult> {
	let yrp: YGOProYrp;
	try {
		yrp = new YGOProYrp().fromYrp(new Uint8Array(replayData));
	} catch (error) {
		throw new ReplayPlaybackError(
			`Failed to parse replay data: ${error instanceof Error ? error.message : String(error)}`,
			"录像文件无法解析。",
		);
	}

	if (!yrp.header || !yrp.hostDeck || !yrp.clientDeck) {
		throw new ReplayPlaybackError("Replay is missing header or decks", "录像数据不完整。");
	}
	if (yrp.isTag) {
		throw new ReplayPlaybackError("Tag replays are not supported", "暂不支持双人（TAG）录像回放。");
	}

	// Legacy replays use the duel start time stored by DuelRecord.toYrp.
	const startedAtSec = formatId === "goat" && yrp.header.hash > 0 ? yrp.header.hash : undefined;
	const engine =
		formatId === "goat"
			? resolveGoatEngineVersion(yrp.opt, startedAtSec, options.engine)
			: undefined;

	const { wrapper, preloadScriptPaths } = await getFormatCore(formatId, engine);
	const duel = wrapper.createDuelV2(yrp.header.seedSequence);

	try {
		duel.setPlayerInfo({
			player: 0,
			lp: yrp.startLp,
			startHand: yrp.startHand,
			drawCount: yrp.drawCount,
		});
		duel.setPlayerInfo({
			player: 1,
			lp: yrp.startLp,
			startHand: yrp.startHand,
			drawCount: yrp.drawCount,
		});
		for (const scriptPath of preloadScriptPaths) {
			duel.preloadScript(scriptPath);
		}
		loadDeck(duel, yrp.hostDeck, 0);
		loadDeck(duel, yrp.clientDeck, 1);
		// These engines share a WASM. The selected version controls these rule bits.
		const recordedOptions = engine
			? yrp.opt & ~(GOAT_PRESERVE_TRIGGERING_STATE | GOAT_DAMAGE_SUBSTEPS)
			: yrp.opt;
		const duelOptions = recordedOptions | (engine?.ruleOptions ?? 0);
		duel.startDuel(duelOptions);

		const { messages, truncated: ranOutOfResponses } = driveDuel(duel, yrp.responses);
		// A recorded MSG_WIN means the duel reached a normal end; any prompt after
		// it is post-game noise (the engine still emits a few hints/requests after
		// the last recorded response), so only flag replays with no winner as
		// genuinely truncated.
		const hasWin = messages.some((msg) => msg.constructor.name === "YGOProMsgWin");
		const truncated = ranOutOfResponses && !hasWin;
		const serialized = serializeMessages(messages);

		// The engine never emits MSG_START — in live play the server builds it
		// itself. Prepend an observer-view equivalent so the player page can
		// initialize LP and zone counts from the stream like a real client.
		serialized.unshift({
			msgType: "YGOProMsgStart",
			playerType: 0x10,
			duelRule: 0,
			startLp0: yrp.startLp,
			startLp1: yrp.startLp,
			player0: {
				deckCount: yrp.hostDeck.main.length,
				extraCount: yrp.hostDeck.extra.length,
			},
			player1: {
				deckCount: yrp.clientDeck.main.length,
				extraCount: yrp.clientDeck.extra.length,
			},
		});

		const codes = new Set<number>();
		for (const deck of [yrp.hostDeck, yrp.clientDeck]) {
			for (const code of [...deck.main, ...deck.extra]) {
				codes.add(code >>> 0);
			}
		}
		for (const message of serialized) {
			collectCardCodes(message, codes);
		}

		const cardNames: Record<string, string> = {};
		const names = await new YGOProCardSearchRepository().resolveNames([...codes]);
		for (const [code, name] of names) {
			cardNames[String(code)] = name;
		}

		return {
			playerNames: [yrp.hostName, yrp.clientName],
			startLp: yrp.startLp,
			startHand: yrp.startHand,
			drawCount: yrp.drawCount,
			messages: serialized,
			cardNames,
			truncated,
			engineVersion: engine ? { id: engine.id, label: engine.label } : undefined,
			startedAt: startedAtSec ? new Date(startedAtSec * 1000).toISOString() : undefined,
		};
	} finally {
		try {
			duel.endDuel();
		} catch {
			// duel already ended or core disposed; nothing to clean up
		}
	}
}
