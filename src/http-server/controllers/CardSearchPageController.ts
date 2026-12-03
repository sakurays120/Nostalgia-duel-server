import { Request, Response } from "express";

const CARD_IMAGE_BASE = "/cards/card_img_full/goat";

const TYPE_LABELS: Record<string, string> = {
	"Normal Monster": "通常怪兽",
	"Effect Monster": "效果怪兽",
	"Flip Effect Monster": "反转效果怪兽",
	"Fusion Monster": "融合怪兽",
	"Union Effect Monster": "联合怪兽",
	"Spirit Monster": "灵魂怪兽",
	"Toon Monster": "卡通怪兽",
	"Ritual Effect Monster": "仪式效果怪兽",
	"Ritual Monster": "仪式怪兽",
	"Spell Card": "魔法卡",
	"Trap Card": "陷阱卡",
	Token: "衍生物",
};

const RACE_LABELS: Array<[string, string]> = [
	["Aqua", "水族"],
	["Beast", "兽族"],
	["Beast-Warrior", "兽战士族"],
	["Continuous", "永续"],
	["Counter", "反击"],
	["Dinosaur", "恐龙族"],
	["Dragon", "龙族"],
	["Equip", "装备"],
	["Fairy", "天使族"],
	["Field", "场地"],
	["Fiend", "恶魔族"],
	["Fish", "鱼族"],
	["Insect", "昆虫族"],
	["Machine", "机械族"],
	["Normal", "通常"],
	["Plant", "植物族"],
	["Pyro", "炎族"],
	["Quick-Play", "速攻"],
	["Reptile", "爬虫族"],
	["Ritual", "仪式"],
	["Rock", "岩石族"],
	["Sea Serpent", "海龙族"],
	["Spellcaster", "魔法师族"],
	["Thunder", "雷族"],
	["Warrior", "战士族"],
	["Winged Beast", "鸟兽族"],
	["Zombie", "不死族"],
];

const ATTRIBUTE_LABELS: Array<[string, string]> = [
	["LIGHT", "光"],
	["DARK", "暗"],
	["EARTH", "地"],
	["WATER", "水"],
	["FIRE", "火"],
	["WIND", "风"],
	["DIVINE", "神"],
];

const FRAME_COLORS: Record<string, string> = {
	normal: "#c9a227",
	effect: "#c9752c",
	ritual: "#3a6fb5",
	fusion: "#7b52b8",
	spell: "#2f8a5f",
	trap: "#a83e46",
	token: "#5b6472",
};

export class CardSearchPageController {
	async run(req: Request, res: Response): Promise<void> {
		const formatParam = req.params.format;
		const format = Array.isArray(formatParam) ? formatParam[0] : (formatParam ?? "");

		// 查卡器只在 goat 赛制提供。
		if (format !== "goat") {
			res.status(404).send("Not Found");
			return;
		}

		res.status(200)
			.setHeader("Content-Type", "text/html; charset=utf-8")
			.send(renderCardSearchPage(format));
	}
}

