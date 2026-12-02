/* GOAT Web Duel Client — YGOPro WebSocket 线协议 (PVERSION 0x1362).
   协议编解码复用 ygopro-msg-encode（见 protocol.bundle.js）。 */
(() => {
	"use strict";

	const Y = window.YGO;
	const DECKS = window.GOAT_DECKS || [];
	const $ = (id) => document.getElementById(id);

	const CTOS = {
		RESPONSE: 1,
		UPDATE_DECK: 2,
		HAND_RESULT: 3,
		TP_RESULT: 4,
		PLAYER_INFO: 16,
		SURRENDER: 20,
		CHAT: 22,
		READY: 34,
		TRY_START: 37,
		PING: 0xff,
	};
	const STOC = {
		GAME_MSG: 1,
		ERROR_MSG: 2,
		SELECT_HAND: 3,
		SELECT_TP: 4,
		HAND_RESULT: 5,
		TP_RESULT: 6,
		CHANGE_SIDE: 7,
		DUEL_END: 8,
		JOIN_GAME: 18,
		TYPE_CHANGE: 19,
		DUEL_START: 21,
		CHAT: 25,
	};
	const PHASES = [
		"", "抽卡阶段", "准备阶段", "", "主要阶段 1", "战斗阶段", "战斗步骤", "伤害步骤",
		"伤害步骤", "战斗阶段", "", "", "主要阶段 2", "", "结束阶段",
	];
	const LOC = { DECK: 1, HAND: 2, MZONE: 4, SZONE: 8, GRAVE: 16, REMOVED: 32, EXTRA: 64, FZONE: 256 };

	const state = {
		ws: null,
		connected: false,
		seat: -1,
		room: "",
		user: "",
		ready: false,
		started: false,
		names: {},
		lp: { 0: 8000, 1: 8000 },
		turn: 0,
		turnPlayer: -1,
		phase: 0,
		hand: { 0: [], 1: [] },
		zones: { 0: { mzone: [], szone: [], fzone: null }, 1: { mzone: [], szone: [], fzone: null } },
		pending: null,
		selection: new Set(),
		pingTimer: null,
		cardNames: {},
	};

	let logSeq = 0;
	const CARD_IMG_BASE = "/cards/card_img_full/goat/";
	const pad8 = (code) => String(code || "").padStart(8, "0");
	const cardName = (code) => state.cardNames[String(code)] || `#${pad8(code)}`;
	const cardImageUrl = (code) => `${CARD_IMG_BASE}${pad8(code)}.webp`;
	const el = (tag, cls, text) => {
		const node = document.createElement(tag);
		if (cls) node.className = cls;
		if (text !== undefined) node.textContent = text;
		return node;
	};
	function toast(text) {
		const t = $("toast");
		t.textContent = text;
		t.classList.add("show");
		clearTimeout(toast.timer);
		toast.timer = setTimeout(() => t.classList.remove("show"), 3200);
	}
	function log(text) {
		const box = $("duel-log");
		const line = el("div", "", `[${String(++logSeq).padStart(3, "0")}] ${text}`);
		box.appendChild(line);
		box.scrollTop = box.scrollHeight;
	}

	/* ---------- 线协议 ---------- */
	function utf16(text, slots) {
		const bytes = new Uint8Array(slots * 2);
		for (let i = 0; i < Math.min(text.length, slots); i++) {
			bytes[i * 2] = text.charCodeAt(i) & 0xff;
			bytes[i * 2 + 1] = (text.charCodeAt(i) >> 8) & 0xff;
		}
		return bytes;
	}
	function buildFrame(command, payload) {
		const body = payload instanceof Uint8Array ? payload : new Uint8Array(payload);
		const frame = new Uint8Array(3 + body.length);
		new DataView(frame.buffer).setUint16(0, body.length + 1, true);
		frame[2] = command;
		frame.set(body, 3);
		return frame;
	}
	function send(command, payload) {
		if (!state.connected || !state.ws || state.ws.readyState !== WebSocket.OPEN) return false;
		state.ws.send(buildFrame(command, payload));
		return true;
	}
	function sendPlayerInfo(rawName) {
		// 库的 toFullPayload 与线协议一致（UTF-16LE，20 个槽位）
		state.ws.send(new Y.YGOProCtosPlayerInfo().fromPartial({ name: rawName }).toFullPayload());
	}
	function sendJoin(pass) {
		state.ws.send(
			new Y.YGOProCtosJoinGame()
				.fromPartial({ version: 0x1362, gameid: 42, pass })
				.toFullPayload(),
		);
	}
	function parseDeckText(text) {
		let main = [];
		let extra = [];
		let side = [];
		let target = main;
		for (const raw of String(text).split(/\r?\n/)) {
			const line = raw.trim();
			if (!line || line.startsWith("#") || line.startsWith("!")) {
				target = line.startsWith("#extra") ? extra : line.startsWith("#side") ? side : main;
				continue;
			}
			const code = Number(line);
			if (!Number.isFinite(code) || code <= 0) continue;
			target.push(code);
		}
		return { main, extra, side };
	}
	function currentDeck() {
		const custom = $("deck-custom").value.trim();
		if (custom) return parseDeckText(custom);
		const deck = DECKS[Number($("deck-select").value)] || DECKS[0];
		if (!deck) return { main: [], extra: [], side: [] };
		return { main: deck.main || [], extra: deck.extra || [], side: deck.side || [] };
	}
	function sendDeck(deck) {
		const cards = [...deck.main, ...deck.extra, ...deck.side];
		const payload = new Uint8Array(8 + cards.length * 4);
		const view = new DataView(payload.buffer);
		view.setUint32(0, deck.main.length, true);
		view.setUint32(4, deck.extra.length + deck.side.length, true);
		cards.forEach((code, i) => view.setUint32(8 + i * 4, code, true));
		if (send(CTOS.UPDATE_DECK, payload)) {
			log(`已提交卡组：主卡组 ${deck.main.length} / 额外 ${deck.extra.length} / 副卡组 ${deck.side.length}`);
			toast("卡组已提交，等待服务器校验");
		}
	}
	function sendChat() {
		const input = $("chat-text");
		const text = input.value.trim();
		if (!text) return;
		const bytes = utf16(text.slice(0, 100), 101);
		if (send(CTOS.CHAT, bytes)) input.value = "";
	}
	function respond(bytes) {
		if (!bytes) return;
		send(CTOS.RESPONSE, bytes);
		clearPrompt();
	}

	/* ---------- 连接 ---------- */
	function defaultWsUrl() {
		const fromQuery = new URLSearchParams(location.search).get("ws");
		if (fromQuery) return fromQuery;
		const proto = location.protocol === "https:" ? "wss:" : "ws:";
		return `${proto}//${location.hostname}:4002/`;
	}
	function setStatus(text, kind) {
		const node = $("conn-status");
		node.textContent = text;
		node.className = `status ${kind || ""}`;
	}
	function connect() {
		const user = $("in-user").value.trim();
		const pin = $("in-pin").value.trim();
		const room = $("in-room").value.trim();
		const url = $("in-ws").value.trim();
		if (!user || !room) {
			toast("请填写用户名和房间密码");
			return;
		}
		const rawName = user.includes("$") || !pin ? user : `${user}$${pin}`;
		state.user = rawName.split("$")[0];
		state.room = room;
		state.ready = false;
		state.started = false;
		disconnect(true);
		logSeq = 0;
		$("duel-log").textContent = "";
		setStatus("连接中…", "");
		try {
			const ws = new WebSocket(url);
			ws.binaryType = "arraybuffer";
			state.ws = ws;
			ws.onopen = () => {
				state.connected = true;
				setStatus("已连接", "ok");
				$("login-wrap").classList.add("hidden");
				$("online-layout").classList.remove("hidden");
				$("room-label").textContent = `房间 ${room}`;
				sendPlayerInfo(rawName);
				sendJoin(room);
				log(`已连接 ${url}`);
				log(`身份 ${rawName.replace(/\$.*$/, "$****")} · 房间 ${room}`);
				log("规则裁决由服务端 ocgcore 处理；客户端仅展示与转发操作");
				state.pingTimer = setInterval(() => send(CTOS.PING, new Uint8Array(0)), 30000);
			};
			ws.onmessage = (event) => {
				const bytes = new Uint8Array(event.data);
				handleFrames(bytes);
			};
			ws.onclose = () => {
				disconnect(true);
				setStatus("连接已关闭", "err");
				log("连接已关闭");
			};
			ws.onerror = () => {
				setStatus("连接错误", "err");
				toast("WebSocket 连接失败，请检查地址与端口");
			};
		} catch (error) {
			setStatus("连接失败", "err");
			toast(error.message);
		}
	}
	function disconnect(silent) {
		if (state.pingTimer) clearInterval(state.pingTimer);
		state.pingTimer = null;
		if (state.ws) {
			state.ws.onclose = null;
			state.ws.close();
		}
		state.ws = null;
		state.connected = false;
		state.started = false;
		if (!silent) {
			$("login-wrap").classList.remove("hidden");
			$("online-layout").classList.add("hidden");
			setStatus("未连接", "");
		}
	}

	/* ---------- 服务端帧 ---------- */
	function handleFrames(bytes) {
		let offset = 0;
		while (offset + 3 <= bytes.length) {
			const size = bytes[offset] | (bytes[offset + 1] << 8);
			if (size < 1 || offset + 2 + size > bytes.length) break;
			const command = bytes[offset + 2];
			const data = bytes.subarray(offset + 3, offset + 2 + size);
			offset += 2 + size;
			try {
				handleServerFrame(command, data);
			} catch (error) {
				log(`解析 0x${command.toString(16)} 失败：${error.message}`);
			}
		}
	}
	function handleServerFrame(command, data) {
		switch (command) {
			case STOC.JOIN_GAME:
				log("已加入房间");
				break;
			case STOC.TYPE_CHANGE: {
				// type = position(低 4 位) | hostFlag(0x10)
				const pos = data[0] & 0x0f;
				if (pos === 0 || pos === 1) state.seat = pos;
				log(`席位确认：位置 ${pos}${data[0] & 0x10 ? "（房主）" : ""}`);
				renderSeats();
				break;
			}
			case 0x21: {
				// HS_PLAYER_CHANGE = position(高 4 位) << 4 | state(低 4 位)
				const pos = data[0] >> 4;
				log(`玩家状态：位置 ${pos} · 状态 ${data[0] & 0x0f}`);
				renderSeats();
				break;
			}
			case STOC.CHAT: {
				let text = "";
				for (let i = 2; i + 1 < data.length; i += 2) text += String.fromCharCode(data[i] | (data[i + 1] << 8));
				text = text.replace(/\0+$/, "");
				const box = $("chat-log");
				box.appendChild(el("div", "", text));
				box.scrollTop = box.scrollHeight;
				break;
			}
			case STOC.ERROR_MSG:
				log(`服务器错误（0x${data[0] ?? 0}）`);
				break;
			case STOC.SELECT_HAND:
				showRpsPrompt();
				break;
			case STOC.HAND_RESULT:
				log(`猜拳结果：${data[0] === 1 ? "石头" : data[0] === 2 ? "剪刀" : data[0] === 3 ? "布" : "未知"}`);
				break;
			case STOC.SELECT_TP:
				showChoicePrompt("选择先后手", [
					{ label: "先攻", bytes: new Uint8Array([1]) },
					{ label: "后攻", bytes: new Uint8Array([0]) },
				], CTOS.TP_RESULT);
				break;
			case STOC.DUEL_START:
				state.started = true;
				state.hand = { 0: [], 1: [] };
				state.zones = { 0: { mzone: [], szone: [], fzone: null }, 1: { mzone: [], szone: [], fzone: null } };
				log("对局开始");
				renderBoard();
				break;
			case STOC.GAME_MSG:
				handleGameMessage(data);
				break;
			case STOC.CHANGE_SIDE:
				log("进入换备阶段，可重新提交卡组");
				break;
			case STOC.DUEL_END:
				log("对局结束");
				break;
			case 0xfe:
				break;
			default:
				break;
		}
	}
	function handleGameMessage(data) {
		let msg;
		try {
			msg = new Y.YGOProStocGameMsg().fromPayload(data).msg;
		} catch (error) {
			log(`引擎消息无法解析：${error.message}`);
			return;
		}
		if (!msg) return;
		const name = msg.constructor.name;
		const short = name.replace("YGOProMsg", "");
		if (["Draw", "Move", "Chaining", "Chained", "Summoning", "SpSummoning", "Attack", "Battle", "Damage", "Win"].includes(short)) {
			log(short);
		}
		switch (short) {
			case "Start": {
				state.lp[0] = msg.startLp0;
				state.lp[1] = msg.startLp1;
				state.seat = msg.playerNumber;
				updateHud();
				break;
			}
			case "LpUpdate":
				state.lp[msg.player] = msg.lp;
				updateHud();
				break;
			case "NewTurn":
				state.turnPlayer = msg.player;
				state.turn = (state.turn || 0) + 1;
				updateHud();
				break;
			case "NewPhase":
				state.phase = msg.phase;
				updateHud();
				break;
			case "Draw":
				if (msg.player === state.seat || state.seat === -1) {
					state.hand[msg.player] = (state.hand[msg.player] || []).concat(msg.cards);
				} else {
					state.hand[msg.player] = (state.hand[msg.player] || []).concat(msg.cards.map(() => 0));
				}
				renderBoard();
				break;
			case "Move":
				moveCard(msg);
				renderBoard();
				break;
			case "Win":
				log(msg.player === state.seat ? "对局结束：你赢了" : "对局结束：你输了");
				clearPrompt();
				break;
			default:
				handlePrompt(msg, short);
				break;
		}
	}
	function moveCard(msg) {
		const from = msg.previous;
		const to = msg.current;
		if (!from || !to) return;
		const locName = { 1: "deck", 2: "hand", 4: "mzone", 8: "szone", 16: "grave", 32: "removed", 64: "extra", 256: "fzone" };
		const fromKey = locName[from.location];
		const toKey = locName[to.location];
		const owner = from.controller;
		if (fromKey === "hand") state.hand[owner] = state.hand[owner].filter((_, i) => i !== from.sequence);
		if (fromKey === "mzone" || fromKey === "szone") {
			const arr = state.zones[owner][fromKey];
			if (arr) arr[from.sequence] = null;
		}
		if (fromKey === "fzone") state.zones[owner].fzone = null;
		const visible = to.controller === state.seat || to.reveal === true || to.location === LOC.DECK;
		const shown = visible ? msg.code : 0;
		if (toKey === "hand") state.hand[to.controller] = state.hand[to.controller].concat([shown]);
		if (toKey === "mzone" || toKey === "szone") {
			const arr = state.zones[to.controller][toKey];
			if (arr) arr[to.sequence] = shown;
		}
		if (toKey === "fzone") state.zones[to.controller].fzone = shown;
	}

	/* ---------- 提示与响应 ---------- */
	function clearPrompt() {
		state.pending = null;
		state.selection.clear();
		$("prompt-title").textContent = "等待服务器…";
		$("prompt-options").textContent = "";
	}
	function showChoicePrompt(title, options, command) {
		state.pending = { command };
		$("prompt-title").textContent = title;
		const box = $("prompt-options");
		box.textContent = "";
		for (const option of options) {
			const button = el("button", "btn", option.label);
			button.onclick = () => {
				send(command, option.bytes);
				clearPrompt();
			};
			box.appendChild(button);
		}
	}
	function showRpsPrompt() {
		showChoicePrompt("猜拳：请选择", [
			{ label: "石头", bytes: new Uint8Array([1]) },
			{ label: "剪刀", bytes: new Uint8Array([2]) },
			{ label: "布", bytes: new Uint8Array([3]) },
		], CTOS.HAND_RESULT);
	}
	function showRpsPromptBytes(msg) {
		const choices = [
			{ label: "石头", value: Y.HandResult.ROCK },
			{ label: "剪刀", value: Y.HandResult.SCISSORS },
			{ label: "布", value: Y.HandResult.PAPER },
		];
		responsePrompt("猜拳：请选择", choices.map((c) => ({ label: c.label, bytes: msg.prepareResponse(c.value) })));
	}
	function responsePrompt(title, options, multi) {
		state.pending = { command: CTOS.RESPONSE, multi };
		$("prompt-title").textContent = title;
		const box = $("prompt-options");
		box.textContent = "";
		const buttons = [];
		options.forEach((option, index) => {
			const button = el("button", "btn", option.label);
			button.onclick = () => {
				if (multi) {
					if (state.selection.has(index)) state.selection.delete(index);
					else state.selection.add(index);
					button.classList.toggle("primary", state.selection.has(index));
					return;
				}
				respond(option.bytes);
			};
			buttons.push(button);
			box.appendChild(button);
		});
		if (multi) {
			const ok = el("button", "btn primary", "确定");
			ok.onclick = () => {
				const indexes = [...state.selection].sort((a, b) => a - b);
				const optionsForResponse = indexes.map((i) => Y.IndexResponse(i));
				respond(options[0]?.makeResponse?.(optionsForResponse));
			};
			box.appendChild(ok);
			state.selection.clear();
		}
	}
	function handlePrompt(msg, short) {
		if (!(msg instanceof Y.YGOProMsgResponseBase)) return;
		if (typeof msg.responsePlayer === "function" && msg.responsePlayer() !== state.seat && state.seat >= 0) return;
		const label = (card) => cardName(card && card.code);
		const place = (card) => {
			const locMap = { 1: "卡组", 2: "手牌", 4: "怪兽区", 8: "魔陷区", 16: "墓地", 32: "除外", 64: "额外" };
			return `${locMap[card.location] || "?"}${card.sequence + 1}`;
		};
		try {
			if (msg instanceof Y.YGOProMsgRockPaperScissors) {
				showRpsPromptBytes(msg);
			} else if (msg instanceof Y.YGOProMsgSelectYesNo) {
				responsePrompt("是否要处理这个效果？", [
					{ label: "是", bytes: msg.prepareResponse(true) },
					{ label: "否", bytes: msg.prepareResponse(false) },
				]);
			} else if (msg instanceof Y.YGOProMsgSelectEffectYn) {
				responsePrompt(`是否发动「${label(msg)}」的效果？`, [
					{ label: "是", bytes: msg.prepareResponse(true) },
					{ label: "否", bytes: msg.prepareResponse(false) },
				]);
			} else if (msg instanceof Y.YGOProMsgSelectChain) {
				const options = [{ label: "不连锁", bytes: msg.defaultResponse() }];
				msg.chains.forEach((chain, i) => {
					options.push({ label: `${i + 1}. ${label(chain)} · ${place(chain)}`, bytes: msg.prepareResponse(Y.IndexResponse(i)) });
				});
				responsePrompt("选择要连锁的效果", options);
			} else if (msg instanceof Y.YGOProMsgSelectIdleCmd) {
				const options = [];
				const addGroup = (type, cards, text) => {
					cards.forEach((card, i) => options.push({ label: `${text} ${label(card)} · ${place(card)}`, bytes: msg.prepareResponse(type, Y.IndexResponse(i)) }));
				};
				addGroup(Y.IdleCmdType.SUMMON, msg.summonableCards, "召唤");
				addGroup(Y.IdleCmdType.SPSUMMON, msg.spSummonableCards, "特殊召唤");
				addGroup(Y.IdleCmdType.REPOS, msg.reposableCards, "变更表示");
				addGroup(Y.IdleCmdType.MSET, msg.msetableCards, "盖放怪兽");
				addGroup(Y.IdleCmdType.SSET, msg.ssetableCards, "盖放魔陷");
				addGroup(Y.IdleCmdType.ACTIVATE, msg.activatableCards, "发动");
				if (msg.canBp) options.push({ label: "进入战斗阶段", bytes: msg.prepareResponse(Y.IdleCmdType.TO_BP) });
				if (msg.canEp) options.push({ label: "结束回合", bytes: msg.prepareResponse(Y.IdleCmdType.TO_EP) });
				if (msg.canShuffle) options.push({ label: "洗牌", bytes: msg.prepareResponse(Y.IdleCmdType.SHUFFLE) });
				responsePrompt("主要阶段：选择操作", options);
			} else if (msg instanceof Y.YGOProMsgSelectBattleCmd) {
				const options = [];
				msg.activatableCards.forEach((card, i) => options.push({ label: `发动 ${label(card)}`, bytes: msg.prepareResponse(Y.BattleCmdType.ACTIVATE, Y.IndexResponse(i)) }));
				msg.attackableCards.forEach((card, i) => options.push({ label: `${card.directAttack ? "直接" : ""}攻击 ${label(card)}`, bytes: msg.prepareResponse(Y.BattleCmdType.ATTACK, Y.IndexResponse(i)) }));
				if (msg.canM2) options.push({ label: "进入主要阶段 2", bytes: msg.prepareResponse(Y.BattleCmdType.TO_M2) });
				if (msg.canEp) options.push({ label: "结束回合", bytes: msg.prepareResponse(Y.BattleCmdType.TO_EP) });
				responsePrompt("战斗阶段：选择操作", options);
			} else if (msg instanceof Y.YGOProMsgSelectOption) {
				responsePrompt("选择一个选项", msg.options.map((desc, i) => ({ label: `选项 ${i + 1}（${desc}）`, bytes: msg.prepareResponse(i) })));
			} else if (msg instanceof Y.YGOProMsgSelectPosition) {
				const positions = [1, 2, 4, 8].filter((p) => msg.positions & p);
				const text = { 1: "表侧攻击", 2: "里侧攻击", 4: "表侧守备", 8: "里侧守备" };
				responsePrompt("选择表示形式", positions.map((p) => ({ label: text[p], bytes: msg.prepareResponse(p) })));
			} else if (msg instanceof Y.YGOProMsgSelectCard || msg instanceof Y.YGOProMsgSelectTribute || msg instanceof Y.YGOProMsgSelectSum) {
				const cards = msg.cards || [];
				const options = cards.map((card, i) => ({ label: `${i + 1}. ${label(card)} · ${place(card)}`, bytes: msg.prepareResponse(Y.IndexResponse(i)), makeResponse: (chosen) => msg.prepareResponse(chosen) }));
				responsePrompt(`选择卡片（${msg.min ?? 0}-${msg.max ?? cards.length}）`, options, true);
			} else if (msg instanceof Y.YGOProMsgSelectUnselectCard) {
				const options = (msg.cards || []).map((card, i) => ({ label: `${i + 1}. ${label(card)}`, bytes: msg.prepareResponse(Y.IndexResponse(i)), makeResponse: (chosen) => msg.prepareResponse(chosen) }));
				responsePrompt("选择要取消选择的卡片", options, true);
			} else {
				const bytes = typeof msg.defaultResponse === "function" ? msg.defaultResponse() : undefined;
				if (bytes) responsePrompt(`引擎请求：${short}`, [{ label: "确定 / 跳过", bytes }]);
				else $("prompt-title").textContent = `引擎请求：${short}`;
			}
		} catch (error) {
			log(`构造响应失败（${short}）：${error.message}`);
		}
	}

	/* ---------- 界面 ---------- */
	function renderSeats() {
		$("seats").textContent = "";
		for (let i = 0; i < 2; i++) {
			const row = el("div", "seat");
			row.appendChild(el("span", "", i === state.seat ? `我（位置 ${i}）` : `位置 ${i}`));
			row.appendChild(el("span", state.ready ? "ready" : "notready", state.ready ? "已准备" : "未准备"));
			$("seats").appendChild(row);
		}
	}
	function updateHud() {
		[0, 1].forEach((i) => {
			const hud = $(`hud-${i}`);
			hud.querySelector(".hud-lp").textContent = state.lp[i];
			hud.querySelector(".hud-name").textContent = i === state.seat ? "我" : `对手 ${i + 1}`;
		});
		$("turn-label").textContent = state.turnPlayer >= 0 ? `第 ${state.turn} 回合 · ${state.turnPlayer === state.seat ? "我方" : "对手"}` : "等待开始";
		$("phase-label").textContent = PHASES[state.phase] || "—";
	}
	function cardSlot(code, mine, hidden) {
		const slot = el("div", `slot${code ? (hidden ? " set" : mine ? " mine" : "") : ""}`);
		if (!code) {
			slot.textContent = "—";
			return slot;
		}
		if (hidden || code === "#set") {
			slot.textContent = "盖放";
			return slot;
		}
		const img = el("img", "card-thumb");
		img.src = cardImageUrl(code);
		img.alt = cardName(code);
		img.title = `${cardName(code)} · ${pad8(code)}`;
		img.onerror = () => {
			img.remove();
			slot.appendChild(el("span", "", cardName(code)));
		};
		slot.appendChild(img);
		slot.title = img.title;
		return slot;
	}
	function renderSlots(targetId, codes, mine, hidden) {
		const box = $(targetId);
		box.textContent = "";
		for (let i = 0; i < 5; i++) {
			box.appendChild(cardSlot(codes && codes[i], mine, hidden));
		}
	}
	function renderBoard() {
		const mine = state.seat >= 0 ? state.seat : 0;
		const other = mine === 0 ? 1 : 0;
		renderSlots("mzone-0", state.zones[mine].mzone, true);
		renderSlots("szone-0", state.zones[mine].szone, true);
		renderSlots("mzone-1", state.zones[other].mzone, false);
		renderSlots("szone-1", state.zones[other].szone, false);
		const field = $("fzone");
		field.textContent = "";
		const fieldCode = state.zones[other].fzone || state.zones[mine].fzone;
		field.appendChild(cardSlot(fieldCode, false, false));
		const hand = $("hand-0");
		hand.textContent = "";
		(state.hand[mine] || []).forEach((code) => {
			if (code) hand.appendChild(cardSlot(code, true, false));
			else hand.appendChild(el("div", "slot mine", "?"));
		});
		updateHud();
	}
	function renderDeckOptions() {
		const select = $("deck-select");
		select.textContent = "";
		DECKS.forEach((deck, i) => {
			const option = el("option", "", `${deck.tournament ? "🏆 " : "✓ "}${deck.name}（${deck.main.length}+${deck.extra.length}）`);
			option.value = String(i);
			select.appendChild(option);
		});
		const refresh = () => {
			const deck = currentDeck();
			$("deck-preview").textContent = `主卡组 ${deck.main.length} 张 · 额外 ${deck.extra.length} 张 · 副卡组 ${deck.side.length} 张`;
		};
		select.onchange = refresh;
		$("deck-custom").oninput = refresh;
		refresh();
	}

	/* ---------- 事件绑定 ---------- */
	for (const tab of document.querySelectorAll(".tab")) {
		tab.onclick = () => {
			for (const t of document.querySelectorAll(".tab")) t.classList.toggle("active", t === tab);
			for (const page of document.querySelectorAll(".page")) page.classList.toggle("active", page.id === `page-${tab.dataset.tab}`);
		};
	}
	$("in-ws").value = defaultWsUrl();
	$("btn-connect").onclick = connect;
	$("btn-disconnect").onclick = () => disconnect(false);
	$("btn-submit-deck").onclick = () => sendDeck(currentDeck());
	$("btn-ready").onclick = () => {
		state.ready = !state.ready;
		send(CTOS.READY, new Uint8Array(0));
		renderSeats();
		toast(state.ready ? "已准备" : "已取消准备");
	};
	$("btn-start").onclick = () => {
		send(CTOS.TRY_START, new Uint8Array(0));
		toast("已请求开始对局");
	};
	$("btn-chat").onclick = sendChat;
	$("chat-text").onkeydown = (event) => { if (event.key === "Enter") sendChat(); };
	$("btn-surrender").onclick = () => { if (confirm("确定要投降吗？")) send(CTOS.SURRENDER, new Uint8Array(0)); };
	$("btn-clear-log").onclick = () => { $("duel-log").textContent = ""; logSeq = 0; };

	renderDeckOptions();
	renderSeats();
	updateHud();
	fetch("card-names.json")
		.then((response) => response.json())
		.then((data) => { state.cardNames = data || {}; renderBoard(); })
		.catch(() => null);
})();
