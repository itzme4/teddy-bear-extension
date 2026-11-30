(() => {
'use strict';
if (window.__bearDetectorLoaded) return;
window.__bearDetectorLoaded = true;

const h = location.hostname;
const SITE = /(^|\.)claude\.ai$/.test(h) ? 'claude'
  : /(^|\.)(chatgpt\.com|chat\.openai\.com)$/.test(h) ? 'chatgpt'
  : /(^|\.)gemini\.google\.com$/.test(h) ? 'gemini' : 'other';

// Stop-button selectors per site (a "Stop" button exists only while the model is generating)
const STOP_SEL = {
  chatgpt: ['button[data-testid="stop-button"]', '#composer-submit-button[aria-label^="Stop" i]', 'button[aria-label="Stop streaming"]', 'button[aria-label="Stop generating"]', 'button[aria-label="Stop answering"]'],
  claude:  ['button[aria-label="Stop response"]', 'button[aria-label="Stop generating"]'],
  gemini:  ['button[aria-label="Stop generating"]', 'button[aria-label="Stop response"]', 'button.stop'], other: []
};
// Last assistant message container per site (best effort, may change when sites update)
const RESP_SEL = {
  chatgpt: '[data-message-author-role="assistant"]',
  claude:  '[data-is-streaming], .font-claude-response, .font-claude-message',
  gemini:  'model-response, .model-response-text, message-content',
  other:   ''
};
const BAD_STOP = /listen|record|shar|screen|video|camera|mic|speak|read aloud|audio/i;

const visible = el => el.getClientRects().length > 0;
function stopVisible(){
  for (const s of STOP_SEL[SITE]) {
    let el = null; try { el = document.querySelector(s); } catch (_) {}
    if (el && visible(el)) return true;
  }
  for (const b of document.querySelectorAll('button[aria-label]')) {
    const l = b.getAttribute('aria-label') || '';
    if (/^stop\b/i.test(l) && !BAD_STOP.test(l) && visible(b)) return true; // also covers "Stop answering" / "Stop responding"
  }
  return false;
}
function lastResp(){
  const sel = RESP_SEL[SITE]; if (!sel) return null;
  let n; try { n = document.querySelectorAll(sel); } catch (_) { return null; }
  return n.length ? n[n.length - 1] : null;
}
function cueOf(txt){
  const head = txt.slice(0, 200), tail = txt.slice(-200);
  if (/(creating|generating|making)( an| your| the)? image/i.test(head) || /(creating|generating|making)( an| your| the)? image/i.test(tail)) return 'draw';
  if (/^\s*(searching|browsing)/i.test(head) || /searching (the )?web/i.test(head + tail)) return 'search';
  if (/^\s*Thinking/.test(head)) return 'think';
  return null;
}

// ---- user input signals
let lastType = 0, pendingUntil = 0, lastActivity = Date.now(), idleNext = 0;
window.addEventListener('bear-activity', () => { lastActivity = Date.now(); idleNext = 0; });
document.addEventListener('pointerdown', () => { lastActivity = Date.now(); }, true);
document.addEventListener('keydown', () => { lastActivity = Date.now(); }, true);
const isEditable = t => !!(t && t.closest && (t.isContentEditable || t.tagName === 'TEXTAREA' ||
  (t.tagName === 'INPUT' && /^(text|search)?$/.test(t.type)) || t.closest('[contenteditable="true"],[role="textbox"]')));
document.addEventListener('input', e => { if (isEditable(e.target)) lastType = Date.now(); }, true);
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && isEditable(e.target)) pendingUntil = Date.now() + 4000;
}, true);
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('button'); if (!b) return;
  const l = ((b.getAttribute('aria-label') || '') + ' ' + (b.getAttribute('data-testid') || '')).toLowerCase();
  if (/send|submit/.test(l)) pendingUntil = Date.now() + 4000;
}, true);

