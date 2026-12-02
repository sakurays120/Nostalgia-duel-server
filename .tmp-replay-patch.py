import pathlib

p = "src/http-server/controllers/ReplayPlayPageController.ts"
s = pathlib.Path(p).read_text(encoding="utf-8")

# 1) cardTypeClass: extra deck -> purple
old = '''function cardTypeClass(typeText) {
  var t = String(typeText || "");
  if (t.indexOf("魔法") >= 0) return "ct-spell";
  if (t.indexOf("陷阱") >= 0) return "ct-trap";
  if (t.indexOf("怪兽") >= 0) {
    if (t.indexOf("仪式") >= 0) return "ct-ritual";
    if (t.indexOf("融合") >= 0) return "ct-fusion";
    if (t.indexOf("效果") >= 0 || t.indexOf("同调") >= 0 || t.indexOf("超量") >= 0 || t.indexOf("连接") >= 0) return "ct-effect";
    return "ct-normal";
  }
  return "";
}'''
new = '''function cardTypeClass(typeText) {
  var t = String(typeText || "");
  if (t.indexOf("魔法") >= 0) return "ct-spell";
  if (t.indexOf("陷阱") >= 0) return "ct-trap";
  if (t.indexOf("怪兽") >= 0) {
    if (t.indexOf("仪式") >= 0) return "ct-ritual";
    if (t.indexOf("融合") >= 0 || t.indexOf("同调") >= 0 || t.indexOf("超量") >= 0 || t.indexOf("连接") >= 0) return "ct-extra";
    if (t.indexOf("效果") >= 0) return "ct-effect";
    return "ct-normal";
  }
  return "";
}'''
assert s.count(old) == 1, "cardTypeClass"
s = s.replace(old, new)

# 2) cimgFallback adapts to the new card DOM
old = '''function cimgFallback(img) {
  img.style.display = "none";
  var face = img.parentNode;
  if (face && face.classList) face.classList.remove("hasimg");
}'''
new = '''function cimgFallback(img) { rbImgError(img); }
function rbImgError(img) {
  img.style.display = "none";
  var card = img.closest ? img.closest(".rb-card") : null;
  if (card) card.classList.add("rb-imgfail");
}'''
assert s.count(old) == 1, "cimgFallback"
s = s.replace(old, new)

# 3) hydrateCardImages for the new card DOM
start = s.index("/* Fill every placeholder img from the cache once its card data resolves. */")
end = s.index("/* ---------- 卡牌详情弹窗 ---------- */", start)
new_hydrate = '''/* Hydrate every rendered card: type colour class, authoritative name and image. */
function hydrateCardImages() {
  var cards = document.querySelectorAll(".rb-card[data-card-code]:not([data-hydrated])");
  for (var i = 0; i < cards.length; i++) {
    (function (cardEl) {
      var code = cardEl.getAttribute("data-card-code");
      cardEl.setAttribute("data-hydrated", "1");
      loadCard(code).then(function (info) {
        if (!cardEl.isConnected) return;
        if (info && info.card) {
          var tc = cardTypeClass(info.card.typeText);
          if (tc) cardEl.classList.add(tc);
          var label = cardEl.querySelector(".rb-cardname");
          if (label && info.card.name) label.textContent = info.card.name;
        }
        var img = cardEl.querySelector("img.rb-img");
        if (img && info && info.image) img.src = info.image;
      });
    })(cards[i]);
  }
}
'''
s = s[:start] + new_hydrate + s[end:]

