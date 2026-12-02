import { renderReplayPlayPage } from "./ReplayPlayPageController";

describe("ReplayPlayPageBehavior", () => {
	const html = renderReplayPlayPage("goat", "rep-1", []);

	it("renders YGOPro-style phase bar with all seven phases", () => {
		for (const phase of ["D", "P", "SP", "MP1", "BP", "MP2", "EP"]) {
			expect(html).toContain(`data-phase-label="${phase}"`);
		}
		expect(html).toContain('id="phase-bar"');
	});

	it("renders full control bar with view, sound, facedown, hand and zoom controls", () => {
		for (const id of [
			"btn-play",
			"btn-step",
			"btn-restart",
			"btn-toggle-view",
			"btn-toggle-sound",
			"btn-toggle-facedown",
			"btn-toggle-hands",
			"btn-zoom",
			"btn-more",
			"btn-exit",
		]) {
			expect(html).toContain(`id="${id}"`);
		}
	});

	it("renders the left control panel with player info and jump-to-turn input", () => {
		expect(html).toContain('id="player-infos"');
		expect(html).toContain('id="duel-meta"');
		expect(html).toContain('id="jump-input"');
		expect(html).toContain("跳到回合");
		expect(html).toContain("function renderPlayerInfos()");
		expect(html).toContain("'<div class=\"hc\">手牌 ' + p.hand.length + '</div></div>'");
		expect(html).not.toContain("'<div class=\"lp\">' + p.lp + '</div>'");
	});

	it("renders the 3D stage with plane, grid and card layer", () => {
		for (const id of ["stage", "plane", "grid", "cardLayer", "lpOpp", "lpMe", "phases", "fasesCentro", "historial", "banner", "phasecard", "prompt"]) {
			expect(html).toContain(`id="${id}"`);
		}
		expect(html).toContain("perspective:2400px");
		expect(html).toContain("transform-style:preserve-3d");
		expect(html).toContain("rotateX(var(--tilt))");
		expect(html).toContain("transform-origin:top center");
		expect(html).toContain("translate3d(");
		expect(html).toContain("stage.clientWidth - 28");
		expect(html).toContain("stage.clientHeight - 28");
	});

	it("lays out both players' monster, spell/trap, field and pile slots", () => {
		for (const owner of ["0", "1"]) {
			for (const zone of ["deck", "extra", "gy", "banish", "m", "st", "field"]) {
				expect(html).toContain(`data-owner="${owner}" data-zone="${zone}"`);
			}
		}
		expect(html).toContain('data-zone="st" data-slot="4"');
		expect(html).toContain('data-zone="m" data-slot="4"');
		expect(html).toContain('data-hand-owner="0"');
		expect(html).toContain('data-hand-owner="1"');
		expect(html).toContain("slotPoint(owner, \"hand\", 0)");
		expect(html).toContain(".card.in-hand{width:var(--hw,72px);height:var(--hh,105px)}");
		expect(html).toContain("stageCardHtml(card, startX + i * (handW + gap), handSlot.y");
		expect(html).toContain("对手手牌");
		expect(html).toContain("我的手牌");
		expect(html).toContain("#fasesCentro{display:none}");
		expect(html).toContain("#phasecard{position:absolute;right:20px;top:calc(50% + 160px)");
		expect(html).toContain("#phases{position:absolute;right:20px;top:50%");
	});

	it("uses local card artwork with 8-digit padded file names", () => {
		expect(html).toContain('function localCardUrl(code) { return "/cards/card_img_full/goat/" + padCode8(code) + ".webp"; }');
		expect(html).toContain("function padCode8(code)");
		expect(html).toContain('.padStart(8, "0")');
		expect(html).toContain('onerror="cimgFallback(this)"');
		expect(html).toContain("function cimgFallback(img)");
	});

	it("renders card detail modal that opens from the stage and log thumbnails", () => {
		expect(html).toContain('id="card-modal"');
		expect(html).toContain('id="cm-close"');
		expect(html).toContain("openCardDetail");
		expect(html).toContain("renderCardDetail");
		expect(html).toContain("closeCardDetail");
		expect(html).toContain('classList.add("open")');
		for (const field of ["cm-name", "cm-alt", "cm-tags", "cm-grid", "效果", "FAQ / 调整"]) {
			expect(html).toContain(field);
		}
		for (const field of ["card.typeText", "card.limitation", "card.rarity", "card.packs", "card.faq", "card.nameJa", "card.nameEn"]) {
			expect(html).toContain(field);
		}
		expect(html).toContain('getElementById("stage").addEventListener("click"');
		expect(html).toContain('data-card-kind") === "card"');
		expect(html).toContain('img.thumb[data-card-code]');
		expect(html).toContain('e.key !== "Escape"');
	});

	it("makes deck, extra, grave and removed zones clickable with a list popup", () => {
		expect(html).toContain('id="zone-modal"');
		expect(html).toContain('id="zm-close"');
		expect(html).toContain("function openZoneList(zone, player)");
		expect(html).toContain('var ZONE_TITLES = { deck: "主卡组", extra: "额外卡组", grave: "墓地", removed: "除外区" }');
		expect(html).toContain('[data-zone][data-owner]');
		expect(html).toContain('if (zone === "gy") zone = "grave"');
		expect(html).toContain('if (zone === "banish") zone = "removed"');
		expect(html).toContain('data-zone="banish"');
		expect(html).toContain("function zoneArray(player, location)");
		expect(html).toContain("deck: [], extra: [], grave: [], removed: [], field: null");
	});

	it("renders face-down field cards by name and hidden hands by card back", () => {
		expect(html).toContain('if (opts.facedown) cls += " facedown"');
		expect(html).toContain('if (opts.setcard) cls += " setcard"');
		expect(html).toContain(".card.setcard .face.front");
		expect(html).toContain(".card.facedown .face.front{display:none}");
		expect(html).toContain("isFacedown(card.position)");
	});

	it("pauses playback while a popup is open and resumes after closing", () => {
		expect(html).toContain("var resumeAfterPopup = false;");
		expect(html).toContain("resumeAfterPopup = playing;");
		expect(html).toContain("function pauseForPopup()");
		expect(html).toContain("function resumeIfPaused()");
		expect(html).toContain("pauseForPopup();");
		expect(html).toContain("resumeIfPaused();");
		expect(html).toContain('".card-modal.open, .zone-modal.open"');
	});

	it("supports mobile landscape with a rotate hint and compact stage", () => {
		expect(html).toContain('id="rotate-hint"');
		expect(html).toContain("请横屏观看录像");
		expect(html).toContain("@media (orientation: portrait) and (max-width: 820px)");
		expect(html).toContain(".board.compact");
		expect(html).toContain(".app.compact .sidebar");
		expect(html).toContain("function applyMobileLayout()");
		expect(html).toContain('addEventListener("orientationchange", applyMobileLayout)');
		expect(html).toContain('getElementById("stage")');
		expect(html).toContain('plane.style.transform = "rotateX(var(--tilt)) scale("');
		expect(html).toContain(".board.compact #prompt,.board.compact #historial{display:none}");
		expect(html).toContain(".board.compact{--cw:84px;--ch:104px;--colw:132px;--gap:4px;--hw:50px;--hh:70px");
		expect(html).toContain(".board.compact .slot.hand-zone{height:70px}");
		expect(html).toContain("var handW = parseFloat(csHand.getPropertyValue(\"--hw\")) || 72;");
		expect(html).toContain("requestAnimationFrame(function () { if (data) render(); });");
		expect(html).toContain("window.innerHeight <= 520");
	});

	it("appends the configurable card image version to API image URLs for card details", () => {
		const versioned = renderReplayPlayPage("goat", "rep-1", [], "v7");
		expect(versioned).toContain('var CARD_IMG_VERSION = "v7";');
		expect(versioned).toContain('"/image?v=" + encodeURIComponent(CARD_IMG_VERSION)');
		expect(versioned).toContain("/api/cards/");
	});

	it("keeps message-driven playback state and engine version selection", () => {
		expect(html).toContain('var FORMAT = "goat";');
		expect(html).toContain('var REPLAY_ID = "rep-1";');
		expect(html).toContain("applyMessage");
		expect(html).toContain("engine-select");
		expect(html).toContain("function renderStage()");
		expect(html).toContain("function slotPoint(");
	});
});