// ---- usage-limit detection (text based, best effort: the sites reword their banners from time to time)
const normTxt = t => (t || '').replace(/[\u2018\u2019\u02bc]/g, "'").replace(/\s+/g, ' ').trim();
const LIMIT_YES = [
  /\byou(?:'ve| have) (?:hit|reached|exceeded|used up|run out of)\b[^.!?\n]{0,60}\b(?:limits?|cap|allowance|usage)\b/i,
  /\b(?:usage|message|session|weekly|daily|hourly|monthly|5[- ]?hour|five[- ]hour|free plan|chat) limits?\b[^.!?\n]{0,30}\b(?:reached|hit|exceeded)\b/i,
  /\blimits? (?:reached|exceeded)\b/i,
  /\breached (?:our|the|your) (?:limits?|usage (?:limit|cap)|message (?:limit|cap))/i,
  /\bpaused until usage resets\b/i
];
const LIMIT_NO = /\b(?:approaching|close to|almost|nearly|about to)\b|\b(?:length|context|character|token|conversation|file size|upload size) limit|maximum length|rate limit (?:docs|api)/i;
const isLimitText = raw => { const t = normTxt(raw); return t.length > 8 && !LIMIT_NO.test(t) && LIMIT_YES.some(r => r.test(t)); };
// never look inside chat messages, code, or the sidebar: a message that merely talks about limits must not trigger it
const MSG_SEL = '[data-message-author-role],[data-testid="user-message"],[data-testid="assistant-message"],.font-claude-response,.font-claude-message,[data-is-streaming],model-response,user-query,message-content,.markdown,.prose,pre,code,nav,aside,[role="navigation"]';
const ALERT_SEL = '[role="alert"],[role="status"],[role="alertdialog"],[role="dialog"],[data-testid*="limit" i],[class*="limit" i],[class*="banner" i],[class*="toast" i],[class*="snack" i],snack-bar-container,simple-snack-bar,mat-snack-bar-container';
function limitVisible(){
  // (1) banners, toasts and dialogs anywhere on the page
  let nodes = []; try { nodes = document.querySelectorAll(ALERT_SEL); } catch (_) {}
  for (let i = 0; i < nodes.length && i < 300; i++) {
    const el = nodes[i];
    if (!visible(el) || el.closest(MSG_SEL)) continue;
    const t = el.innerText || '';
    const max = el.getAttribute('role') === 'dialog' ? 900 : 400;
    if (t.length < max && isLimitText(t)) return true;
  }
  // (2) the area around the message box (limit notices are usually shown right there)
  let ed = null;
  for (const c of document.querySelectorAll('[contenteditable="true"],[role="textbox"],textarea')) { if (visible(c)) { ed = c; break; } }
  if (ed) {
    let box = ed;
    for (let i = 0; i < 6 && box.parentElement; i++) {
      const up = box.parentElement;
      if ((up.innerText || '').length > 600) break;
      box = up;
    }
    // collect visible text of that area, skipping the message box itself and any chat messages / code / sidebar
    const parts = [], w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(), c = 0; n && c < 400; n = w.nextNode(), c++) {
      const el = n.parentElement;
      if (!el || !n.nodeValue.trim() || ed.contains(n) || el.closest(MSG_SEL) || !visible(el)) continue;
      parts.push(n.nodeValue);
    }
    if (isLimitText(parts.join(' '))) return true;
  }
  return false;
}
let limitOn = false, limitMiss = 0, nextLimitScan = 0, previewUntil = 0;
function limitState(now){
  if (now >= nextLimitScan) {
    nextLimitScan = now + 1500;
    let hit = false; try { hit = limitVisible(); } catch (_) {}
    if (hit) { limitOn = true; limitMiss = 0; }
    else if (limitOn && ++limitMiss >= 2) { limitOn = false; limitMiss = 0; }
  }
  return limitOn;
}
window.addEventListener('bear-preview-limit', () => { previewUntil = Date.now() + 6000; });