export function renderCardSearchPage(formatId: string): string {
	const kindOptions = ["monster", "spell", "trap"]
		.map((value) => {
			const label = value === "monster" ? "怪兽" : value === "spell" ? "魔法" : "陷阱";
			return `<option value="${value}">${label}</option>`;
		})
		.join("");

	const attributeOptions = ATTRIBUTE_LABELS.map(
		([value, label]) => `<option value="${value}">${label}</option>`,
	).join("");

	const raceOptions = RACE_LABELS.map(
		([value, label]) => `<option value="${value}">${label}</option>`,
	).join("");

	const levelOptions = Array.from({ length: 11 }, (_, index) => index + 1)
		.map((level) => `<option value="${level}">★ ${level}</option>`)
		.join("");

	const typeLabelsJson = JSON.stringify(TYPE_LABELS);
	const raceLabelsJson = JSON.stringify(Object.fromEntries(RACE_LABELS));
	const attributeLabelsJson = JSON.stringify(Object.fromEntries(ATTRIBUTE_LABELS));
	const frameColorsJson = JSON.stringify(FRAME_COLORS);

	return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
	<meta charset="utf-8" />
	<meta name="viewport" content="width=device-width, initial-scale=1" />
	<title>Nostalgia Duel Server · ${formatId} 查卡器</title>
	<style>
		:root {
			--bg: #0d1117;
			--panel: #161b22;
			--panel-2: #21262d;
			--border: #30363d;
			--gold: #d29922;
			--gold-soft: #e3b341;
			--text: #c9d1d9;
			--text-bright: #f0f6fc;
			--muted: #8b949e;
			--primary: #1f6feb;
			--primary-hover: #388bfd;
			--detail-w: 372px;
		}
		* { box-sizing: border-box; margin: 0; padding: 0; }
		html, body { min-height: 100%; }
		body {
			color: var(--text);
			background: var(--bg);
			font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Microsoft YaHei", sans-serif;
			font-size: 14px;
		}
		header {
			position: sticky; top: 0; z-index: 20;
			display: flex; align-items: center; justify-content: space-between; gap: 12px;
			padding: 0.85rem 1.25rem;
			background: var(--panel);
			border-bottom: 1px solid var(--border);
		}
		.brand { display: flex; align-items: center; gap: 0.5rem; font-size: 1.1rem; font-weight: 600; color: var(--gold-soft); }
		.badge { font-size: 0.72rem; padding: 0.15rem 0.5rem; border-radius: 999px; background: rgba(210,153,34,.15); border: 1px solid rgba(210,153,34,.4); color: var(--gold-soft); }
		.nav-link { color: var(--muted); text-decoration: none; font-size: 0.85rem; }
		.nav-link:hover { color: var(--gold-soft); }

		/* 左：卡片详情；右：搜索 + 筛选 + 结果 */
		.layout {
			display: grid;
			grid-template-columns: var(--detail-w) minmax(0, 1fr);
			gap: 1rem;
			padding: 1rem 1.25rem 2rem;
			align-items: start;
		}
		.detail {
			position: sticky; top: 72px;
			max-height: calc(100vh - 88px);
			overflow-y: auto;
			background: var(--panel);
			border: 1px solid var(--border);
			border-radius: 10px;
			padding: 1rem 1.1rem 1.6rem;
		}
		.detail-close { display: none; position: absolute; top: 0.6rem; right: 0.7rem; background: transparent; border: none; color: var(--muted); font-size: 1.25rem; cursor: pointer; }
		.detail-close:hover { color: var(--gold-soft); }
		.detail-hint { color: var(--muted); font-size: 0.85rem; line-height: 1.7; padding: 1rem 0; text-align: center; }
		.ico { display: inline-flex; align-items: center; justify-content: center; width: 16px; height: 16px; border-radius: 50%; margin-right: 4px; border: 1px solid currentColor; font-size: 10px; font-weight: 700; font-style: normal; line-height: 1; vertical-align: middle; }
		.langbar { display: flex; gap: 0.4rem; margin-bottom: 0.7rem; }
		.lang-btn { background: var(--panel-2); border: 1px solid var(--border); color: var(--muted); border-radius: 6px; padding: 0.25rem 0.75rem; cursor: pointer; font-size: 0.85rem; }
		.lang-btn.active { background: var(--primary); color: #fff; border-color: var(--primary); }
		.fi { display: inline-flex; align-items: center; justify-content: center; width: 18px; height: 18px; border-radius: 50%; margin-right: 4px; color: #fff; font-size: 9px; font-weight: 700; font-style: normal; }
		.fi.cn { background: #d93a2b; }
		.fi.en { background: #2b5fd9; }
		.detail-head { display: flex; gap: 0.85rem; }
		.detail-img { width: 148px; flex: 0 0 148px; aspect-ratio: 59 / 86; border-radius: 8px; overflow: hidden; background: linear-gradient(155deg, #1b2434, #0b1018); display: flex; align-items: center; justify-content: center; color: var(--muted); font-size: 0.72rem; text-align: center; padding: 0.4rem; }
		.detail-img img { width: 100%; height: 100%; object-fit: cover; }
		.detail-meta { min-width: 0; }
		.detail-title { font-size: 1.02rem; color: var(--text-bright); font-weight: 600; line-height: 1.35; }
		.detail-sub { font-size: 0.76rem; color: var(--muted); margin-top: 0.2rem; word-break: break-word; }
		.tags { display: flex; flex-wrap: wrap; gap: 0.3rem; margin-top: 0.5rem; }
		.tag { font-size: 0.72rem; padding: 0.12rem 0.45rem; border-radius: 999px; background: var(--panel-2); border: 1px solid var(--border); color: var(--text); }
		.tag.stat { color: var(--gold-soft); border-color: rgba(210,153,34,.4); }
		.section { margin-top: 1rem; }
		.section h3 { font-size: 0.8rem; color: var(--gold-soft); font-weight: 600; margin-bottom: 0.35rem; letter-spacing: .04em; }
		.section .body { font-size: 0.84rem; line-height: 1.65; color: var(--text); white-space: pre-wrap; word-break: break-word; background: var(--panel-2); border: 1px solid var(--border); border-radius: 8px; padding: 0.6rem 0.7rem; }
		.section .muted { color: var(--muted); font-size: 0.78rem; }

		.content { min-width: 0; display: flex; flex-direction: column; gap: 0.75rem; }
		.toolbar {
			display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem;
			background: var(--panel); border: 1px solid var(--border); border-radius: 10px;
			padding: 0.7rem 0.8rem;
		}
		.toolbar .search { flex: 1 1 220px; min-width: 160px; }
		.toolbar .search input { width: 100%; }
		input[type="text"], input[type="number"], select {
			background: var(--panel-2);
			border: 1px solid var(--border);
			border-radius: 6px;
			color: var(--text-bright);
			padding: 0.45rem 0.55rem;
			font-size: 0.85rem;
			font-family: inherit;
			height: 34px;
		}
		input[type="text"] { min-width: 0; }
		select { width: 118px; }
		input[type="number"] { width: 92px; }
		input:focus, select:focus { outline: none; border-color: var(--primary); }
		button {
			border: 1px solid var(--border);
			background: var(--panel-2);
			color: var(--text-bright);
			border-radius: 6px;
			padding: 0 0.8rem;
			height: 34px;
			font-size: 0.85rem;
			font-family: inherit;
			cursor: pointer;
		}
		button:hover { border-color: var(--gold); color: var(--gold-soft); }
		button.primary { background: var(--primary); border-color: var(--primary); }
		button.primary:hover { background: var(--primary-hover); color: #fff; }
		button:disabled { opacity: .45; cursor: default; }
		.summary { font-size: 0.78rem; color: var(--muted); padding: 0 0.2rem; }
		.summary b { color: var(--gold-soft); }

		.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(132px, 1fr)); gap: 0.85rem; }
		.card {
			display: flex; flex-direction: column; gap: 0.35rem;
			background: var(--panel); border: 1px solid var(--border);
			border-radius: 10px; padding: 0.45rem;
			cursor: pointer; transition: transform .14s ease, border-color .14s ease;
		}
		.card:hover { transform: translateY(-2px); border-color: var(--gold); }
		.card.active { border-color: var(--gold); box-shadow: 0 0 0 1px var(--gold) inset; }
		.card-img {
			width: 100%;
			aspect-ratio: 59 / 86;
			border-radius: 6px;
			background: linear-gradient(155deg, #1b2434, #0b1018);
			overflow: hidden;
			display: flex; align-items: center; justify-content: center;
			color: var(--muted); font-size: 0.7rem; text-align: center; padding: 0.3rem;
		}
		.card-img img { width: 100%; height: 100%; object-fit: cover; display: block; }
		.card-name { font-size: 0.82rem; color: var(--text-bright); line-height: 1.3; min-height: 2.1em; }
		.card-type { font-size: 0.7rem; color: var(--muted); }
		.type-dot { display: inline-block; width: 7px; height: 7px; border-radius: 50%; margin-right: 4px; vertical-align: middle; }
		.pager { display: flex; align-items: center; justify-content: center; gap: 0.6rem; margin-top: 0.4rem; color: var(--muted); font-size: 0.82rem; }
		.empty { padding: 2.5rem 1rem; text-align: center; color: var(--muted); }
		.loading { color: var(--muted); font-size: 0.85rem; padding: 0.6rem 0; text-align: center; }

		@media (max-width: 1100px) {
			:root { --detail-w: 330px; }
			.detail-img { width: 120px; flex-basis: 120px; }
			select { width: 104px; }
		}
		@media (max-width: 900px) {
			.layout { grid-template-columns: minmax(0, 1fr); padding: 0.75rem; }
			.grid { grid-template-columns: repeat(auto-fill, minmax(112px, 1fr)); gap: 0.6rem; }
			.toolbar { gap: 0.4rem; }
			.toolbar .search { flex: 1 1 100%; }
			select { width: calc(50% - 0.2rem); }
			input[type="number"] { width: calc(50% - 0.2rem); }
			button { flex: 1 1 45%; }
			/* 手机上详情改为底部弹出 */
			.detail {
				position: fixed; left: 0; right: 0; bottom: 0; top: auto;
				width: 100%; max-height: 80vh; border-radius: 14px 14px 0 0;
				border: 1px solid var(--border); border-bottom: none;
				transform: translateY(102%); transition: transform .2s ease; z-index: 40;
				box-shadow: 0 -12px 30px rgba(0,0,0,.5);
			}
			.detail.open { transform: translateY(0); }
			.detail-close { display: block; }
			.detail-img { width: 128px; flex-basis: 128px; }
		}
	</style>
</head>
<body>
	<header>
		<div class="brand">Nostalgia Duel Server <span class="badge">${formatId} 查卡器</span></div>
		<a class="nav-link" href="/leaderboards/${formatId}">← 返回决斗专区</a>
	</header>

	<main class="layout">
		<aside class="detail" id="detail">
			<button class="detail-close" id="btn-close-detail" title="关闭"><i class="ico">×</i></button>
			<div class="langbar"><button class="lang-btn active" data-lang="cn"><i class="fi cn">中</i>中文</button><button class="lang-btn" data-lang="en"><i class="fi en">EN</i>En</button></div>
			<div id="detail-body"><div class="detail-hint">点击右侧卡片查看详情</div></div>
		</aside>

		<section class="content">
			<div class="toolbar">
				<div class="search">
					<input type="text" id="q" placeholder="搜索卡名或卡号，回车确认" autocomplete="off" />
				</div>
				<select id="kind" title="卡片种类"><option value="">全部种类</option>${kindOptions}</select>
				<select id="attribute" title="属性"><option value="">全部属性</option>${attributeOptions}</select>
				<select id="race" title="种族 / 魔法陷阱类型"><option value="">全部种族</option>${raceOptions}</select>
				<select id="level" title="等级"><option value="">全部等级</option>${levelOptions}</select>
				<input type="number" id="atkMin" placeholder="ATK ≥" title="攻击力下限" />
				<input type="number" id="atkMax" placeholder="ATK ≤" title="攻击力上限" />
				<button class="primary" id="btn-search"><i class="ico">查</i>搜索</button>
				<button id="btn-reset"><i class="ico">重</i>重置</button>
			</div>

			<div class="summary">共 <b id="total">0</b> 张卡片</div>
			<div id="grid" class="grid"></div>
			<div class="pager" id="pager" hidden>
				<button id="btn-prev"><i class="ico">←</i>上一页</button>
				<span id="page-label">1 / 1</span>
				<button id="btn-next"><i class="ico">→</i>下一页</button>
			</div>
			<div class="empty" id="empty" hidden>没有符合条件的卡片</div>
		</section>
	</main>

	<script>
		var TYPE_LABELS = ${typeLabelsJson};
		var RACE_LABELS = ${raceLabelsJson};
		var ATTRIBUTE_LABELS = ${attributeLabelsJson};
		var FRAME_COLORS = ${frameColorsJson};
		var CARD_IMAGE_BASE = "${CARD_IMAGE_BASE}";
		var FORMAT = "${formatId}";
		var PAGE_SIZE = 30;

		var state = { page: 1, totalPages: 1, active: "" };

		function $(id) { return document.getElementById(id); }
		function esc(text) {
			return String(text == null ? "" : text).replace(/[&<>"']/g, function (ch) {
				return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
			});
		}
		function nl(text) { return String(text == null ? "" : text).replace(/\\r\\n/g, "\\n").replace(/\\r/g, "\\n"); }
		function frameColor(frame) { return FRAME_COLORS[frame] || "#5b6472"; }
		function typeLabel(item) {
			return TYPE_LABELS[item.humanReadableCardType] || item.humanReadableCardType || "未知类型";
		}
		function imageUrl(cardId) { return CARD_IMAGE_BASE + "/" + cardId + ".webp"; }
		function isMobile() { return window.matchMedia("(max-width: 900px)").matches; }

		function collectQuery() {
			var params = new URLSearchParams();
			// 查卡器数据按赛制隔离，目前只提供 goat。
			params.set("format", FORMAT);
			var keyword = $("q").value.trim();
			if (keyword) params.set("q", keyword);
			if ($("kind").value) params.set("kind", $("kind").value);
			if ($("attribute").value) params.set("attribute", $("attribute").value);
			if ($("race").value) params.set("race", $("race").value);
			if ($("level").value) params.set("level", $("level").value);
			if ($("atkMin").value !== "") params.set("atkMin", $("atkMin").value);
			if ($("atkMax").value !== "") params.set("atkMax", $("atkMax").value);
			params.set("page", String(state.page));
			params.set("pageSize", String(PAGE_SIZE));
			return params.toString();
		}

		function renderGrid(items) {
			var grid = $("grid");
			if (!items.length) {
				grid.innerHTML = "";
				$("empty").hidden = false;
				return;
			}
			$("empty").hidden = true;
			grid.innerHTML = items.map(function (item) {
				var title = item.nameCn || item.nameJp || item.nameEn || item.cardId;
				return '<div class="card" data-card-id="' + esc(item.cardId) + '">' +
					'<div class="card-img">' +
						'<img loading="lazy" src="' + esc(imageUrl(item.cardId)) + '" alt="' + esc(title) +
						'" onerror="this.style.display=\\'none\\';this.parentNode.textContent=\\'' + esc(title).replace(/'/g, "") + '\\';">' +
					'</div>' +
					'<div class="card-name">' + esc(title) + '</div>' +
					'<div class="card-type"><span class="type-dot" style="background:' + frameColor(item.frameType) + '"></span>' +
						esc(typeLabel(item)) + '</div>' +
				'</div>';
			}).join("");
		}

		function loadPage() {
			var grid = $("grid");
			grid.innerHTML = '<div class="loading">加载中…</div>';
			fetch("/api/card-db?" + collectQuery())
				.then(function (res) { return res.json(); })
				.then(function (body) {
					if (!body.success) throw new Error(body.error || "查询失败");
					var data = body.data;
					state.totalPages = Math.max(1, Math.ceil(data.total / data.pageSize));
					$("total").textContent = data.total;
					$("pager").hidden = state.totalPages <= 1;
					$("page-label").textContent = state.page + " / " + state.totalPages;
					$("btn-prev").disabled = state.page <= 1;
					$("btn-next").disabled = state.page >= state.totalPages;
					renderGrid(data.items);
					// 桌面端左侧详情栏常驻，默认展示第一张。
					if (!isMobile() && data.items.length) {
						openDetail(data.items[0].cardId, true);
					}
				})
				.catch(function (error) {
					grid.innerHTML = '<div class="empty">' + esc(error.message) + '</div>';
				});
		}

		function section(title, text) {
			if (!text) return "";
			return '<div class="section"><h3>' + title + '</h3><div class="body">' + esc(nl(text)) + '</div></div>';
		}

		var detailLang = 'cn';
		var detailCard = null;

		function langField(card, key) {
			return detailLang === 'cn' ? card[key + 'Cn'] : card[key];
		}

		function paintDetail() {
			var card = detailCard;
			if (!card) return;
			var title = card.nameCn || card.nameJp || card.nameEn || card.cardId;
			var alt = [card.nameEn, card.nameJp, card.nameCn].filter(function (v, i, arr) {
				return v && v !== title && arr.indexOf(v) === i;
			}).join(" · ");
			var tags = '<span class="tag">' + esc(typeLabel(card)) + '</span>';
			if (card.attribute) tags += '<span class="tag">' + esc(ATTRIBUTE_LABELS[card.attribute] || card.attribute) + '</span>';
			if (card.race) tags += '<span class="tag">' + esc(RACE_LABELS[card.race] || card.race) + '</span>';
			if (card.level) tags += '<span class="tag">★ ' + esc(card.level) + '</span>';
			if (card.atk) tags += '<span class="tag stat">ATK ' + esc(card.atk) + '</span>';
			if (card.def) tags += '<span class="tag stat">DEF ' + esc(card.def) + '</span>';

			var html = '<div class="detail-head">' +
				'<div class="detail-img"><img src="' + esc(imageUrl(card.cardId)) + '" alt="' + esc(title) + '" ' +
					'onerror="this.style.display=\\'none\\';this.parentNode.textContent=\\'暂无卡图\\';"></div>' +
				'<div class="detail-meta">' +
					'<div class="detail-title">' + esc(title) + '</div>' +
					(alt ? '<div class="detail-sub">' + esc(alt) + '</div>' : "") +
					'<div class="detail-sub">卡片密码 ' + esc(card.cardId) + '</div>' +
					'<div class="tags">' + tags + '</div>' +
				'</div>' +
			'</div>';
			html += section("卡片效果", langField(card, "desc"));
			html += section("效果介绍", langField(card, "intro"));
			html += section("常见问题", langField(card, "faq"));
			html += section("卡片规则", langField(card, "rulings"));
			html += section("卡片问题", langField(card, "qas"));
			if (!langField(card, "desc")) {
				html += '<div class="section"><h3>卡片效果</h3><div class="muted">' + (detailLang === 'cn' ? '暂无中文效果文本' : '暂无效果文本') + '</div></div>';
			}
			$("detail-body").innerHTML = html;
		}

		function renderDetail(card) {
			detailCard = card;
			paintDetail();
			$("detail").scrollTop = 0;
		}

		function openDetail(cardId, silent) {
			state.active = cardId;
			var cards = document.querySelectorAll(".card");
			for (var i = 0; i < cards.length; i++) {
				cards[i].classList.toggle("active", cards[i].getAttribute("data-card-id") === cardId);
			}
			if (isMobile() && !silent) {
				$("detail").classList.add("open");
			}
			$("detail-body").innerHTML = '<div class="loading">加载中…</div>';
			fetch("/api/card-db/" + encodeURIComponent(cardId) + "?format=" + encodeURIComponent(FORMAT))
				.then(function (res) { return res.json(); })
				.then(function (body) {
					if (!body.success) throw new Error(body.error || "加载失败");
					renderDetail(body.data);
				})
				.catch(function (error) {
					$("detail-body").innerHTML = '<div class="empty">' + esc(error.message) + '</div>';
				});
		}

		$("grid").addEventListener("click", function (event) {
			var card = event.target.closest ? event.target.closest(".card[data-card-id]") : null;
			if (card) openDetail(card.getAttribute("data-card-id"));
		});
		$("btn-search").addEventListener("click", function () { state.page = 1; loadPage(); });
		$("q").addEventListener("keydown", function (event) {
			if (event.key === "Enter") { state.page = 1; loadPage(); }
		});
		$("btn-reset").addEventListener("click", function () {
			["q", "kind", "attribute", "race", "level", "atkMin", "atkMax"].forEach(function (id) { $(id).value = ""; });
			state.page = 1;
			loadPage();
		});
		$("btn-prev").addEventListener("click", function () {
			if (state.page > 1) { state.page -= 1; loadPage(); }
		});
		$("btn-next").addEventListener("click", function () {
			if (state.page < state.totalPages) { state.page += 1; loadPage(); }
		});
		$("btn-close-detail").addEventListener("click", function () { $("detail").classList.remove("open"); });
		var langButtons = document.querySelectorAll(".lang-btn");
		for (var li = 0; li < langButtons.length; li++) {
			langButtons[li].addEventListener("click", function () {
				detailLang = this.getAttribute("data-lang");
				for (var lj = 0; lj < langButtons.length; lj++) langButtons[lj].classList.toggle("active", langButtons[lj] === this);
				paintDetail();
			});
		}

		loadPage();
	</script>
</body>
</html>`;
}
