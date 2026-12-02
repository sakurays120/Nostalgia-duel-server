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

	it("renders the flat table with two mirrored field grids and a centred phase bar", () => {
		for (const id of ["stage", "rb-table", "field-top", "field-bottom", "rb-phases", "hand-opp", "hand-mine", "rb-prompt"]) {
			expect(html).toContain(`id="${id}"`);
		}
		expect(html).toContain('class="rb-grid"');
		expect(html).toContain("grid-template-columns: repeat(9, var(--cw));");
		expect(html).not.toContain('id="plane"');
	});

	it("lays out both players' monster, spell/trap, field and pile slots on 9x2 grids", () => {
		for (const side of ["top", "bottom"]) {
			expect(html).toContain(`id="field-${side}"`);
		}
		for (const zone of ["deck", "extra", "gy", "banish", "m", "st", "field"]) {
			expect(html).toContain(`data-zone="${zone}"`);
		}
		// 2 halves x 2 rows x 9 cells, including the leading/trailing blank columns.
		expect((html.match(/class="rb-slot/g) || []).length).toBe(36);
		expect(html).toContain('data-zone="m" data-slot="4"');
		expect(html).toContain('data-zone="st" data-slot="4"');
		expect(html).toContain('id="hand-opp"');
		expect(html).toContain('id="hand-mine"');
		// hands wrap after six cards per row
		expect(html).toContain("grid-template-columns: repeat(6, var(--hw));");
		expect(html).toContain('rbBindOwner("top", top)');
		expect(html).toContain('rbBindOwner("bottom", bottom)');
		expect(html).toContain("function renderHalf(side, player)");
	});

	it("uses local card artwork with 8-digit padded file names", () => {
		expect(html).toContain('function localCardUrl(code) { return "/cards/card_img_full/goat/" + padCode8(code) + ".webp"; }');
		expect(html).toContain("function padCode8(code)");
		expect(html).toContain('.padStart(8, "0")');
		// The regex must survive the template literal: a bare "\d" would be
		// emitted as "d" and padding (hence every image URL) would break.
		expect(html).toContain("/^\\d{1,8}$/");
		expect(html).not.toContain("/^d{1,8}$/");
		expect(html).toContain('onerror="rbImgError(this)"');
		expect(html).toContain("function rbImgError(img)");
	});

	it("serves every card image from the local goat directory", () => {
		// Board cards, zone thumbnails and log thumbnails share one URL builder…
		expect(html).toContain('var img = node.tagName === "IMG" ? node : node.querySelector("img");');
		expect(html).toContain("if (img && !img.getAttribute(\"src\")) img.src = localCardUrl(code);");
		// …and the metadata API never overrides the artwork.
		expect(html).not.toContain("img.src = info.image");
		expect(html).toContain('escapeAttr(localCardUrl(code))');
		expect(html).toContain("function detailImgFallback(img)");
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

	it("renders face-down cards with the shared card back and type-coloured names", () => {
		expect(html).toContain('class="rb-back"');
		expect(html).toContain("rb-cardname");
		// The back is inlined as a data URI so it never depends on a static file.
		expect(html).toContain('--card-back: url("data:image/jpeg;base64,');
		expect(html).toContain("background-image: var(--card-back)");
		expect(html).toContain("isFacedown(");
		// six card-type colour classes: normal, effect, spell, trap, extra, ritual
		for (const cls of ["ct-normal", "ct-effect", "ct-spell", "ct-trap", "ct-extra", "ct-ritual"]) {
			expect(html).toContain(cls);
		}
		expect(html).toContain('if (t.indexOf("融合") >= 0 || t.indexOf("同调") >= 0 || t.indexOf("超量") >= 0 || t.indexOf("连接") >= 0) return "ct-extra";');
		expect(html).toContain('if (t.indexOf("仪式") >= 0) return "ct-ritual";');
	});

	it("shows the card back only on non-empty deck and extra deck piles", () => {
		expect(html).toContain(".rb-pileback {");
		expect(html).toContain('if (zone === "deck" || zone === "extra") {');
		expect(html).toContain("slot.innerHTML = '<div class=\"rb-pileback\"></div>';");
		// zero count clears the slot instead of painting a back
		expect(html).toContain("// An empty deck / extra deck shows nothing at all (no card back).");
		expect(html).toContain("if (total <= 0) return;");
	});

	it("opens the zone list for the owner recorded on the slot", () => {
		// data-owner already holds the logical player index per board half,
		// flipping it again would show the opposite player's pile.
		expect(html).toContain('var player = Number(zoneEl.getAttribute("data-owner"));');
		expect(html).not.toContain("viewFlipped ? owner : 1 - owner");
	});

	it("lays defense-position monsters sideways", () => {
		expect(html).toContain("function isDefense(pos) { return pos === 4 || pos === 8 || pos === 10 || pos === 12; }");
		expect(html).toContain("rotate: isDefense(mon[i].position)");
		expect(html).toContain("opts.rotate ? \" rb-rot\" : \"\"");
		expect(html).toContain(".rb-card.rb-rot {");
		expect(html).toContain("rotate(-90deg)");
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

	it("scales the table with pure CSS and keeps the landscape hint", () => {
		expect(html).toContain('id="rotate-hint"');
		expect(html).toContain("请横屏观看录像");
		expect(html).toContain("@media (orientation: portrait) and (max-width: 820px)");
		// card size follows both viewport axes and keeps the 59:83 ratio
		expect(html).toContain("--cw: min(9.4vw, 10.5vh, 96px);");
		expect(html).toContain("aspect-ratio: 59 / 83;");
		expect(html).toContain('addEventListener("resize", function () { if (data) render(); })');
		expect(html).toContain('addEventListener("orientationchange", function () { if (data) render(); })');
		expect(html).not.toContain("function applyMobileLayout()");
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
		expect(html).toContain("function renderHalf(side, player)");
	});
});