// ---- state machine
// idle / waiting pool: [act, emotion, label, weight]. Picked at random, never the same twice in a row.
const IDLE = [
  ['sit','normal','waiting',4],['read','normal','reading',3],['observe','normal','looking around',3],['stand','normal','waiting',2],
  ['waveR','happy','hi!',1],['waveL','happy','hi!',1],['think','normal','wondering',1],
  ['run','happy','running',4],['jump','happy','jumping',3],['clap','happy','clapping',2],
  ['draw','normal','doodling',2],['search','normal','exploring',2],['analyze','normal','number crunching',1],
  ['respond','normal','chatting',1],['note','normal','noting',1],['write','normal','writing',1],['eat','happy','snack time',2]
];
function pickIdle(prev){
  const pool = IDLE.filter(i => i[0] !== prev);
  let r = Math.random() * pool.reduce((s,i) => s + i[3], 0);
  for (const i of pool) { r -= i[3]; if (r <= 0) return i; }
  return pool[0];
}
const cur = {act:null, emo:null, label:null};
function apply(act, emo, label, kind){
  const a = window.__bearCompanion; if (!a) return;
  kind = kind || 'idle'; if (cur.kind !== kind) { if (a.setState) a.setState(kind); cur.kind = kind; }
  if (cur.act !== act) { a.setAct(act); cur.act = act; }
  if (cur.emo !== emo) { a.setEmo(emo); cur.emo = emo; }
  if (cur.label !== label) { a.setLabel(label); cur.label = label; }
}
let wasGen = false, genStart = 0, lastEl = null, lastLen = -1, lastGrow = 0;
let celebrateUntil = 0, celebrateAct = 'clap', idleCur = IDLE[0];

function tick(){
  if (document.hidden) return;
  const now = Date.now(), stop = stopVisible(), gen = stop || (now < pendingUntil);
  if (gen && !wasGen) { genStart = now; lastEl = null; lastLen = -1; lastGrow = 0; }
  if (!gen && wasGen) { celebrateAct = (now - genStart) > 15000 ? 'jump' : 'clap'; celebrateUntil = now + 3200; }
  wasGen = gen;

  if (gen) {
    lastActivity = now; idleNext = 0;
    const el = lastResp(); let cue = null;
    if (el) {
      const txt = el.textContent || '', len = txt.length;
      if (el !== lastEl) { lastEl = el; lastLen = len; }
      else if (len !== lastLen) { lastLen = len; lastGrow = now; }
      cue = cueOf(txt);
    }
    if (cue === 'draw') apply('imagine', 'happy', 'creating image', 'image');
    else if (cue === 'search') apply('search', 'normal', 'searching', 'search');
    else if (cue !== 'think' && now - lastGrow < 1500) apply('respond', 'normal', 'answering', 'answer');
    else if (now - genStart > 15000) apply('analyze', 'normal', 'thinking hard', 'think');
    else apply('think', 'normal', 'thinking', 'think');
    return;
  }
  if (now < previewUntil || limitState(now)) { lastActivity = now; idleNext = 0; apply('limit', 'sad', 'limit over', 'limit'); return; }
  if (now < celebrateUntil) { lastActivity = now; idleNext = 0; apply(celebrateAct, 'happy', 'done!', 'done'); return; }
  if (now - lastType < 2000) { lastActivity = now; idleNext = 0; apply('note', 'normal', 'typing', 'typing'); return; }
  const bc = window.__bearCompanion, sleepMs = bc && bc.sleepMs ? bc.sleepMs() : 60000;
  if (sleepMs > 0 && now - lastActivity > sleepMs) { apply('sleep', 'sleepy', 'sleeping \uD83D\uDCA4', 'sleep'); return; }
  if (bc && bc.idleRandom && !bc.idleRandom()) { apply('sit', 'normal', 'waiting'); return; }
  if (now >= idleNext) { idleCur = pickIdle(idleCur[0]); idleNext = now + 6000 + Math.random() * 7000; }
  apply(idleCur[0], idleCur[1], idleCur[2]);
}
setInterval(tick, 350);
})();