# 4) render helpers
start = s.index("function stageCardHtml(card, x, y, opts) {")
end = s.index("function render() {", start)
new_render = '''function rbCardHtml(card, owner, zone, opts) {
  if (!card) return "";
  opts = opts || {};
  var code = card.code || 0;
  var down = !!opts.facedown;
  var name = escapeHtml(cname(code));
  var inner = down
    ? '<div class="rb-back"><span class="rb-cardname">' + name + '</span></div>'
    : '<div class="rb-front"><img class="rb-img" data-card-code="' + code + '" data-card-kind="card" src="' + escapeAttr(localCardUrl(code)) + '" alt="" onerror="rbImgError(this)"><span class="rb-cardname">' + name + '</span></div>';
  return '<div class="rb-card' + (down ? " rb-down" : "") + '" data-card-code="' + code + '" data-card-kind="card" data-owner="' + owner + '" data-zone="' + zone + '">' + inner + '</div>';
}
function localCardUrl(code) { return "/cards/card_img_full/goat/" + padCode8(code) + ".webp"; }
function rbSlot(side, zone, seq) {
  return document.querySelector('#field-' + side + ' .rb-slot[data-zone="' + zone + '"][data-slot="' + (seq || 0) + '"]');
}
function rbBindOwner(side, owner) {
  var slots = document.querySelectorAll("#field-" + side + " .rb-slot[data-zone]");
  for (var i = 0; i < slots.length; i++) slots[i].setAttribute("data-owner", String(owner));
}
function rbPlace(side, owner, zone, seq, card, opts) {
  var slot = rbSlot(side, zone, seq);
  if (!slot) return;
  if (card) slot.innerHTML = rbCardHtml(card, owner, zone, opts);
  slot.classList.toggle("rb-has", !!card);
}
function rbPile(side, player, zone, cards, count, faceDown) {
  var slot = rbSlot(side, zone, 0);
  if (!slot) return;
  var total = typeof count === "number" ? count : cards.length;
  if (cards.length) {
    slot.innerHTML = rbCardHtml({ code: cards[cards.length - 1] }, player, zone, { facedown: faceDown });
    slot.classList.add("rb-has");
  }
  if (total > 0) {
    var badge = document.createElement("span");
    badge.className = "rb-count";
    badge.textContent = total;
    slot.appendChild(badge);
  }
}
function renderHalf(side, player) {
  var p = state.players[player];
  var mon = p.mzone || [];
  var st = p.szone || [];
  for (var i = 0; i < 5; i++) {
    if (mon[i]) rbPlace(side, player, "m", i, mon[i], { facedown: isFacedown(mon[i].position) });
    if (st[i]) rbPlace(side, player, "st", i, st[i], { facedown: isFacedown(st[i].position) });
  }
  if (p.field) rbPlace(side, player, "field", 0, p.field, { facedown: isFacedown(p.field.position) });
  rbPile(side, player, "deck", p.deck || [], p.deckCount, true);
  rbPile(side, player, "extra", p.extra || [], p.extraCount, true);
  rbPile(side, player, "gy", p.grave || [], p.graveCount, false);
  rbPile(side, player, "banish", p.removed || [], p.removedCount, false);
}
function renderHand(which, player) {
  var box = document.getElementById("hand-" + which);
  if (!box) return;
  var p = state.players[player];
  var hide = !showBothHands && player !== 0;
  var html = "";
  for (var i = 0; i < p.hand.length; i++) {
    html += rbCardHtml({ code: p.hand[i] }, player, "hand", { facedown: hide });
  }
  box.innerHTML = html;
}
function renderStage() {
  var top = viewFlipped ? 0 : 1;
  var bottom = viewFlipped ? 1 : 0;
  var slots = document.querySelectorAll(".rb-slot");
  for (var i = 0; i < slots.length; i++) { slots[i].innerHTML = ""; slots[i].classList.remove("rb-has"); }
  rbBindOwner("top", top);
  rbBindOwner("bottom", bottom);
  renderHalf("top", top);
  renderHalf("bottom", bottom);
  renderHand("opp", top);
  renderHand("mine", bottom);
  document.getElementById("nomOpp").textContent = data.playerNames[top];
  document.getElementById("lpOppVal").textContent = state.players[top].lp;
  document.getElementById("nomMe").textContent = data.playerNames[bottom];
  document.getElementById("lpMeVal").textContent = state.players[bottom].lp;
}
'''
s = s[:start] + new_render + s[end:]

# 5) render(): phase highlight + prompt
old = '''  document.querySelectorAll("#phases .ph, #fasesCentro .fc").forEach(function (el) {
    var on = el.getAttribute("data-p") === code;
    el.classList.toggle("on", on);
  });
  var phaseText = PHASES[state.phase] || ("阶段 " + state.phase);
  document.querySelector("#prompt .pfase").textContent = phaseText;
  document.querySelector("#prompt .ptitle").textContent = state.recent || ("第 " + state.turn + " 回合");
  document.querySelector("#phasecard .pcmain").textContent = phaseText;
  document.getElementById("phasecard").classList.toggle("show", !!code && code !== "DP");'''
new = '''  document.querySelectorAll("#rb-phases .ph").forEach(function (el) {
    var on = el.getAttribute("data-p") === code;
    el.classList.toggle("on", on);
  });
  var phaseText = PHASES[state.phase] || ("阶段 " + state.phase);
  var prompt = document.getElementById("prompt");
  if (prompt) {
    var pf = prompt.querySelector(".pfase");
    var pt = prompt.querySelector(".ptitle");
    if (pf) pf.textContent = phaseText;
    if (pt) pt.textContent = state.recent || ("第 " + state.turn + " 回合");
  }'''
assert s.count(old) == 1, "render phase"
s = s.replace(old, new)

pathlib.Path(p).write_text(s, encoding="utf-8")
print("js replaced, len", len(s))
