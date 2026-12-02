import { Request, Response } from "express";

import { listGoatEngineVersions } from "@shared/stats/replay-playback/application/SimulateReplayPlayback";
import { config } from "src/config";

const PAGE_HTML = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>播放 · 录像回放</title>
<style>
* { margin: 0; padding: 0; box-sizing: border-box; }
html, body { height: 100%; }
body { background: #090c12; color: #d8dee9; font-family: "Microsoft YaHei", "PingFang SC", Arial, sans-serif; overflow: hidden; font-size: 12px; }
.app { display: flex; height: 100vh; }

/* ---------- 左侧控制栏 ---------- */
.sidebar { width: 188px; flex-shrink: 0; background: #10141c; border-right: 1px solid #222a38; display: flex; flex-direction: column; min-height: 0; overflow: hidden; }
.player-infos { display: flex; gap: 4px; padding: 6px 6px 2px; }
.pinfo { flex: 1; min-width: 0; background: #171d28; border: 1px solid #2a3444; border-radius: 3px; padding: 5px 6px; }
.pinfo .nm { font-weight: 600; color: #eef2f8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-size: 12px; }
.pinfo .lp { font-size: 18px; font-weight: 700; color: #e8edf5; line-height: 1.1; }
.pinfo .hc { color: #7f8a9e; font-size: 10px; }
.pinfo.turn { border-color: #b23a72; box-shadow: inset 0 0 0 1px rgba(178,58,114,.4); }
.duel-meta { padding: 4px 8px 6px; color: #7f8a9e; font-size: 10px; line-height: 1.45; word-break: break-all; }
.duel-meta .hl { color: #c8d1e0; }
.duel-meta .act { color: #9fb0cc; }

/* 阶段按钮 */
.phasebar { display: flex; gap: 2px; padding: 0 6px 6px; }
.phase { flex: 1; text-align: center; padding: 3px 0; font-size: 10px; color: #6f7a8e; background: #171d28; border: 1px solid #2a3444; border-radius: 2px; user-select: none; }
.phase.active { background: #b23a72; color: #fff; border-color: #d14b88; font-weight: 700; }

/* 控制按钮两列网格 */
.ctrl-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; padding: 0 6px 6px; }
.ctrl-grid button, .ctrl-grid select { width: 100%; min-width: 0; background: #171d28; color: #b9c3d4; border: 1px solid #2a3444; border-radius: 3px; padding: 4px 2px; font-size: 10px; cursor: pointer; text-align: center; }
.ctrl-grid button:hover { background: #202a3a; }
.ctrl-grid button.on { border-color: #d14b88; color: #ffd0e4; }
.ctrl-grid button:disabled { opacity: .4; cursor: default; }
.ctrl-grid .wide { grid-column: span 2; }
.jump-row { grid-column: span 2; display: flex; gap: 3px; align-items: stretch; }
.jump-row input { width: 42px; min-width: 0; background: #0d1119; color: #e8edf5; border: 1px solid #2a3444; border-radius: 3px; padding: 4px; font-size: 11px; }
.jump-row .total { flex: 1; background: #0d1119; border: 1px solid #2a3444; border-radius: 3px; padding: 4px 6px; color: #7f8a9e; font-size: 11px; display: flex; align-items: center; }
.jump-row button { width: auto; flex-shrink: 0; padding: 4px 8px; white-space: nowrap; }

/* 操作记录 */
.log-header { padding: 5px 8px; font-weight: 600; color: #eaf1fb; background: #2f6db0; border-top: 1px solid #3a7cc4; border-bottom: 1px solid #245590; }
.loglist { flex: 1; min-height: 0; overflow-y: auto; padding: 4px 0; font-size: 10px; }
.logitem { display: flex; align-items: center; gap: 5px; padding: 3px 7px; color: #9aa6bb; cursor: pointer; border-left: 2px solid transparent; line-height: 1.3; }
.logitem:hover { background: #182031; }
.logitem.current { background: #1f2c44; border-left-color: #d14b88; color: #eaf1fb; }
.logitem .thumb { width: 26px; height: 36px; flex-shrink: 0; border-radius: 2px; object-fit: cover; background: #1a2230; border: 1px solid #2a3444; }
.logitem .thumb-ph { width: 26px; height: 36px; flex-shrink: 0; }
.logitem .txt { min-width: 0; }
.logitem .idx { color: #5a6578; margin-right: 5px; }
.log-empty { padding: 10px; color: #5a6578; text-align: center; }


/* ---------- 3D 牌桌 ---------- */
:root{--cw:112px;--ch:163px;--colw:168px;--gap:8px;--tilt:11deg;--hw:72px;--hh:105px;--gold:#d8b45c;--blue:#4ea8ff;--edge:rgba(120,160,220,.22);--ease:cubic-bezier(.22,.9,.28,1)}
html,body{height:100svh;height:100dvh}
#stage{flex:1;position:relative;perspective:2400px;perspective-origin:50% 40%;display:flex;align-items:flex-start;justify-content:center;min-width:0;padding-top:10px;overflow:hidden;background:radial-gradient(1200px 800px at 50% 40%,#16203a 0%,#0b1020 60%,#05070d 100%)}
#plane{position:relative;transform:rotateX(var(--tilt));transform-origin:top center;transform-style:preserve-3d}
#grid{display:grid;grid-template-columns:repeat(9,var(--colw));justify-items:center;gap:var(--gap);padding:18px;border-radius:2px;background:linear-gradient(180deg,rgba(20,32,56,.5),rgba(8,12,24,.72));border:1px solid var(--edge);box-shadow:0 50px 110px rgba(0,0,0,.75),inset 0 0 80px rgba(40,80,140,.16)}
#grid .divider{grid-column:1/-1;height:2px;margin:7px 0;background:linear-gradient(90deg,transparent,rgba(216,180,92,.55),rgba(78,168,255,.5),rgba(216,180,92,.55),transparent)}
.slot{width:var(--cw);height:var(--ch);border:1px solid rgba(120,160,220,.3);border-radius:3px;background:linear-gradient(160deg,rgba(60,95,150,.14),rgba(10,18,34,.5));position:relative;transition:.2s var(--ease)}
.slot.empty-label::after{content:attr(data-label);position:absolute;inset:0;display:grid;place-items:center;font-size:10px;letter-spacing:.14em;color:rgba(160,190,230,.32);text-align:center;padding:6px;line-height:1.5}
.slot.st{background:linear-gradient(160deg,rgba(46,120,110,.14),rgba(10,18,34,.5));border-color:rgba(90,190,170,.26)}
.slot.special{background:linear-gradient(160deg,rgba(120,90,160,.14),rgba(10,18,34,.5));border-color:rgba(170,130,220,.24)}
.slot.banish{background:linear-gradient(160deg,rgba(150,80,90,.16),rgba(10,18,34,.5));border-color:rgba(220,120,130,.28)}
.slot.blank{border:none;background:none}
.slot.hand-zone{grid-column:1/-1;width:100%;height:118px;background:linear-gradient(180deg,rgba(20,32,56,.35),rgba(8,12,24,.25));border-color:rgba(120,160,220,.16)}
.slot.hand-zone .hand-label{position:absolute;left:10px;top:8px;font-size:10px;letter-spacing:.12em;color:rgba(160,190,230,.45)}
.slot.browsable{cursor:zoom-in}
.slot.browsable:hover{border-color:rgba(216,180,92,.7);box-shadow:0 0 0 1px rgba(216,180,92,.5),0 0 22px rgba(216,180,92,.3)}
.slot .pile-n{position:absolute;top:4px;right:5px;z-index:2;color:#ffe2a0;font-size:12px;font-weight:700;text-shadow:0 1px 3px #000}
#cardLayer{position:absolute;inset:0;transform-style:preserve-3d;pointer-events:none}
.card{position:absolute;top:0;left:0;width:var(--cw);height:var(--ch);transform-style:preserve-3d;pointer-events:auto;cursor:pointer;will-change:transform}
.card.in-hand{width:var(--hw,72px);height:var(--hh,105px)}
.card.in-hand .fbname{font-size:8px}
.card.in-hand .fbstats{font-size:8px}
.card .shake{position:absolute;inset:0;transform-style:preserve-3d}
.card .inner{position:absolute;inset:0;transform-style:preserve-3d;transition:transform .35s var(--ease);border-radius:3px}
.card.facedown .inner{transform:rotateY(180deg)}
.face{position:absolute;inset:0;backface-visibility:hidden;border-radius:3px;overflow:hidden;box-shadow:0 8px 18px rgba(0,0,0,.62)}
.face.back{transform:rotateY(180deg);background:radial-gradient(circle at 50% 42%,#6d4f18 0%,#3a2a10 45%,#1b1408 100%);border:2px solid #8b6a24;display:grid;place-items:center}
.face.back::after{content:"";width:50%;height:50%;background:radial-gradient(circle,rgba(255,225,150,.9),rgba(200,150,60,.15) 60%,transparent 70%);border-radius:50%}
.face.front{background:#0a0e18;overflow:hidden}
.cimg{position:absolute;inset:0;width:100%;height:100%;object-fit:fill;border-radius:3px}
.face.front.hasimg .cimg{opacity:1}
.face.front:not(.hasimg) .cimg{opacity:0}
.fallback{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;padding:8px;text-align:center;border:2px solid rgba(0,0,0,.5);border-radius:3px;background:linear-gradient(155deg,#412a5e,#170b22)}
.card.spell .fallback{background:linear-gradient(155deg,#14544c,#062420)}
.card.trap .fallback{background:linear-gradient(155deg,#5c1f42,#26081a)}
.fbname{font-size:10px;font-weight:700;color:#f0e6d0;line-height:1.2;text-shadow:0 1px 3px #000}
.fbstats{font-size:11px;font-weight:700;color:#ffe9b0}
.card.apilada .face{box-shadow:0 0 0 1px rgba(0,0,0,.5)}
.card:hover .face{box-shadow:0 0 0 2px var(--gold),0 12px 28px rgba(0,0,0,.7)}
.card.facedown .face.front{display:none}
.card.setcard .face.front{display:flex}
.card.setcard .face.back{display:none}
.card.setcard .fallback{background:linear-gradient(155deg,#1a2538,#0a1020);border:1px dashed #4a6a95}
.lp{position:absolute;z-index:30;display:flex;align-items:center;gap:14px;padding:10px 18px;border-radius:3px;background:linear-gradient(180deg,rgba(14,22,40,.92),rgba(8,12,24,.8));border:1px solid var(--edge);box-shadow:0 8px 30px rgba(0,0,0,.6)}
.lp .who{font-size:11px;letter-spacing:.16em;color:#8aa4c8}
.lp .val{font-size:30px;font-weight:700;color:var(--gold);font-variant-numeric:tabular-nums}
#lpOpp{top:20px;left:20px}
#lpMe{bottom:20px;left:20px}
#phases{position:absolute;right:20px;top:50%;transform:translateY(-50%);z-index:30;display:flex;flex-direction:column;gap:5px}
#fasesCentro{display:none}
.ph{padding:8px 16px;border:1px solid var(--edge);color:#7d94b5;background:rgba(10,16,30,.7);min-width:82px;text-align:center;font-size:11px}
.ph.on{color:#05070d;background:linear-gradient(180deg,var(--gold),#a8842f);border-color:var(--gold);font-weight:800}
#historial{position:absolute;left:20px;top:50%;transform:translateY(-50%);z-index:35;display:flex;flex-direction:column;gap:6px;max-height:60vh;overflow:hidden}
.hcarta{width:56px;height:82px;border:1px solid var(--edge);border-radius:3px;overflow:hidden;background:#0a0e18}
.hcarta img{width:100%;height:100%;object-fit:cover}
#banner{position:absolute;left:50%;top:22%;transform:translateX(-50%);z-index:60;font-size:30px;font-weight:800;color:var(--gold);text-shadow:0 0 30px rgba(216,180,92,.8);display:none;pointer-events:none}
#banner.show{display:block}
#phasecard{position:absolute;right:20px;top:calc(50% + 160px);z-index:25;padding:8px 14px;border:1px solid var(--gold);background:rgba(8,14,28,.9);color:#ffe9b0;font-size:14px;font-weight:700;display:none;max-width:220px;text-align:center}
#phasecard.show{display:block}
#prompt{position:absolute;right:20px;bottom:34px;z-index:40;width:250px;padding:12px;background:rgba(8,14,28,.92);border:1px solid var(--edge);border-radius:4px}
.pfase{font-size:10px;letter-spacing:.12em;color:#8aa4c8}
.ptitle{font-size:14px;font-weight:700;color:#f0e6d0;margin:4px 0}
.pnote{font-size:10px;color:#7d94b5;line-height:1.5}
#loader{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);color:#8b93a7;font-size:14px}
.board.compact{--cw:84px;--ch:104px;--colw:132px;--gap:4px;--hw:50px;--hh:70px;padding-top:2px}
.board.compact .slot.hand-zone{height:70px}
.app.compact .sidebar{width:128px}
.app.compact .phase{font-size:8px;padding:2px 0}
.app.compact .ctrl-grid button,.app.compact .ctrl-grid select{font-size:9px;padding:3px 1px}
.app.compact .loglist{font-size:9px}
.board.compact #prompt,.board.compact #historial{display:none}
.board.compact #phases{right:8px;top:8px;transform:none;gap:3px}
.board.compact .ph{padding:4px 8px;font-size:9px;min-width:56px}
.board.compact .lp{padding:4px 8px}
.board.compact .lp .val{font-size:16px}
.board.compact .fbname{font-size:7px}
.board.compact .fc{padding:2px 5px;font-size:7px}
@media (orientation: landscape) and (max-height:520px){.card-modal{padding:8px}.cm-panel{width:min(560px,94vw);max-height:94vh;padding:10px}.cm-img,.cm-img-ph{width:100px;height:140px}}
/* ---------- 卡牌详情弹窗 ---------- */
.card-modal { position: fixed; inset: 0; background: rgba(3,6,12,.82); z-index: 100; display: none; align-items: center; justify-content: center; padding: 24px; }
.card-modal.open { display: flex; }
.cm-panel { position: relative; width: min(760px, 96vw); max-height: 92vh; overflow-y: auto; background: #121824; border: 1px solid #33415a; border-radius: 8px; box-shadow: 0 18px 60px rgba(0,0,0,.65); padding: 18px 20px 22px; }
.cm-close { position: absolute; top: 10px; right: 12px; background: #1c2534; color: #b9c3d4; border: 1px solid #2a3444; border-radius: 4px; font-size: 18px; line-height: 1; width: 28px; height: 28px; cursor: pointer; }
.cm-close:hover { background: #2a3547; color: #fff; }
.cm-head { display: flex; gap: 18px; }
.cm-img { width: 200px; height: 280px; flex-shrink: 0; object-fit: contain; background: #0c121d; border: 1px solid #2a3444; border-radius: 6px; }
.cm-img-ph { width: 200px; height: 280px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; background: #0c121d; border: 1px solid #2a3444; border-radius: 6px; color: #5a6578; font-size: 12px; text-align: center; padding: 8px; }
.cm-info { min-width: 0; flex: 1; }
.cm-name { font-size: 20px; font-weight: 700; color: #f0f4fb; margin-bottom: 2px; }
.cm-alt { font-size: 11px; color: #8a97ad; line-height: 1.5; margin-bottom: 10px; word-break: break-word; }
.cm-tags { display: flex; flex-wrap: wrap; gap: 5px; margin-bottom: 12px; }
.cm-tag { background: #1c2740; border: 1px solid #2f4066; border-radius: 3px; padding: 2px 7px; color: #bcd0ef; font-size: 11px; }
.cm-tag.stat { background: #1b3326; border-color: #2f5a40; color: #a8e6c0; }
.cm-grid { display: grid; grid-template-columns: 68px 1fr; gap: 4px 8px; font-size: 12px; line-height: 1.45; }
.cm-grid .k { color: #7f8a9e; }
.cm-grid .v { color: #d5deec; word-break: break-word; }
.cm-sec { margin-top: 16px; border-top: 1px solid #263044; padding-top: 10px; }
.cm-sec h4 { font-size: 12px; color: #9fb0cc; margin-bottom: 5px; font-weight: 600; }
.cm-sec .txt { font-size: 12px; color: #c2ccdc; line-height: 1.6; white-space: pre-wrap; word-break: break-word; }
.cm-loading { color: #8b93a7; padding: 24px; text-align: center; }
/* 区域卡牌列表弹窗 */
.zone-modal { position: fixed; inset: 0; background: rgba(3,6,12,.82); z-index: 100; display: none; align-items: center; justify-content: center; padding: 24px; }
.zone-modal.open { display: flex; }
.zm-panel { position: relative; width: min(720px, 94vw); max-height: 88vh; overflow-y: auto; background: #121824; border: 1px solid #33415a; border-radius: 8px; box-shadow: 0 18px 60px rgba(0,0,0,.65); padding: 16px 18px 20px; }
.zm-title { font-size: 16px; font-weight: 700; color: #f0f4fb; padding-right: 34px; margin-bottom: 3px; }
.zm-sub { font-size: 11px; color: #8a97ad; margin-bottom: 12px; }
.zm-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: 8px; }
.zm-item { display: flex; flex-direction: column; align-items: center; gap: 3px; background: #171f2e; border: 1px solid #2a3444; border-radius: 5px; padding: 6px 4px; cursor: pointer; }
.zm-item:hover { border-color: #d14b88; }
.zm-item img { width: 64px; height: 64px; object-fit: cover; border-radius: 3px; background: #0c121d; }
.zm-item .ph { width: 64px; height: 64px; display: flex; align-items: center; justify-content: center; color: #5a6578; font-size: 10px; background: #0c121d; border-radius: 3px; text-align: center; }
.zm-item .nm { font-size: 10px; color: #d5deec; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
.zm-item .cnt { font-size: 9px; color: #8a97ad; }
.zm-empty { color: #7f8a9e; font-size: 12px; padding: 18px; text-align: center; }
.zone-badge.clickable { cursor: pointer; }
.zone-badge.clickable:hover, .pile.clickable:hover { border-color: #d14b88; }
.pile.clickable { cursor: pointer; }
.card, .logitem .thumb { cursor: pointer; }
.card:hover { border-color: #d14b88; }
.logitem .thumb:hover { border-color: #d14b88; }

/* ---------- 移动端：竖屏提示旋转，横屏紧凑布局 ---------- */
.rotate-hint { display: none; position: fixed; inset: 0; z-index: 300; background: #090c12; color: #d8dee9; flex-direction: column; align-items: center; justify-content: center; gap: 14px; text-align: center; padding: 24px; }
.rotate-hint .rot-icon { font-size: 40px; line-height: 1; color: #d14b88; }
.rotate-hint .rot-title { font-size: 16px; font-weight: 700; }
.rotate-hint .rot-sub { font-size: 11px; color: #7f8a9e; line-height: 1.6; }
@media (orientation: portrait) and (max-width: 820px) {
  .rotate-hint { display: flex; }
}
/* 横屏且高度有限时，把整块场地按比例缩小以适配屏幕 */
.board.compact { --cw: 54px; --ch: 64px; --iw: 50px; padding: 4px 8px; }
.app.compact .sidebar { width: 128px; }
.app.compact .player-infos { padding: 3px 4px 1px; gap: 2px; }
.app.compact .pinfo { padding: 3px 4px; }
.app.compact .pinfo .nm { font-size: 10px; }
.app.compact .pinfo .lp { font-size: 13px; }
.app.compact .pinfo .hc { font-size: 9px; }
.app.compact .duel-meta { padding: 2px 5px 3px; font-size: 9px; line-height: 1.3; }
.app.compact .phasebar { padding: 0 3px 3px; gap: 1px; }
.app.compact .phase { font-size: 8px; padding: 2px 0; }
.app.compact .ctrl-grid { gap: 2px; padding: 0 3px 3px; }
.app.compact .ctrl-grid button, .app.compact .ctrl-grid select { font-size: 9px; padding: 3px 1px; }
.app.compact .jump-row input { width: 34px; font-size: 10px; padding: 3px; }
.app.compact .jump-row .total { font-size: 10px; padding: 3px 4px; }
.app.compact .jump-row button { padding: 3px 5px; font-size: 10px; }
.app.compact .log-header { padding: 3px 6px; font-size: 10px; }
.app.compact .loglist { font-size: 9px; }
.app.compact .logitem { padding: 2px 5px; gap: 3px; }
.app.compact .logitem .thumb, .app.compact .logitem .thumb-ph { width: 18px; height: 26px; }
.board.compact .half { max-width: none; }
.board.compact .zone-row { grid-template-columns: 22px repeat(5, var(--cw)) 22px; gap: 3px; margin: 2px 0; }
.board.compact .zone-row.spell { margin-bottom: 3px; }
.board.compact .zone-badge { height: var(--ch); font-size: 9px; }
.board.compact .slot { width: var(--cw); height: var(--ch); }
.board.compact .slot .num { font-size: 8px; top: 1px; left: 2px; }
.board.compact .mono .slot .num { left: auto; right: 2px; }
.board.compact .edge-row, .board.compact .edge-row.empty-edge { grid-template-columns: var(--cw) 1fr var(--cw); gap: 4px; margin: 2px 0; }
.board.compact .pile { width: var(--cw); height: var(--ch); }
.board.compact .pile-badge { min-width: 16px; height: 16px; font-size: 9px; top: -4px; left: -4px; }
.board.compact .hand-row { min-height: var(--ch); gap: 2px; }
.board.compact .card, .board.compact .hand-row .card { width: var(--cw); height: var(--ch); }
.board.compact .card .card-img, .board.compact .card .card-name-fallback, .board.compact .card.facedown .card-back { width: var(--iw); height: var(--iw); }
.board.compact .card.facedown .face-name { font-size: 10px; padding: 2px; }
.board.compact .card .card-name-fallback { top: 1px; font-size: 7px; }
.board.compact .card .card-name-label { height: 12px; min-height: 12px; font-size: 8px; padding: 0 1px; }
.board.compact .card .stat { bottom: 12px; font-size: 8px; }
.board.compact .card-back { border-radius: 3px; box-shadow: inset 0 0 0 2px #41150e, inset 0 0 0 3px #8a4a34; }
.board.compact .field-row { gap: 5px; margin: 2px 0; }
.board.compact .field-slot { width: 42px; height: 56px; }
.board.compact .zone-label { font-size: 8px; }
.board.compact .pile .zone-label { font-size: 8px; }
.board.compact .field-slot .field-name { font-size: 8px; }
.board.compact .field-divider { margin: 3px 0; }
.board.compact .win-banner { font-size: 13px; padding: 10px 16px; }
/* 弹窗在横屏小屏下更紧凑 */
</style>
<style id="rb-stage">
* { margin: 0; padding: 0; box-sizing: border-box; }
html, body { height: 100%; }
body { background: #090c12; color: #d8dee9; font-family: "Microsoft YaHei", "PingFang SC", Arial, sans-serif; overflow: hidden; font-size: 12px; }
.app { display: flex; height: 100vh; }

/* ---------- 左侧控制栏 ---------- */
.sidebar { width: 188px; flex-shrink: 0; background: #10141c; border-right: 1px solid #222a38; display: flex; flex-direction: column; min-height: 0; overflow: hidden; }
.player-infos { display: flex; gap: 4px; padding: 6px 6px 2px; }
.pinfo { flex: 1; min-width: 0; background: #171d28; border: 1px solid #2a3444; border-radius: 3px; padding: 5px 6px; }
.pinfo .nm { font-weight: 600; color: #eef2f8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-size: 12px; }
.pinfo .hc { color: #7f8a9e; font-size: 10px; }
.pinfo.turn { border-color: #b23a72; box-shadow: inset 0 0 0 1px rgba(178,58,114,.4); }
.duel-meta { padding: 4px 8px 6px; color: #7f8a9e; font-size: 10px; line-height: 1.45; word-break: break-all; }
.duel-meta .hl { color: #c8d1e0; }
.phasebar { display: flex; gap: 2px; padding: 0 6px 6px; }
.phase { flex: 1; text-align: center; padding: 3px 0; font-size: 10px; color: #6f7a8e; background: #171d28; border: 1px solid #2a3444; border-radius: 2px; user-select: none; }
.phase.active { background: #b23a72; color: #fff; border-color: #d14b88; font-weight: 700; }

/* ---------- 平面牌桌（重写） ---------- */
#stage { position: relative; flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 8px 10px; overflow: hidden; background: radial-gradient(1200px 700px at 50% 45%, #16203a 0%, #0b1020 62%, #05070d 100%); }
#stage .loading { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); color: #8b93a7; font-size: 14px; }
.rb-table { --cw: min(9.4vw, 10.5vh, 96px); --hw: calc(var(--cw) * 0.62); --card-back: url("data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDACweISchHCwnJCcyLyw1Qm9IQj09QohhZlBvoY2ppp6Nm5ixx//Ysbzxv5ib3v/g8f//////rNX/////////////2wBDAS8yMkI6QoJISIL/t5u3////////////////////////////////////////////////////////////////////wAARCABmAEYDASIAAhEBAxEB/8QAGAAAAwEBAAAAAAAAAAAAAAAAAAECAwT/xAAxEAABAwIFAwIEBQUAAAAAAAABAAIRAzEEEiFBYSJRgRNxFDIz0QUjNJHBQkNiobH/xAAXAQADAQAAAAAAAAAAAAAAAAAAAQID/8QAGxEBAQEBAAMBAAAAAAAAAAAAAAERMQISIUH/2gAMAwEAAhEDEQA/AMa9Yh7odbaP5WIr1Dd3gBTifrOCG6DqYCRadAPdRJMa79M1qo307wma9QCC+D7JtPptD8xcdgLKHVXO1dl/lBn69UR1aJvxFUGQYabSFkXGCA7Q3SsIMp5E63OJflEGDvymMRUyEl8nsAsAZIn2TLiQ8E6kzwlh67MHXe8OzGYQs8DZ6FF6GeJ+u86C26yvoLK8V+ocpHSJ3Wk4V6ogk9RJPYKbmJH7SjNtMd1B1tbuUFrTKQddeLKdoNudlMkbq2kPEb7fZMaGtzPLSQDsp+yR4V0xmICA6cFADkJYS7/dCy8uriazQatRxsCFzudOq2xLpquGyxdAdB2C0ifINE6mwupc6eFTjADfJ91CaKEwdZGiSEyWBmJ/dOmeoEbEIpmHzwhoggcpLjrwY1f7oTwepchZXq2NRmZ9R3ICygOdmnUm3C2/uvB91gz6gHhXCqIlw5SVWIUq2dCEJjTVBGPmMKgOrykwQ1x4gJtMOnskuOzBuAL0LLCAnMhZXq80y6ar2nwud3S72K2I/PcdgsXCHEFXC8iiZG41UkaSPKrkbJG6pCU2gEwSByVWSRIIPlGXuQEDFNfEho4lKdDFzol/xV8gk/MbDsEjdOBbOcdkJ/h4jPKFneqY14Fc3uPCl4y1yLoxX13LNpOcHeVpOC38NpaJmUOYW6jVp3QYBEEWQCWWMTcJkQ1T0B+yV7RKpsN1cweSghTaXvAEebBbVWQC6MzjvsFHrnOA0NYybLMZ6hv5cYU/VbI7MO3IIiDAJQpwIJzTt3QovT1dfB5qpcHxKyGE6vmQhPaJD+B/z/0mMKQdH694QhL2p4XwYN3K6mBJg57CEIRtGM/g4/rVNwWaIfEcIQj2oyOvDYf0gZdmJ3KEITZ1/9k="); display: flex; flex-direction: column; gap: 4px; width: 100%; max-width: calc(9 * var(--cw) + 32px); margin: 0 auto; }
.rb-side { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: calc(var(--cw) * 0.5); }
.rb-pinfo { display: flex; align-items: baseline; gap: 8px; padding: 2px 8px; border: 1px solid rgba(120,160,220,.22); border-radius: 3px; background: linear-gradient(180deg, rgba(14,22,40,.92), rgba(8,12,24,.8)); min-width: 0; }
.rb-pname { font-size: calc(var(--cw) * 0.15 + 2px); color: #a8bcd8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 22ch; }
.rb-plp { font-size: calc(var(--cw) * 0.26); font-weight: 800; color: #e8c34a; font-variant-numeric: tabular-nums; }
.rb-hand { display: grid; grid-template-columns: repeat(6, var(--hw)); gap: 3px; justify-content: end; align-content: start; }
.rb-hand .rb-card { width: var(--hw); }
.rb-grid { display: grid; grid-template-columns: repeat(9, var(--cw)); gap: 4px; justify-content: center; }
.rb-slot { position: relative; width: var(--cw); aspect-ratio: 59 / 83; border: 1px solid rgba(120,160,220,.25); border-radius: 3px; background: linear-gradient(160deg, rgba(52,84,132,.14), rgba(10,18,34,.5)); transition: border-color .15s; }
.rb-slot.rb-blank { border: none; background: none; }
.rb-slot[data-zone]:hover { border-color: rgba(216,180,92,.6); cursor: zoom-in; }
.rb-slot::after { content: attr(data-label); position: absolute; inset: 0; display: grid; place-items: center; font-size: calc(var(--cw) * 0.11); letter-spacing: .1em; color: rgba(160,190,230,.28); pointer-events: none; }
.rb-slot.rb-has::after { display: none; }
.rb-count { position: absolute; top: 2px; right: 3px; z-index: 3; font-size: calc(var(--cw) * 0.14); font-weight: 700; color: #ffe2a0; text-shadow: 0 1px 3px #000; pointer-events: none; }
.rb-card { position: relative; width: 100%; aspect-ratio: 59 / 83; border-radius: 3px; overflow: hidden; background: var(--type-bg, #1a2438); border: 1px solid rgba(0,0,0,.55); box-shadow: 0 2px 6px rgba(0,0,0,.55); cursor: pointer; }
/* 防守表示：卡牌整体左转 90°，旋转后刚好铺满竖向牌位 */
.rb-card.rb-rot { position: absolute; top: 50%; left: 50%; width: calc(var(--cw) * 83 / 59 - 2px); height: calc(var(--cw) - 2px); transform: translate(-50%, -50%) rotate(-90deg); transform-origin: center center; }
.rb-card:hover { box-shadow: 0 0 0 2px #d8b45c, 0 4px 12px rgba(0,0,0,.6); }
.rb-card.ct-normal { --type-bg: #c9a227; --type-name: #ffd94a; }
.rb-card.ct-effect { --type-bg: #c9752c; --type-name: #ffb066; }
.rb-card.ct-spell { --type-bg: #2f8a5f; --type-name: #7ee0ab; }
.rb-card.ct-trap { --type-bg: #a83e46; --type-name: #ff8f96; }
.rb-card.ct-extra { --type-bg: #7b52b8; --type-name: #c9a6ff; }
.rb-card.ct-ritual { --type-bg: #3a6fb5; --type-name: #8fc0ff; }
.rb-front { position: absolute; inset: 0; }
.rb-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; display: block; }
.rb-cardname { position: absolute; left: 0; right: 0; bottom: 0; z-index: 2; padding: 2px 3px; font-size: calc(var(--cw) * 0.115); line-height: 1.2; text-align: center; color: #fff; background: rgba(0,0,0,.62); display: none; word-break: break-all; pointer-events: none; }
.rb-card.rb-imgfail .rb-cardname { display: block; }
.rb-back { position: absolute; inset: 0; background-image: var(--card-back); background-size: 100% 100%; background-position: center; display: flex; align-items: center; justify-content: center; padding: 4px; }
.rb-back .rb-cardname { position: static; display: block; background: transparent; color: var(--type-name, #ffd94a); font-weight: 700; font-size: calc(var(--cw) * 0.13); text-shadow: 0 1px 3px #000; text-align: center; }
/* 主卡组 / 额外卡组的牌堆：整格铺卡背，不显示文字 */
.rb-pileback { position: absolute; inset: 0; border-radius: 3px; background-image: var(--card-back); background-size: 100% 100%; background-repeat: no-repeat; box-shadow: 0 2px 6px rgba(0,0,0,.55); }
.rb-phases { display: grid; grid-template-columns: repeat(6, 1fr); gap: 4px; margin: 2px 0; }
.rb-phases .ph { padding: 3px 0; text-align: center; font-size: calc(var(--cw) * 0.12); color: #7f8a9e; background: #141a26; border: 1px solid #263041; border-radius: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rb-phases .ph.on { background: linear-gradient(180deg, #c04a83, #a23268); color: #fff; border-color: #d14b88; font-weight: 700; }
.rb-prompt { position: absolute; left: 10px; bottom: 6px; z-index: 20; display: flex; gap: 8px; align-items: baseline; padding: 3px 10px; border: 1px solid rgba(120,160,220,.2); border-radius: 3px; background: rgba(8,14,28,.85); max-width: 60%; pointer-events: none; }
.rb-prompt .pfase { font-size: 10px; color: #8aa4c8; white-space: nowrap; }
.rb-prompt .ptitle { font-size: 11px; color: #e6eefb; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
@media (max-width: 900px) { .rb-pinfo .rb-pname { max-width: 14ch; } }
</style>
</head>
<body>
<div class="app">
  <aside class="sidebar">
    <div class="player-infos" id="player-infos"></div>
    <div class="duel-meta" id="duel-meta"></div>
    <div class="phasebar" id="phase-bar">
      <div class="phase" data-phase-label="D">D</div>
      <div class="phase" data-phase-label="P">P</div>
      <div class="phase" data-phase-label="SP">SP</div>
      <div class="phase" data-phase-label="MP1">MP1</div>
      <div class="phase" data-phase-label="BP">BP</div>
      <div class="phase" data-phase-label="MP2">MP2</div>
      <div class="phase" data-phase-label="EP">EP</div>
    </div>
    <div class="ctrl-grid" id="controls" style="display:none">
      <button id="btn-play">▶ 继续播放</button>
      <button id="btn-step">单步 ▶</button>
      <select id="speed">
        <option value="1200">0.5×</option>
        <option value="600" selected>1×</option>
        <option value="300">2×</option>
        <option value="120">5×</option>
        <option value="40">16×</option>
      </select>
      <button id="btn-restart">○ 重新开始</button>
      <button id="btn-toggle-view">⇄ 切换视角</button>
      <button id="btn-toggle-sound">♪ 音效:关</button>
      <button id="btn-toggle-facedown">◐ 里侧卡半透明</button>
      <button id="btn-toggle-hands">☑ 显示双方手牌</button>
      <button id="btn-zoom">⊕ 放大场地</button>
      <button id="btn-exit">⏻ 退出播放</button>
      <button id="btn-more" class="wide">⋯ 更多</button>
      <div class="jump-row">
        <input id="jump-input" type="number" min="1" value="1">
        <span class="total" id="jump-total">/ 1</span>
        <button id="btn-jump">跳到回合</button>
      </div>
    </div>
    <div class="log-header">操作记录</div>
    <div class="loglist" id="loglist"></div>
  </aside>
  <main class="board" id="stage">
    <div class="loading" id="loading">正在加载并解析录像…</div>
    <div class="rb-table" id="rb-table">
      <div class="rb-side">
        <div class="rb-pinfo"><span class="rb-pname" id="nomOpp">—</span><span class="rb-plp" id="lpOppVal">8000</span></div>
        <div class="rb-hand" id="hand-opp"></div>
      </div>
      <div class="rb-grid" id="field-top"><div class="rb-slot rb-blank"></div><div class="rb-slot" data-zone="deck" data-slot="0" data-label="卡组"></div><div class="rb-slot" data-zone="st" data-slot="0" data-label="魔陷"></div><div class="rb-slot" data-zone="st" data-slot="1" data-label="魔陷"></div><div class="rb-slot" data-zone="st" data-slot="2" data-label="魔陷"></div><div class="rb-slot" data-zone="st" data-slot="3" data-label="魔陷"></div><div class="rb-slot" data-zone="st" data-slot="4" data-label="魔陷"></div><div class="rb-slot" data-zone="extra" data-slot="0" data-label="额外"></div><div class="rb-slot rb-blank"></div><div class="rb-slot" data-zone="banish" data-slot="0" data-label="除外区"></div><div class="rb-slot" data-zone="gy" data-slot="0" data-label="墓地"></div><div class="rb-slot" data-zone="m" data-slot="0" data-label="怪兽"></div><div class="rb-slot" data-zone="m" data-slot="1" data-label="怪兽"></div><div class="rb-slot" data-zone="m" data-slot="2" data-label="怪兽"></div><div class="rb-slot" data-zone="m" data-slot="3" data-label="怪兽"></div><div class="rb-slot" data-zone="m" data-slot="4" data-label="怪兽"></div><div class="rb-slot" data-zone="field" data-slot="0" data-label="场地"></div><div class="rb-slot rb-blank"></div></div>
      <div class="rb-phases" id="rb-phases">
        <div class="ph" data-p="DP">抽卡阶段</div>
        <div class="ph" data-p="SP">准备阶段</div>
        <div class="ph" data-p="M1">主要阶段 1</div>
        <div class="ph" data-p="BP">战斗阶段</div>
        <div class="ph" data-p="M2">主要阶段 2</div>
        <div class="ph" data-p="EP">结束阶段</div>
      </div>
      <div class="rb-grid" id="field-bottom"><div class="rb-slot rb-blank"></div><div class="rb-slot" data-zone="field" data-slot="0" data-label="场地"></div><div class="rb-slot" data-zone="m" data-slot="0" data-label="怪兽"></div><div class="rb-slot" data-zone="m" data-slot="1" data-label="怪兽"></div><div class="rb-slot" data-zone="m" data-slot="2" data-label="怪兽"></div><div class="rb-slot" data-zone="m" data-slot="3" data-label="怪兽"></div><div class="rb-slot" data-zone="m" data-slot="4" data-label="怪兽"></div><div class="rb-slot" data-zone="gy" data-slot="0" data-label="墓地"></div><div class="rb-slot" data-zone="banish" data-slot="0" data-label="除外区"></div><div class="rb-slot rb-blank"></div><div class="rb-slot" data-zone="extra" data-slot="0" data-label="额外"></div><div class="rb-slot" data-zone="st" data-slot="0" data-label="魔陷"></div><div class="rb-slot" data-zone="st" data-slot="1" data-label="魔陷"></div><div class="rb-slot" data-zone="st" data-slot="2" data-label="魔陷"></div><div class="rb-slot" data-zone="st" data-slot="3" data-label="魔陷"></div><div class="rb-slot" data-zone="st" data-slot="4" data-label="魔陷"></div><div class="rb-slot" data-zone="deck" data-slot="0" data-label="卡组"></div><div class="rb-slot rb-blank"></div></div>
      <div class="rb-side">
        <div class="rb-pinfo"><span class="rb-pname" id="nomMe">—</span><span class="rb-plp" id="lpMeVal">8000</span></div>
        <div class="rb-hand" id="hand-mine"></div>
      </div>
    </div>
    <div class="rb-prompt" id="rb-prompt"><span class="pfase">阶段</span><span class="ptitle">录像回放</span></div>
    <div class="win-banner" id="winbanner"></div>
  </main>
</div>
<div class="card-modal" id="card-modal">
  <div class="cm-panel" id="cm-panel">
    <button class="cm-close" id="cm-close" title="关闭">×</button>
    <div id="cm-content"><div class="cm-loading">正在加载卡牌信息…</div></div>
  </div>
</div>
<div class="rotate-hint" id="rotate-hint">
  <div class="rot-icon">▯↻</div>
  <div class="rot-title">请横屏观看录像</div>
  <div class="rot-sub">旋转设备至横屏以获得完整回放体验</div>
</div>
<div class="zone-modal" id="zone-modal">
  <div class="zm-panel" id="zm-panel">
    <button class="cm-close" id="zm-close" title="关闭">×</button>
    <div id="zm-content"></div>
  </div>
</div>
<script>
var FORMAT = "__FORMAT__";
var REPLAY_ID = "__REPLAY_ID__";
var CARD_IMG_VERSION = "__CARD_IMG_VERSION__";
var ENGINE_VERSIONS = __ENGINE_VERSIONS__;
var urlParams = new URLSearchParams(location.search);
var ENGINE = urlParams.get("engine") || "";
var API_URL = "/api/replays/" + encodeURIComponent(FORMAT) + "/" + encodeURIComponent(REPLAY_ID) + "/playback";
if (ENGINE) { API_URL += "?engine=" + encodeURIComponent(ENGINE); }
/* 布局由 replay-board.css 的媒体查询控制；JS 只负责在尺寸变化后重算手牌坐标。 */
window.addEventListener("resize", function () { if (data) render(); });
window.addEventListener("orientationchange", function () { if (data) render(); });
document.getElementById("btn-exit").onclick = function () { location.href = "/leaderboards/" + encodeURIComponent(FORMAT) + "?tab=replays"; };

(function initEnginePicker() {
  if (!ENGINE_VERSIONS.length) return;
  var picker = document.createElement("div");
  picker.className = "engine-picker";
  picker.style.cssText = "padding:0 6px 6px;color:#7f8a9e;font-size:10px";
  picker.textContent = "引擎版本 ";
  var select = document.createElement("select");
  select.id = "engine-select";
  select.style.cssText = "background:#171d28;color:#b9c3d4;border:1px solid #2a3444;font-size:10px;max-width:150px";
  var auto = document.createElement("option");
  auto.value = ""; auto.textContent = "自动";
  select.appendChild(auto);
  ENGINE_VERSIONS.forEach(function (v) {
    var opt = document.createElement("option");
    opt.value = v.id; opt.textContent = v.label;
    select.appendChild(opt);
  });
  select.value = ENGINE;
  select.addEventListener("change", function () {
    location.href = location.pathname + (select.value ? "?engine=" + encodeURIComponent(select.value) : "");
  });
  picker.appendChild(select);
  document.querySelector(".sidebar").insertBefore(picker, document.getElementById("controls"));
})();

var LOC = { DECK: 1, HAND: 2, MZONE: 4, SZONE: 8, GRAVE: 16, REMOVED: 32, EXTRA: 64, OVERLAY: 128, FIELD: 256 };
var PHASES = { 1: "抽卡阶段", 2: "准备阶段", 4: "主要阶段 1", 8: "战斗阶段·开始", 16: "战斗阶段", 32: "伤害步骤", 64: "伤害计算", 128: "战斗阶段", 256: "主要阶段 2", 512: "结束阶段" };
var WIN_REASONS = { 0: "对方生命值归零", 1: "对方认输", 2: "规则胜利", 16: "效果胜利", 17: "对方无卡可抽" };

var data = null;
var cardNames = {};
var step = -1;
var playing = false;
var timer = null;
var state = null;
var logEntries = [];
var turnMarks = [];
var viewFlipped = false;
var soundOn = false;
var facedownTranslucent = false;
var showBothHands = true;
var zoomed = false;

function freshState() {
  var players = [];
  for (var i = 0; i < 2; i++) {
    players.push({ lp: 8000, mzone: [null, null, null, null, null], szone: [null, null, null, null, null, null], hand: [],
      deck: [], extra: [], grave: [], removed: [], field: null,
      deckCount: 0, extraCount: 0, graveCount: 0, removedCount: 0 });
  }
  return { players: players, turn: 0, turnPlayer: 0, phase: 0, winner: null, winType: null, recent: "" };
}
function cname(code) { if (!code) return "?"; return cardNames[String(code)] || ("#" + code); }
function padCode8(code) { var s = String(code || ""); return /^\\d{1,8}$/.test(s) ? s.padStart(8, "0") : s; }
function isFacedown(pos) { return pos === 2 || pos === 8 || pos === 10; }
// Defense position (face-up 4, face-down 8/10): the card lies sideways.
function isDefense(pos) { return pos === 4 || pos === 8 || pos === 10 || pos === 12; }
function posText(pos) { if (pos === 1) return "表侧攻击"; if (pos === 4) return "表侧守备"; if (pos === 2) return "里侧攻击"; if (pos === 8) return "里侧守备"; return ""; }

function zoneArray(player, location) {
  var p = state.players[player];
  if (!p) return null;
  if (location === LOC.DECK) return p.deck;
  if (location === LOC.EXTRA) return p.extra;
  if (location === LOC.GRAVE) return p.grave;
  if (location === LOC.REMOVED) return p.removed;
  return null;
}
function removeFrom(player, location, sequence) {
  var p = state.players[player];
  if (!p) return null;
  if (location === LOC.MZONE) { var c = p.mzone[sequence]; p.mzone[sequence] = null; return c; }
  if (location === LOC.SZONE) { var c2 = p.szone[sequence]; p.szone[sequence] = null; return c2; }
  if (location === LOC.HAND) { if (sequence >= 0 && sequence < p.hand.length) { return p.hand.splice(sequence, 1)[0]; } return null; }
  if (location === LOC.FIELD) { var f = p.field; p.field = null; return f; }
  // Pile counts stay authoritative (initial counts come from the replay);
  // the code arrays track only cards whose identity was revealed.
  var removed = null;
  var arr = zoneArray(player, location);
  if (arr && arr.length) { removed = arr.pop(); }
  if (location === LOC.DECK && p.deckCount > 0) { p.deckCount--; }
  else if (location === LOC.EXTRA && p.extraCount > 0) { p.extraCount--; }
  else if (location === LOC.GRAVE && p.graveCount > 0) { p.graveCount--; }
  else if (location === LOC.REMOVED && p.removedCount > 0) { p.removedCount--; }
  return removed;
}
function placeTo(player, location, sequence, code, position) {
  var p = state.players[player];
  if (!p) return;
  var card = { code: code, position: position };
  if (location === LOC.MZONE) { p.mzone[sequence] = card; }
  else if (location === LOC.SZONE) { p.szone[sequence] = card; }
  else if (location === LOC.HAND) { if (sequence >= 0 && sequence <= p.hand.length) { p.hand.splice(sequence, 0, card); } else { p.hand.push(card); } }
  else if (location === LOC.FIELD) { p.field = card; }
  else {
    var arr = zoneArray(player, location);
    if (arr && code) { arr.push(code); }
    if (location === LOC.DECK) { p.deckCount++; }
    else if (location === LOC.EXTRA) { p.extraCount++; }
    else if (location === LOC.GRAVE) { p.graveCount++; }
    else if (location === LOC.REMOVED) { p.removedCount++; }
  }
}
function removeFromHandByCode(player, code) {
  var hand = state.players[player].hand;
  for (var i = hand.length - 1; i >= 0; i--) { if (hand[i].code === code) { return hand.splice(i, 1)[0]; } }
  return null;
}
function addLog(text, code) { logEntries.push({ text: text, code: code || 0 }); state.recent = text; }

function applyMessage(m) {
  var p, card, i;
  switch (m.msgType) {
    case "YGOProMsgStart":
      state.players[0].lp = m.startLp0; state.players[1].lp = m.startLp1;
      state.players[0].deckCount = m.player0.deckCount; state.players[0].extraCount = m.player0.extraCount;
      state.players[1].deckCount = m.player1.deckCount; state.players[1].extraCount = m.player1.extraCount;
      addLog("决斗开始，双方生命值 " + m.startLp0);
      break;
    case "YGOProMsgHandRes":
      var rps = ["?", "石头", "剪刀", "布"];
      addLog("猜拳结果：" + rps[m.result & 3] + " 对 " + rps[(m.result >> 2) & 3]);
      break;
    case "YGOProMsgNewTurn":
      state.turn++; state.turnPlayer = m.player;
      addLog("—— 回合 " + state.turn + " · " + data.playerNames[m.player] + " ——");
      break;
    case "YGOProMsgNewPhase":
      state.phase = m.phase;
      addLog("进入" + (PHASES[m.phase] || ("阶段 " + m.phase)));
      break;
    case "YGOProMsgDraw":
      p = state.players[m.player];
      p.deckCount = Math.max(0, p.deckCount - m.count);
      for (i = 0; i < m.count; i++) { p.hand.push({ code: (m.cards && m.cards[i]) || 0, position: 0 }); }
      addLog(data.playerNames[m.player] + " 抽了 " + m.count + " 张卡");
      break;
    case "YGOProMsgShuffleHand":
      if (m.cards && m.cards.length) { state.players[m.player].hand = m.cards.map(function (c) { return { code: c, position: 0 }; }); }
      addLog(data.playerNames[m.player] + " 洗了手牌");
      break;
    case "YGOProMsgShuffleDeck": addLog(data.playerNames[m.player] + " 洗了卡组"); break;
    case "YGOProMsgShuffleSetCard":
    case "YGOProMsgShuffleExtra": break;
    case "YGOProMsgSummoning":
      removeFromHandByCode(m.controller, m.code);
      placeTo(m.controller, m.location, m.sequence, m.code, m.position);
      addLog(data.playerNames[m.controller] + " 召唤「" + cname(m.code) + "」", m.code);
      break;
    case "YGOProMsgSummoned": addLog("「" + cname(m.code) + "」召唤成功", m.code); break;
    case "YGOProMsgSpSummoning":
      removeFromHandByCode(m.controller, m.code);
      placeTo(m.controller, m.location, m.sequence, m.code, m.position);
      addLog(data.playerNames[m.controller] + " 特殊召唤「" + cname(m.code) + "」", m.code);
      break;
    case "YGOProMsgSpSummoned": addLog("「" + cname(m.code) + "」特殊召唤成功", m.code); break;
    case "YGOProMsgFlipSummoning":
      removeFrom(m.controller, m.location, m.sequence);
      placeTo(m.controller, m.location, m.sequence, m.code, m.position);
      addLog(data.playerNames[m.controller] + " 反转召唤「" + cname(m.code) + "」", m.code);
      break;
    case "YGOProMsgFlipSummoned": break;
    case "YGOProMsgSet":
      removeFromHandByCode(m.controller, m.code);
      placeTo(m.controller, m.location, m.sequence, m.code, m.position);
      addLog(data.playerNames[m.controller] + " 盖放了「" + cname(m.code) + "」", m.code);
      break;
    case "YGOProMsgPosChange":
      card = state.players[m.card.controller] && (m.card.location === LOC.MZONE ? state.players[m.card.controller].mzone[m.card.sequence] : state.players[m.card.controller].szone[m.card.sequence]);
      if (card) { card.position = m.currentPosition; }
      addLog("「" + cname(m.code) + "」变为" + posText(m.currentPosition), m.code);
      break;
    case "YGOProMsgMove":
      removeFrom(m.previous.controller, m.previous.location, m.previous.sequence);
      placeTo(m.current.controller, m.current.location, m.current.sequence, m.code, m.current.position);
      break;
    case "YGOProMsgSwap": {
      var a = m.card1, b = m.card2;
      var getSlot = function (loc) { return loc.location === LOC.MZONE ? state.players[loc.controller].mzone : state.players[loc.controller].szone; };
      var za = getSlot(a), zb = getSlot(b);
      var tmp = za[a.sequence]; za[a.sequence] = zb[b.sequence]; zb[b.sequence] = tmp;
      break;
    }
    case "YGOProMsgAttack":
      addLog((m.defender && (m.defender.location || m.defender.controller)) ? "「" + cname(cardCodeAt(m.attacker)) + "」攻击「" + cname(cardCodeAt(m.defender)) + "」" : "「" + cname(cardCodeAt(m.attacker)) + "」直接攻击！");
      break;
    case "YGOProMsgBattle":
      addLog("战斗结算：攻方 ATK " + m.attacker.atk + " / 守方 " + (m.defender.atk !== undefined ? "ATK " + m.defender.atk + " DEF " + m.defender.def : "直接攻击"));
      break;
    case "YGOProMsgDamage":
      state.players[m.player].lp -= m.value;
      addLog(data.playerNames[m.player] + " 受到 " + m.value + " 点伤害（LP " + state.players[m.player].lp + "）");
      break;
    case "YGOProMsgRecover":
      state.players[m.player].lp += m.value;
      addLog(data.playerNames[m.player] + " 回复 " + m.value + " 点生命值（LP " + state.players[m.player].lp + "）");
      break;
    case "YGOProMsgPayLpCost":
      state.players[m.player].lp -= m.cost;
      addLog(data.playerNames[m.player] + " 支付 " + m.cost + " 点生命值");
      break;
    case "YGOProMsgLpUpdate": state.players[m.player].lp = m.lp; break;
    case "YGOProMsgChaining": addLog("连锁 " + m.chainCount + "：「" + cname(m.code) + "」发动", m.code); break;
    case "YGOProMsgChainSolving": addLog("连锁 " + m.chainCount + " 处理中"); break;
    case "YGOProMsgChainSolved": addLog("连锁处理完毕"); break;
    case "YGOProMsgEquip": addLog("「" + cname(cardCodeAt(m.equip)) + "」装备给「" + cname(cardCodeAt(m.target)) + "」"); break;
    case "YGOProMsgTossCoin": addLog(data.playerNames[m.player] + " 掷硬币：" + m.results.map(function (r) { return r ? "正面" : "反面"; }).join("、")); break;
    case "YGOProMsgTossDice": addLog(data.playerNames[m.player] + " 掷骰子：" + m.results.join("、")); break;
    case "YGOProMsgConfirmCards":
      if (m.cards && m.cards.length) { addLog("确认了 " + m.cards.map(function (c) { return "「" + cname(c.code) + "」"; }).join("、")); }
      break;
    case "YGOProMsgDeckTop": addLog("确认卡组顶端：「" + cname(m.code) + "」", m.code); break;
    case "YGOProMsgMissedEffect": addLog("「" + cname(m.code) + "」错过了发动时机", m.code); break;
    case "YGOProMsgBecomeTarget": addLog("「" + cname(cardCodeAt(m.targets && m.targets[0])) + "」成为效果对象"); break;
    case "YGOProMsgUpdateData": applyUpdateData(m); break;
    case "YGOProMsgUpdateCard": applyUpdateCard(m); break;
    case "YGOProMsgReloadField": applyReloadField(m); break;
    case "YGOProMsgWin":
      state.winner = m.player; state.winType = m.type;
      addLog("★ " + data.playerNames[m.player] + " 获胜（" + (WIN_REASONS[m.type] || "原因码 " + m.type) + "）");
      break;
    case "YGOProMsgWaiting":
    case "YGOProMsgHint":
    case "YGOProMsgPlayerHint":
    case "YGOProMsgCardHint":
    case "YGOProMsgDamageStepStart":
    case "YGOProMsgDamageStepEnd":
    default: break;
  }
}
function cardCodeAt(loc) {
  if (!loc) return 0;
  var p = state.players[loc.controller];
  if (!p) return 0;
  var card = null;
  if (loc.location === LOC.MZONE) card = p.mzone[loc.sequence];
  else if (loc.location === LOC.SZONE) card = p.szone[loc.sequence];
  else if (loc.location === LOC.HAND) card = p.hand[loc.sequence];
  return card ? card.code : 0;
}
function applyUpdateData(m) {
  var p = state.players[m.player];
  if (!p || !m.cards) return;
  if (m.location !== LOC.MZONE && m.location !== LOC.SZONE) return;
  var zone = m.location === LOC.MZONE ? p.mzone : p.szone;
  m.cards.forEach(function (q, idx) {
    if (idx >= zone.length) return;
    if (q.empty) { zone[idx] = null; return; }
    var existing = zone[idx];
    var code = q.code !== undefined ? q.code : (existing ? existing.code : 0);
    var position = q.position !== undefined ? q.position : (existing ? existing.position : 0);
    zone[idx] = { code: code, position: position, attack: q.attack, defense: q.defense };
  });
}
function applyUpdateCard(m) {
  var p = state.players[m.controller];
  if (!p || !m.card) return;
  var zone = m.location === LOC.MZONE ? p.mzone : (m.location === LOC.SZONE ? p.szone : null);
  if (!zone || m.sequence >= zone.length) return;
  var existing = zone[m.sequence];
  var q = m.card;
  zone[m.sequence] = {
    code: q.code !== undefined ? q.code : (existing ? existing.code : 0),
    position: q.position !== undefined ? q.position : (existing ? existing.position : 0),
    attack: q.attack !== undefined ? q.attack : (existing ? existing.attack : undefined),
    defense: q.defense !== undefined ? q.defense : (existing ? existing.defense : undefined),
  };
}
function applyReloadField(m) {
  if (!m.players || m.players.length < 2) return;
  for (var i = 0; i < 2; i++) {
    var info = m.players[i];
    var p = state.players[i];
    p.lp = info.lp;
    p.deckCount = info.deckCount; p.extraCount = info.extraCount;
    p.graveCount = info.graveCount; p.removedCount = info.removedCount;
    p.mzone = (info.mzone || []).slice(0, 5).map(function (z) { return z && z.occupied ? { code: 0, position: z.position || 0 } : null; });
    while (p.mzone.length < 5) p.mzone.push(null);
    p.szone = (info.szone || []).slice(0, 6).map(function (z) { return z && z.occupied ? { code: 0, position: z.position || 0 } : null; });
    while (p.szone.length < 6) p.szone.push(null);
    p.hand = [];
    for (var h = 0; h < info.handCount; h++) p.hand.push({ code: 0, position: 0 });
  }
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, function (ch) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]; });
}
function imgFallback(img) {
  img.style.display = "none";
  var sibling = img.nextElementSibling;
  if (sibling) sibling.style.display = "flex";
}
function cimgFallback(img) { rbImgError(img); }
function rbImgError(img) {
  img.style.display = "none";
  var card = img.closest ? img.closest(".rb-card") : null;
  if (card) card.classList.add("rb-imgfail");
}
function thumbFallback(img) { img.style.display = "none"; }
/* Missing local artwork in the detail popup degrades to a text placeholder. */
function detailImgFallback(img) {
  var ph = document.createElement("div");
  ph.className = "cm-img-ph";
  ph.textContent = img.getAttribute("alt") || "（暂无卡图）";
  if (img.parentNode) img.parentNode.replaceChild(ph, img);
}
function cardUrl(code) {
  return "/api/cards/" + encodeURIComponent(FORMAT) + "/" + encodeURIComponent(code || 0) + "/image?v=" + encodeURIComponent(CARD_IMG_VERSION);
}

/* Pause automatic playback while a detail/list popup is open, and restore it
   only if the user was playing before the popup was opened. */
var resumeAfterPopup = false;
function pauseForPopup() {
  if (document.querySelector(".card-modal.open, .zone-modal.open")) return; // already open
  resumeAfterPopup = playing;
  if (playing) pause();
}
function resumeIfPaused() {
  if (document.querySelector(".card-modal.open, .zone-modal.open")) return; // another popup still open
  if (resumeAfterPopup) { resumeAfterPopup = false; play(); }
}
function anyPopupOpen() { return !!document.querySelector(".card-modal.open, .zone-modal.open"); }

/* One in-flight/cache entry per card code. The HTTP response is immutable and
   long-cached too, so this map mainly avoids re-parsing JSON during seek. */
var cardCache = {};
function loadCard(code) {
  var key = String(code || 0);
  if (!cardCache[key]) {
    cardCache[key] = fetch(cardUrl(key))
      .then(function (res) { return res.status === 404 ? null : res.json().then(function (b) { return b && b.success ? b.data : null; }); })
      .catch(function () { return null; });
  }
  return cardCache[key];
}
/* Map a card's type text to one of the six frame colours. */
function cardTypeClass(typeText) {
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
}
/* Hydrate every rendered card: all artwork comes from the local
   /cards/card_img_full/goat set, the API is only asked for card metadata
   (name, type, stats) that drives colours and labels. */
function hydrateCardImages() {
  var nodes = document.querySelectorAll("[data-card-code]:not([data-hydrated])");
  for (var i = 0; i < nodes.length; i++) {
    (function (node) {
      var code = node.getAttribute("data-card-code");
      node.setAttribute("data-hydrated", "1");
      // Board cards, zone thumbnails and log thumbnails all use the same
      // local goat artwork; the element may be the <img> itself.
      var img = node.tagName === "IMG" ? node : node.querySelector("img");
      if (img && !img.getAttribute("src")) img.src = localCardUrl(code);
      loadCard(code).then(function (info) {
        if (!node.isConnected || !info || !info.card) return;
        if (node.classList && node.classList.contains("rb-card")) {
          var tc = cardTypeClass(info.card.typeText);
          if (tc) node.classList.add(tc);
        }
        var label = node.querySelector ? node.querySelector(".rb-cardname") : null;
        if (label && info.card.name) label.textContent = info.card.name;
      });
    })(nodes[i]);
  }
}
/* ---------- 卡牌详情弹窗 ---------- */
function escapeAttr(s) { return escapeHtml(s); }
function renderCardDetail(code, info) {
  var card = (info && info.card) || {};
  var name = card.name || cname(code);
  // Detail artwork also comes from the local goat card image set.
  var imgHtml = '<img class="cm-img" src="' + escapeAttr(localCardUrl(code)) + '" alt="' + escapeAttr(name) + '" onerror="detailImgFallback(this)">';
  var tags = "";
  if (card.typeText) tags += '<span class="cm-tag">' + escapeHtml(card.typeText) + '</span>';
  if (card.level) tags += '<span class="cm-tag">★ ' + card.level + '</span>';
  if (card.attributeText) tags += '<span class="cm-tag">' + escapeHtml(card.attributeText) + '</span>';
  if (card.raceText) tags += '<span class="cm-tag">' + escapeHtml(card.raceText) + '</span>';
  if (card.attack !== undefined) tags += '<span class="cm-tag stat">ATK ' + card.attack + ' / DEF ' + (card.defense !== undefined ? card.defense : "?") + '</span>';
  var alt = [card.nameJa, card.nameEn].filter(Boolean).map(escapeHtml).join(" · ");
  var rows = [
    ["卡片密码", padCode8(card.code || code)],
    ["使用限制", card.limitation],
    ["罕见度", card.rarity],
    ["卡包", card.packs],
  ].filter(function (r) { return !!r[1]; })
    .map(function (r) { return '<div class="k">' + r[0] + '</div><div class="v">' + escapeHtml(r[1]) + '</div>'; }).join("");
  var sections = "";
  function addSection(title, value) {
    if (!value) return;
    sections += '<div class="cm-sec"><h4>' + title + '</h4><div class="txt">' + escapeHtml(value) + '</div></div>';
  }
  addSection("效果", card.desc);
  addSection("FAQ / 调整", [card.faq, card.ruling, card.qas].filter(Boolean).join("\\n\\n"));
  addSection("介绍", card.intro);
  if (card.errata) addSection("卡片勘误", card.errata);
  document.getElementById("cm-content").innerHTML =
    '<div class="cm-head">' + imgHtml +
    '<div class="cm-info">' +
      '<div class="cm-name">' + escapeHtml(name) + '</div>' +
      (alt ? '<div class="cm-alt">' + alt + '</div>' : "") +
      (tags ? '<div class="cm-tags">' + tags + '</div>' : "") +
      (rows ? '<div class="cm-grid">' + rows + '</div>' : "") +
    '</div></div>' + sections;
}
function openCardDetail(code) {
  code = Number(code) || 0;
  if (!code) return;
  pauseForPopup();
  var modal = document.getElementById("card-modal");
  modal.classList.add("open");
  document.getElementById("cm-content").innerHTML = '<div class="cm-loading">正在加载卡牌信息…</div>';
  loadCard(code).then(function (info) {
    if (!modal.classList.contains("open")) return;
    renderCardDetail(code, info);
  });
}
function closeCardDetail() { document.getElementById("card-modal").classList.remove("open"); resumeIfPaused(); }
document.getElementById("cm-close").onclick = closeCardDetail;
document.getElementById("card-modal").onclick = function (e) { if (e.target === this) closeCardDetail(); };

/* ---------- 区域列表弹窗（主卡组/额外/墓地/除外） ---------- */
var ZONE_TITLES = { deck: "主卡组", extra: "额外卡组", grave: "墓地", removed: "除外区" };
function escapedCardName(code) { return cardNames[String(code)] || ("#" + padCode8(code)); }
function openZoneList(zone, player) {
  if (!ZONE_TITLES[zone] || !state || !state.players[player]) return;
  pauseForPopup();
  var modal = document.getElementById("zone-modal");
  modal.classList.add("open");
  var p = state.players[player];
  var arr = p[zone] || [];
  var count = p[zone + "Count"] || 0;
  var known = {};
  arr.forEach(function (code) { if (code) known[code] = (known[code] || 0) + 1; });
  var codes = Object.keys(known);
  var title = data.playerNames[player] + " 的" + ZONE_TITLES[zone];
  var html = '<div class="zm-title">' + escapeHtml(title) + '</div>' +
    '<div class="zm-sub">共 ' + count + ' 张' + (codes.length ? ' · 已公开 ' + arr.length + ' 张' : ' · 未公开具体卡片') + '</div>';
  if (codes.length) {
    html += '<div class="zm-grid">' + codes.map(function (code) {
      var n = escapedCardName(code);
      return '<div class="zm-item" data-card-code="' + code + '">' +
        '<img class="zm-thumb" data-card-code="' + code + '" data-card-kind="thumb" alt="" onerror="thumbFallback(this)">' +
        '<div class="nm" title="' + escapeAttr(n) + '">' + escapeHtml(n) + '</div>' +
        (known[code] > 1 ? '<div class="cnt">×' + known[code] + '</div>' : '') + '</div>';
    }).join("") + '</div>';
  } else {
    html += '<div class="zm-empty">' + (count ? "录像数据未公开该区域的卡片内容（共 " + count + " 张）" : "该区域当前为空") + '</div>';
  }
  document.getElementById("zm-content").innerHTML = html;
  hydrateCardImages();
}
function closeZoneList() { document.getElementById("zone-modal").classList.remove("open"); resumeIfPaused(); }
document.getElementById("zm-close").onclick = closeZoneList;
document.getElementById("zone-modal").onclick = function (e) {
  if (e.target === this) { closeZoneList(); return; }
  var item = e.target.closest ? e.target.closest(".zm-item[data-card-code]") : null;
  if (item) { openCardDetail(item.getAttribute("data-card-code")); closeZoneList(); }
};
document.addEventListener("keydown", function (e) {
  if (e.key !== "Escape") return;
  if (document.getElementById("zone-modal").classList.contains("open")) closeZoneList();
  else closeCardDetail();
});
document.getElementById("stage").addEventListener("click", function (e) {
  var zoneEl = e.target.closest ? e.target.closest("[data-zone][data-owner]") : null;
  if (zoneEl) {
    // data-owner is already the logical player index (0 = self, 1 = opponent),
    // bound per board half at render time, so it must not be flipped again.
    var player = Number(zoneEl.getAttribute("data-owner"));
    var zone = zoneEl.getAttribute("data-zone");
    if (zone === "gy") zone = "grave";
    if (zone === "banish") zone = "removed";
    openZoneList(zone, player);
    return;
  }
  var target = e.target.closest ? e.target.closest("[data-card-code]") : null;
  if (target && target.getAttribute("data-card-kind") === "card") { openCardDetail(target.getAttribute("data-card-code")); }
});
function cardHtml(card, hideName) {
  if (!card) return "";
  var cls = "card";
  if (hideName) {
    // Unknown info (hidden hand): keep the card back.
    cls += " facedown";
    if (facedownTranslucent) cls += " translucent";
    return '<div class="' + cls + '"><div class="card-back"></div></div>';
  }
  var code = card.code || 0;
  if (isFacedown(card.position)) {
    // Set (face-down) field card: show its name instead of the back image.
    cls += " facedown";
    if (facedownTranslucent) cls += " translucent";
    return '<div class="' + cls + '" data-card-code="' + code + '" data-card-kind="card" title="盖放卡：点击查看详情">' +
      '<div class="face-name">' + escapeHtml(cname(code)) + '</div></div>';
  }
  if (card.position === 1) cls += " atk-pos";
  else if (card.position === 4) cls += " def-pos";
  var stat = (card.attack !== undefined) ? '<div class="stat">' + card.attack + "/" + (card.defense !== undefined ? card.defense : "?") + "</div>" : "";
  return '<div class="' + cls + '" data-card-code="' + code + '" data-card-kind="card">' +
    '<img class="card-img" data-card-code="' + code + '" data-card-kind="card" alt="" onerror="imgFallback(this)">' +
    '<div class="card-name-fallback">' + escapeHtml(cname(code)) + '</div>' + stat +
    '<div class="card-name-label">' + escapeHtml(cname(code)) + '</div></div>';
}
function renderZone(player, loc, seqOrder, badgeValue, badgeAtStart, badgeZone, zoneLabel) {
  var p = state.players[player];
  var zone = loc === LOC.MZONE ? p.mzone : p.szone;
  var cells = "";
  seqOrder.forEach(function (seq) {
    var card = zone[seq];
    var num = '<span class="num">' + (seq + 1) + '</span>';
    cells += '<div class="slot">' + num + (card ? cardHtml(card, false) : '') + '</div>';
  });
  var label = '<span class="zone-label side ' + (badgeAtStart ? "left" : "right") + '">' +
    escapeHtml(zoneLabel) + '(' + badgeValue + ')</span>';
  var badge = '<div class="zone-badge clickable" data-zone="' + badgeZone + '" data-player="' + player + '" title="查看列表">' + badgeValue + '</div>' + label;
  var spacer = '<div></div>';
  return badgeAtStart ? badge + cells + spacer : spacer + cells + badge;
}
function setBadge(id, value) {
  var el = document.getElementById(id);
  if (!el) return;
  el.querySelector(".pile-badge").textContent = value;
  var label = document.getElementById(id + "-label");
  if (label) { var name = el.getAttribute("data-zone") === "deck" ? "卡组" : "额外区"; label.textContent = name + "(" + value + ")"; }
}

function renderPlayerInfos() {
  var top = viewFlipped ? 0 : 1;
  var bottom = viewFlipped ? 1 : 0;
  var wrap = document.getElementById("player-infos");
  wrap.innerHTML = [top, bottom].map(function (i) {
    var p = state.players[i];
    var isTurn = state.turnPlayer === i;
    return '<div class="pinfo' + (isTurn ? " turn" : "") + '">' +
      '<div class="nm">' + escapeHtml(data.playerNames[i]) + '</div>' +
      '<div class="hc">手牌 ' + p.hand.length + '</div></div>';
  }).join("");
}
function renderMeta() {
  var lines = [];
  if (data.startedAt) {
    var when = new Date(data.startedAt);
    lines.push(when.toLocaleString("zh-CN", { hour12: false }) + " " + escapeHtml(data.playerNames[0]) + " VS " + escapeHtml(data.playerNames[1]));
  }
  if (data.engineVersion) { lines.push("规则引擎 " + escapeHtml(data.engineVersion.label)); }
  var ph = PHASES[state.phase] || ("阶段 " + state.phase);
  lines.push('回合 <span class="hl">' + state.turn + '</span>，' + escapeHtml(ph) + '，' + escapeHtml(data.playerNames[state.turnPlayer]) + '，步骤 <span class="hl">' + (step + 1) + '</span> / ' + data.messages.length + '：');
  if (state.recent) { lines.push('<span class="act">' + escapeHtml(state.recent) + '</span>'); }
  if (data.truncated) { lines.push('<span class="act">录像到此中断</span>'); }
  document.getElementById("duel-meta").innerHTML = lines.join("<br>");
}
function activePhaseLabel() {
  switch (state.phase) {
    case 1: return "D";
    case 2: return "P";
    case 4: return "MP1";
    case 8: case 16: case 32: case 64: case 128: return "BP";
    case 256: return "MP2";
    case 512: return "EP";
    default: return "";
  }
}
function rbCardHtml(card, owner, zone, opts) {
  if (!card) return "";
  opts = opts || {};
  var code = card.code || 0;
  var down = !!opts.facedown;
  var name = escapeHtml(cname(code));
  var inner = down
    ? '<div class="rb-back"><span class="rb-cardname">' + name + '</span></div>'
    : '<div class="rb-front"><img class="rb-img" data-card-code="' + code + '" data-card-kind="card" src="' + escapeAttr(localCardUrl(code)) + '" alt="" onerror="rbImgError(this)"><span class="rb-cardname">' + name + '</span></div>';
  return '<div class="rb-card' + (down ? " rb-down" : "") + (opts.rotate ? " rb-rot" : "") +
    '" data-card-code="' + code + '" data-card-kind="card" data-owner="' + owner + '" data-zone="' + zone + '">' + inner + '</div>';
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
  slot.innerHTML = "";
  slot.classList.remove("rb-has");
  // An empty deck / extra deck shows nothing at all (no card back).
  if (total <= 0) return;
  var painted = false;
  if (zone === "deck" || zone === "extra") {
    // Main and extra decks are always face down: the whole slot is the back.
    slot.innerHTML = '<div class="rb-pileback"></div>';
    painted = true;
  } else if (cards.length) {
    slot.innerHTML = rbCardHtml({ code: handCode(cards[cards.length - 1]) }, player, zone, { facedown: faceDown });
    painted = true;
  }
  if (painted) slot.classList.add("rb-has");
  var badge = document.createElement("span");
  badge.className = "rb-count";
  badge.textContent = total;
  slot.appendChild(badge);
}
function renderHalf(side, player) {
  var p = state.players[player];
  var mon = p.mzone || [];
  var st = p.szone || [];
  for (var i = 0; i < 5; i++) {
    if (mon[i]) rbPlace(side, player, "m", i, mon[i], {
      facedown: isFacedown(mon[i].position),
      rotate: isDefense(mon[i].position),
    });
    if (st[i]) rbPlace(side, player, "st", i, st[i], { facedown: isFacedown(st[i].position) });
  }
  if (p.field) rbPlace(side, player, "field", 0, p.field, { facedown: isFacedown(p.field.position) });
  rbPile(side, player, "deck", p.deck || [], p.deckCount, true);
  rbPile(side, player, "extra", p.extra || [], p.extraCount, true);
  rbPile(side, player, "gy", p.grave || [], p.graveCount, false);
  rbPile(side, player, "banish", p.removed || [], p.removedCount, false);
}
function handCode(item) {
  return item && typeof item === "object" ? item.code : item;
}
function renderHand(which, player) {
  var box = document.getElementById("hand-" + which);
  if (!box) return;
  var p = state.players[player];
  var hide = !showBothHands && player !== 0;
  var html = "";
  for (var i = 0; i < p.hand.length; i++) {
    var item = p.hand[i];
    var position = item && typeof item === "object" ? item.position : undefined;
    html += rbCardHtml({ code: handCode(item), position: position }, player, "hand", { facedown: hide || isFacedown(position) });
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
function render() {
  var top = viewFlipped ? 0 : 1;
  var bottom = viewFlipped ? 1 : 0;
  renderPlayerInfos();
  renderMeta();
  renderStage();
  var active = activePhaseLabel();
  var phaseEls = document.querySelectorAll("[data-phase-label]");
  for (var j = 0; j < phaseEls.length; j++) {
    phaseEls[j].className = "phase" + (phaseEls[j].getAttribute("data-phase-label") === active ? " active" : "");
  }
  var codeOf = { D: "DP", P: "SP", SP: "SP", MP1: "M1", BP: "BP", MP2: "M2", EP: "EP" };
  var code = codeOf[active] || "";
  document.querySelectorAll("#rb-phases .ph").forEach(function (el) {
    var on = el.getAttribute("data-p") === code;
    el.classList.toggle("on", on);
  });
  var phaseText = PHASES[state.phase] || ("阶段 " + state.phase);
  var prompt = document.getElementById("rb-prompt");
  if (prompt) {
    var pf = prompt.querySelector(".pfase");
    var pt = prompt.querySelector(".ptitle");
    if (pf) pf.textContent = phaseText;
    if (pt) pt.textContent = state.recent || ("第 " + state.turn + " 回合");
  }
  var banner = document.getElementById("winbanner");
  if (state.winner !== null && state.winner !== undefined) {
    banner.style.display = "block";
    banner.textContent = "★ " + data.playerNames[state.winner] + " 获胜（" + (WIN_REASONS[state.winType] || "") + "）";
  } else { banner.style.display = "none"; }
  document.getElementById("jump-input").value = String(Math.max(1, turnMarks.length ? activeTurnIndex() + 1 : 1));
  document.getElementById("jump-total").textContent = "/ " + Math.max(1, turnMarks.length);
  var items = document.getElementById("loglist").children;
  for (var k = 0; k < items.length; k++) { items[k].className = "logitem" + (k === currentLogIndex() ? " current" : ""); }
  var cur = currentLogIndex();
  if (cur >= 0 && items[cur]) { items[cur].scrollIntoView({ block: "nearest" }); }
  hydrateCardImages();
}
function activeTurnIndex() {
  var idx = -1;
  for (var t = 0; t < turnMarks.length; t++) { if (turnMarks[t].step <= step) idx = t; }
  return idx;
}
function currentLogIndex() {
  var li = -1;
  for (var i = 0; i <= step && i < logIndexByStep.length; i++) { if (logIndexByStep[i] >= 0) li = logIndexByStep[i]; }
  return li;
}
var logIndexByStep = [];
function precompute() {
  var savedState = freshState();
  var realState = state;
  state = savedState;
  logEntries = [];
  logIndexByStep = [];
  turnMarks = [];
  var loglist = document.getElementById("loglist");
  loglist.innerHTML = "";
  var li = 0;
  for (var i = 0; i < data.messages.length; i++) {
    var m = data.messages[i];
    if (m.msgType === "YGOProMsgNewTurn") { turnMarks.push({ turn: state.turn + 1, step: i, player: m.player }); }
    var before = logEntries.length;
    applyMessage(m);
    if (logEntries.length > before) {
      logIndexByStep.push(li);
      for (var k = before; k < logEntries.length; k++) {
        var entry = logEntries[k];
        var div = document.createElement("div");
        div.className = "logitem";
        var thumb = entry.code ? '<img class="thumb" data-card-code="' + entry.code + '" data-card-kind="thumb" alt="" onerror="thumbFallback(this)">' : '<span class="thumb-ph"></span>';
        div.innerHTML = thumb + '<span class="txt"><span class="idx">' + (li + 1) + '</span>' + escapeHtml(entry.text) + '</span>';
        (function (stepIdx) {
          div.onclick = function (e) {
            var thumb = e.target && e.target.closest ? e.target.closest("img.thumb[data-card-code]") : null;
            if (thumb) { openCardDetail(thumb.getAttribute("data-card-code")); return; }
            pause(); seekTo(stepIdx);
          };
        })(i);
        loglist.appendChild(div);
        li++;
      }
    } else { logIndexByStep.push(-1); }
  }
  if (logEntries.length === 0) {
    var empty = document.createElement("div");
    empty.className = "log-empty";
    empty.textContent = "暂无操作记录";
    loglist.appendChild(empty);
  }
  state = realState;
  hydrateCardImages();
}
function beep() {
  if (!soundOn) return;
  try {
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!beep.ctx) beep.ctx = new Ctx();
    var ctx = beep.ctx;
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.frequency.value = 520; gain.gain.value = 0.03;
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + 0.04);
  } catch (e) { /* best-effort */ }
}
function seekTo(target) {
  state = freshState();
  logEntries = [];
  for (var i = 0; i <= target && i < data.messages.length; i++) { applyMessage(data.messages[i]); }
  step = Math.min(target, data.messages.length - 1);
  render();
}
function nextStep() {
  if (step + 1 >= data.messages.length) { pause(); return; }
  step++;
  applyMessage(data.messages[step]);
  beep();
  render();
}
function pause() {
  playing = false;
  if (timer) { clearInterval(timer); timer = null; }
  document.getElementById("btn-play").textContent = "▶ 继续播放";
}
function play() {
  playing = true;
  document.getElementById("btn-play").textContent = "⏸ 暂停";
  var interval = parseInt(document.getElementById("speed").value, 10);
  timer = setInterval(function () { if (playing) nextStep(); }, interval);
}
document.getElementById("btn-play").onclick = function () { playing ? pause() : play(); };
document.getElementById("btn-step").onclick = function () { pause(); nextStep(); };
document.getElementById("btn-restart").onclick = function () { pause(); seekTo(-1); };
document.getElementById("speed").onchange = function () { if (playing) { pause(); play(); } };
document.getElementById("btn-toggle-view").onclick = function () { viewFlipped = !viewFlipped; render(); };
document.getElementById("btn-toggle-sound").onclick = function () {
  soundOn = !soundOn;
  this.textContent = soundOn ? "♪ 音效:开" : "♪ 音效:关";
  this.className = soundOn ? "on" : "";
};
document.getElementById("btn-toggle-facedown").onclick = function () {
  facedownTranslucent = !facedownTranslucent;
  this.className = facedownTranslucent ? "on" : "";
  render();
};
document.getElementById("btn-toggle-hands").onclick = function () {
  showBothHands = !showBothHands;
  this.textContent = showBothHands ? "☑ 显示双方手牌" : "☐ 隐藏对方手牌";
  this.className = showBothHands ? "" : "on";
  render();
};
document.getElementById("btn-zoom").onclick = function () {
  zoomed = !zoomed;
  this.textContent = zoomed ? "⊕ 还原场地" : "⊕ 放大场地";
  this.className = zoomed ? "on" : "";
  document.getElementById("board").className = "board" + (zoomed ? " zoomed" : "");
};
document.getElementById("btn-more").onclick = function () {
  var detail = "赛制 " + FORMAT + " · 录像 ID " + REPLAY_ID + " · 共 " + data.messages.length + " 步";
  if (data.engineVersion) detail += " · 引擎 " + data.engineVersion.label;
  if (data.truncated) detail += " · 录像已中断";
  alert(detail);
};
document.getElementById("btn-jump").onclick = function () {
  var turnNo = parseInt(document.getElementById("jump-input").value, 10);
  if (!turnNo || turnNo < 1) return;
  var idx = turnNo - 1;
  if (idx >= turnMarks.length) idx = turnMarks.length - 1;
  if (idx < 0) return;
  pause();
  seekTo(turnMarks[idx].step);
};

fetch(API_URL)
  .then(function (res) { return res.json().then(function (body) { return { status: res.status, body: body }; }); })
  .then(function (r) {
    if (!r.body.success) { throw new Error(r.body.error || ("HTTP " + r.status)); }
    data = r.body.data;
    cardNames = data.cardNames || {};
    document.title = data.playerNames[0] + " VS " + data.playerNames[1] + " · 播放";
    state = freshState();
    precompute();
    seekTo(-1);
    document.getElementById("loading").style.display = "none";
    document.getElementById("controls").style.display = "grid";
  })
  .catch(function (err) {
    document.getElementById("loading").className = "errbox";
    document.getElementById("loading").textContent = "加载失败：" + err.message;
  });
</script>
</body>
</html>
`;

export function renderReplayPlayPage(format: string, replayId: string, engineVersions: unknown[], cardImageVersion = "1"): string {
	return PAGE_HTML.replaceAll("__FORMAT__", format)
		.replaceAll("__REPLAY_ID__", replayId)
		.replaceAll("__CARD_IMG_VERSION__", cardImageVersion)
		.replaceAll("__ENGINE_VERSIONS__", JSON.stringify(engineVersions));
}

export class ReplayPlayPageController {
	run(req: Request, res: Response): void {
		if (!config.ranking.enabled) {
			res.status(503).send("录像回放当前不可用（排位系统未启用）。");
			return;
		}
		const formatParam = req.params.format;
		const format = Array.isArray(formatParam) ? formatParam[0] : (formatParam ?? "");
		const replayIdParam = req.params.replayId;
		const replayId = Array.isArray(replayIdParam) ? replayIdParam[0] : (replayIdParam ?? "");

		if (!/^[0-9A-Za-z_-]+$/.test(format) || !/^[0-9A-Za-z_-]+$/.test(replayId)) {
			res.status(400).send("无效的录像地址。");
			return;
		}

		res.setHeader("Content-Type", "text/html; charset=utf-8");
		res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
		res.send(renderReplayPlayPage(format, replayId, listGoatEngineVersions(), process.env.CARD_IMAGE_VERSION ?? "1"));
	}
}
