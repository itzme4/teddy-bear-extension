// Bear Companion 2D mode: a flat teddy that roams the page, sits on the chat bar and plays pranks.
// Orthographic ellipsoid renderer, no libraries. Created and driven by companion.js.
(() => {
  'use strict';
  if (window.__bear2D) return;
  const PI = Math.PI, sin = Math.sin, cos = Math.cos;
  const hash = (x, y) => { const v = Math.sin(x*127.1 + y*311.7)*43758.5453; return v - Math.floor(v); };
  const SITT = new Set(['sit','sitbar','sleep','read','note','write']);
  const PANEL = new Set(['note','write','draw','search','analyze','respond','imagine']);
  // ---- math (rotation order XYZ, same convention as three.js) ----
  function rot(x, y, z) {
    const a = cos(x), b = sin(x), c = cos(y), d = sin(y), e = cos(z), f = sin(z), ae = a*e, af = a*f, be = b*e, bf = b*f;
    return [c*e, -c*f, d, af+be*d, ae-bf*d, -b*c, bf-ae*d, be+af*d, a*c];
  }
  function mm(A, B) { const R = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) R[i*3+j] = A[i*3]*B[j] + A[i*3+1]*B[3+j] + A[i*3+2]*B[6+j]; return R; }
  function mv(A, v) { return [A[0]*v[0]+A[1]*v[1]+A[2]*v[2], A[3]*v[0]+A[4]*v[1]+A[5]*v[2], A[6]*v[0]+A[7]*v[1]+A[8]*v[2]]; }
  const add3 = (a, b) => [a[0]+b[0], a[1]+b[1], a[2]+b[2]];

  class Node {
    constructor(p) { this.p = p || [0,0,0]; this.r = [0,0,0]; this.kids = []; this.parts = []; this.R = null; this.t = null; }
    add(n) { this.kids.push(n); return n; }
    part(kind, p, s, r) { this.parts.push({ kind, p, s, r: r || null }); return this; }
    w(l) { return add3(this.t, mv(this.R, l)); }
  }
  function buildRig() {
    const root = new Node(), hips = root.add(new Node()), torso = hips.add(new Node());
    torso.part('cream', [0,1.3,0], [1.35,1.3,1.15]);
    const head = torso.add(new Node([-.1,3.3,.15]));
    head.part('cream', [-1.35,.95,-.35], [.5,.5,.32]).part('cream', [1.0,1.3,-.45], [.46,.46,.32])
        .part('cream', [0,0,0], [1.6,1.3,1.4]).part('black', [0,-.08,.98], [1.12,.8,.5]);
    const arm = s => { const sh = torso.add(new Node([s*1.35,1.95,.1])); sh.part('cream', [0,-.38,0], [.52,.64,.5]);
      const el = sh.add(new Node([0,-.65,0])); el.part('cream', [0,-.36,.02], [.5,.6,.48]); return { sh, el }; };
    const leg = s => { const hp = hips.add(new Node([s*.62,.35,.15])); hp.part('cream', [0,-.35,0], [.64,.68,.64]);
      const kn = hp.add(new Node([0,-.6,0])); kn.part('cream', [0,-.3,.02], [.56,.52,.56]);
      const fo = kn.add(new Node([0,-.55,0])); fo.part('cream', [0,-.12,.28], [.6,.36,.72]); return { hp, kn }; };
    return { root, hips, torso, head, AL: arm(-1), AR: arm(1), LL: leg(-1), LR: leg(1) };
  }


  const D = { hipsY:1.8, torsoX:0, hdX:0, hdY:0, hdZ:.1, lhX:0, lkX:0, rhX:0, rkX:0, lsX:0, lsZ:-.28, leX:0, leZ:0, rsX:0, rsZ:.28, reX:0, reZ:0, jumpY:0, lie:0 };
  function hold(p, x, z, e) { p.lsX = p.rsX = x; p.lsZ = z; p.rsZ = -z; p.leX = p.reX = e; }
  function pose(act, emo, t, ta) {
    const p = { ...D }, S = sin, w = S(t*8);
    if (act === 'run') {
      const r = S(t*10); p.hipsY = 1.6 + Math.abs(r)*.15; p.torsoX = .25;
      p.lhX = -r*.9; p.rhX = r*.9; p.lkX = Math.max(0,-r)*1.3+.1; p.rkX = Math.max(0,r)*1.3+.1; p.lsX = r*.9; p.rsX = -r*.9; p.leX = p.reX = -1.2; p.lsZ = -.15; p.rsZ = .15;
    } else if (act === 'walk') {
      p.hipsY = 1.75 + Math.abs(w)*.08; p.lhX = -w*.7; p.rhX = w*.7; p.lkX = Math.max(0,-w)*.9+.1; p.rkX = Math.max(0,w)*.9+.1; p.lsX = w*.6; p.rsX = -w*.6; p.leX = p.reX = -.3;
    } else if (act === 'moonwalk') {
      const m = S(t*6); p.hipsY = 1.75; p.lhX = m*.45; p.rhX = -m*.45; p.lkX = Math.max(0,m)*.5; p.rkX = Math.max(0,-m)*.5; p.lsZ = -.9; p.rsZ = .9; p.leX = p.reX = -.4; p.hdZ = .1+S(t*6)*.05;
    } else if (act === 'dance') {
      const d = S(t*7); p.hipsY = 1.65 + Math.abs(d)*.22; p.lsZ = -1.7+d*.8; p.rsZ = 1.7+d*.8; p.leX = p.reX = -.3; p.hdZ = d*.3; p.lhX = d*.3; p.rhX = -d*.3; p.lkX = p.rkX = .3; p.torsoX = S(t*3.5)*.08;
    } else if (act === 'sneeze') {
      p.hipsY = 1.8; if (ta < .9) { p.hdX = -.6*(ta/.9); p.torsoX = -.12*(ta/.9); } else if (ta < 1.1) { p.hdX = .9; p.torsoX = .2; } else { p.hdX = Math.max(0, .9-(ta-1.1)*1.2); p.torsoX = .1; }
      hold(p,-.9,.35,-1.3);
    } else if (act === 'erase') {
      p.hipsY = 1.75 + Math.abs(S(t*10))*.04; p.hdX = .2; p.torsoX = .1; p.rsX = -1.15; p.rsZ = -.05+S(t*13)*.35; p.reX = -.5; p.lsZ = -.5; p.leX = -1.0;
    } else if (act === 'hang') {
      p.hipsY = 1.8; p.lsZ = -2.6+S(t*5)*.15; p.rsZ = 2.6-S(t*5)*.15; p.lhX = -.15+S(t*4)*.25; p.rhX = -.15-S(t*4)*.25; p.lkX = p.rkX = .3; p.hdZ = S(t*3)*.1;
    } else if (act === 'peek') {
      p.hipsY = 1.8; p.lsZ = -1.6; p.rsZ = 2.4; p.reZ = S(t*9)*.5; p.hdZ = -.1;
    } else if (SITT.has(act)) {
      p.hipsY = .79 + S(t*1.5)*.01; p.torsoX = -.12;
      p.lhX = p.rhX = -1.35; p.lkX = .95 + S(t*1.8)*.12; p.rkX = .95 + S(t*1.8+2)*.12;
      if (act === 'sitbar') { p.lkX = .7 + S(t*3)*.4; p.rkX = .7 + S(t*3+2.4)*.4; p.lsZ = -.3; p.rsZ = .3; p.lsX = p.rsX = -.1; p.leX = p.reX = -.2; p.torsoX = -.05; }
      else if (act === 'sit') { p.lsZ = -.2; p.lsX = -.1; p.leX = -.15; p.rsX = -.2; p.rsZ = 1.15; p.reX = -.3; p.reZ = -.5; }
      else if (act === 'sleep') { p.hipsY = .79 + S(t*1.1)*.025; p.torsoX = .04; p.hdX = .2 + S(t*1.1)*.03; p.hdZ = .26; p.lsX = .15; p.lsZ = -.1; p.leX = -.2; p.rsX = .15; p.rsZ = .1; p.reX = -.2; }
      else if (act === 'read') { hold(p,-1.0,.55,-.5); p.hdX = .4; }
      else if (act === 'note') { hold(p,-1.0,.5,-.5); p.hdX = .35+S(t*2)*.05; p.rsZ = -.35; p.rsX = -1+S(t*8)*.05; p.reX = -.6+S(t*12)*.08; }
      else { hold(p,-1.0,.5,-.5); p.hdX = .45; p.hdY = S(t*.8)*.1; p.rsZ = -.45+S(t*3)*.12; p.reX = -.6; }
    } else if (act === 'fall') {
      p.lie = ta < .28 ? Math.pow(ta/.28,2) : ta < 3.95 ? 1 : Math.max(0, 1-(ta-3.95)/.65);
      if (ta < .3) { p.lsZ = -1.8+S(t*20)*.5; p.rsZ = 1.8-S(t*20)*.5; p.lhX = S(t*18)*.5; p.rhX = -S(t*18)*.5; }
      else if (ta < 3.95) { const k = S(t*11); p.lhX = -.4+k*.55; p.rhX = -.4-k*.55; p.lkX = p.rkX = .5+Math.abs(k)*.6; p.lsX = p.rsX = -1.6; p.leX = p.reX = -1.6; p.lsZ = .5+S(t*14)*.25; p.rsZ = -.5-S(t*14+1)*.25; p.hdX = .3+S(t*13)*.05; p.hdY = S(t*26)*.07; }
    } else if (act === 'jump') {
      const T0 = 1.5, u = (ta%T0)/T0;
      if (u < .22) { const c = S(u/.22*PI/2); p.hipsY = 1.8-.6*c; p.lhX = p.rhX = -.8*c; p.lkX = p.rkX = 1.4*c; p.lsX = p.rsX = .8*c; }
      else if (u < .82) { const v = S((u-.22)/.6*PI); p.jumpY = 2.6*v; p.lhX = p.rhX = -.6*v; p.lkX = p.rkX = v; p.lsZ = -.2-2.3*v; p.rsZ = .2+2.3*v; }
      else { const c = S((u-.82)/.18*PI); p.hipsY = 1.8-.5*c; p.lhX = p.rhX = -.6*c; p.lkX = p.rkX = 1.1*c; }
    } else if (act === 'waveR') { p.rsZ = 2.5; p.reZ = S(t*9)*.5; p.reX = -.2; p.hdZ = -.05; }
    else if (act === 'waveL') { p.lsZ = -2.5; p.leZ = S(t*9)*.5; p.leX = -.2; p.hdZ = .25; }
    else if (act === 'clap') { const c = S(t*9)*.18; p.lsX = p.rsX = -1.25; p.lsZ = .4+c; p.rsZ = -.4-c; p.leX = p.reX = -.5; }
    else {
      p.hipsY = 1.8 + S(t*1.6)*.015;
      switch (act) {
        case 'draw': p.hdY = .6; p.hdX = .1; p.rsZ = 1.1+S(t*2)*.15; p.rsX = -.5+S(t*3)*.1; p.reX = -.2; p.lsZ = -.7; p.leX = -1.3; break;
        case 'search': p.hdY = S(t*1.1)*.45; p.hdX = .25; p.rsX = -1.3+S(t*1.5)*.12; p.rsZ = -.1+S(t*1.1)*.35; p.reX = -.3; p.lsZ = -.7; p.leX = -1.3; break;
        case 'respond': p.hdY = .3; p.hdX = S(t*5)*.06; p.lsX = -.7+S(t*3)*.25; p.lsZ = -.35; p.leX = -.9+S(t*3.5)*.2; p.rsX = -.7+S(t*3+2)*.25; p.rsZ = .35; p.reX = -.9+S(t*3.5+2)*.2; break;
        case 'think': p.hdX = .1; p.hdZ = .25+S(t*1.2)*.05; p.lsX = -.9; p.lsZ = .45; p.leX = -1.0; p.rsX = -2.0; p.rsZ = -.35; p.reX = -1.5; break;
        case 'analyze': p.hdY = .5+S(t*1.5)*.2; p.rsZ = 1.3; p.rsX = -.5; p.reX = -.15; p.lsX = -1.5; p.lsZ = .3; p.leX = -1.4; break;
        case 'observe': p.hdY = S(t*.6)*.8; p.hdX = S(t*.9)*.05; p.lsX = -2.1; p.lsZ = .35; p.leX = -1.3; p.rsX = -2.1; p.rsZ = -.35; p.reX = -1.3; p.torsoX = -.05; break;
        case 'imagine': p.hdY = .5+S(t*1.3)*.1; p.hdX = -.05; p.rsX = -1.05+S(t*3)*.08; p.rsZ = 1.15+S(t*2.4)*.12; p.reX = -.15; p.lsX = -1.3; p.lsZ = .3; p.leX = -1.0+S(t*2)*.1; break;
        case 'eat': { const ec = ta%8.4; if (ec < 1) { p.hdX = -.3; hold(p,-1.9,.6,-.4); } else if (ec < 6.2) { p.hdX = .08+S(ta*10)*.1; p.hdZ = .1+S(ta*5)*.06; hold(p,-1.5,.35,-.9); } else { p.hdX = .1; p.torsoX = -.05+S(t*4)*.04; p.lsX = p.rsX = -1.0; p.lsZ = .3; p.rsZ = -.3; p.leX = p.reX = -1.2; } break; }
      }
    }
    const base = act === 'stand' || act === 'sitbar';
    switch (emo) {
      case 'happy': p.hdZ += S(t*4)*.15; p.hdX -= .1; if (base) { p.lsZ -= .6; p.rsZ += .6; p.leX = p.reX = -.4; } break;
      case 'sad': p.hdX += .45; p.torsoX += .12; if (base) { p.lsZ = -.05; p.rsZ = .05; } break;
      case 'angry': p.hdY += S(t*22)*.1; if (base) { p.leX = p.reX = -1.1; p.lsZ = -.3; p.rsZ = .3; } break;
      case 'surprised': p.hdX -= .2; if (base) { p.lsZ = -1.1; p.rsZ = 1.1; p.leX = p.reX = -.4; } break;
      case 'love': p.hdZ += S(t*2.5)*.18; p.hdX += .1; break;
      case 'sleepy': p.hdX += .45 + S(t*1.5)*.1; break;
    }
    return p;
  }

  // ---- panel (what the bear is working on) ----
  // ---- mini panel (what the companion is "working on") ----
  const TT = { imagine:'Creating image', note:'Notes', write:'Draft', draw:'Sketch', search:'Search', analyze:'Analysis', respond:'Chat' };
  const NOTES = ['Check the terrain','Feed the fire','Pack the tent','Watch the stars','Write a story'];
  const RES = ['Campfire safety tips','Best pine trails nearby','Tent setup guide','Pond and reeds guide'];
  const sketch = [[[20,250],[120,130],[190,200],[270,90],[380,230],[492,250]],[[60,100],[85,90],[110,100],[85,115],[60,100]],[[300,250],[300,200],[285,215],[300,170],[315,215],[300,200]],[[20,290],[200,280],[492,295]]];
  function drawPanel(px, a, ta) {
    const W = 512, H = 340, paper = a === 'draw', ink = paper ? '#3b2a14' : '#f6e3b8';
    px.clearRect(0,0,W,H); px.fillStyle = paper ? 'rgba(250,241,220,.97)' : 'rgba(30,24,16,.88)'; px.fillRect(0,0,W,H);
    px.strokeStyle = '#d9a45e'; px.lineWidth = 10; px.strokeRect(5,5,W-10,H-10);
    px.fillStyle = ink; px.font = 'bold 36px system-ui,sans-serif'; px.fillText(TT[a],26,58); px.font = '28px system-ui,sans-serif';
    if (a === 'note') { const tt = ta%9; NOTES.forEach((n,i) => { if (tt > i*1.2) { px.fillStyle = '#d9a45e'; px.fillRect(28,96+i*46,18,18); px.fillStyle = ink; px.fillText(n,62,113+i*46); } }); }
    else if (a === 'write') { const pr = (ta*12)%110; let ex = 28, ey = 90;
      for (let i = 0; i < 7; i++) { const f = Math.max(0,Math.min(1,(pr-i*15)/15)), w = (i%3 === 2 ? .6 : .95)*(W-56)*f; px.fillStyle = '#d9a45e'; px.fillRect(28,90+i*34,w,12); if (f > 0 && f < 1) { ex = 28+w; ey = 90+i*34; } }
      if (Math.floor(ta*2)%2) { px.fillStyle = ink; px.fillRect(ex+4,ey-6,5,24); } }
    else if (a === 'draw') { let left = (ta*3)%20; px.strokeStyle = '#5e4630'; px.lineWidth = 7; px.lineJoin = px.lineCap = 'round';
      for (const st of sketch) { if (left <= 0) break; px.beginPath(); px.moveTo(st[0][0],st[0][1]);
        for (let i = 1; i < st.length && left > 0; i++) { const f = Math.min(1,left); left -= 1; const [x0,y0] = st[i-1], [x1,y1] = st[i]; px.lineTo(x0+(x1-x0)*f,y0+(y1-y0)*f); } px.stroke(); } }
    else if (a === 'search') { px.strokeStyle = ink; px.lineWidth = 4; px.strokeRect(24,74,W-48,50); const q = 'bear camp trail'; px.fillText(q.slice(0,Math.min(q.length,Math.floor(ta*6)))+(Math.floor(ta*2)%2 ? '|' : ''),38,110);
      const hi = ta > 3 ? Math.floor((ta-3)*1.2)%4 : -1;
      RES.forEach((r,i) => { px.fillStyle = i === hi ? '#6b4c2a' : 'rgba(255,255,255,.07)'; px.fillRect(24,146+i*46,W-48,38); px.fillStyle = ink; px.fillText(r,40,174+i*46); }); }
    else if (a === 'analyze') { px.strokeStyle = ink; px.lineWidth = 3; px.beginPath(); px.moveTo(30,306); px.lineTo(W-30,306); px.stroke(); const pts = [];
      for (let i = 0; i < 6; i++) { const h = 70+55*sin(ta*1.5+i)+i*12; px.fillStyle = '#d9a45e'; px.fillRect(48+i*72,306-h,44,h); pts.push([70+i*72,306-h-26]); }
      px.strokeStyle = '#ff9a5a'; px.lineWidth = 6; px.beginPath(); pts.forEach(([x,y],i) => i ? px.lineTo(x,y) : px.moveTo(x,y)); px.stroke(); px.fillStyle = '#ff9a5a'; px.fillText('Trend '+(8+Math.round(5*sin(ta)))+'%',320,58); }
  else if(a === 'imagine'){ const p = Math.min(1,(ta%10)/8), x0 = 26, y0 = 66, w = W-52, h = 190;
    if(!window.__bearArt){ const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
      const sky = g.createLinearGradient(0,0,0,h); sky.addColorStop(0,'#ffd9a0'); sky.addColorStop(.55,'#f4a8b8'); sky.addColorStop(1,'#8fb8ff'); g.fillStyle = sky; g.fillRect(0,0,w,h);
      g.fillStyle = '#fff3c4'; g.beginPath(); g.arc(w*.72,h*.34,26,0,6.3); g.fill();
      g.fillStyle = '#6b5a8a'; g.beginPath(); g.moveTo(0,h*.72); g.lineTo(w*.22,h*.3); g.lineTo(w*.42,h*.66); g.lineTo(w*.6,h*.38); g.lineTo(w*.85,h*.72); g.lineTo(w,h*.6); g.lineTo(w,h); g.lineTo(0,h); g.fill();
      g.fillStyle = '#4d7a6a'; g.beginPath(); g.moveTo(0,h*.82); g.lineTo(w*.3,h*.58); g.lineTo(w*.55,h*.82); g.lineTo(w,h*.7); g.lineTo(w,h); g.lineTo(0,h); g.fill();
      g.fillStyle = '#7ec8ff'; g.fillRect(0,h*.82,w,h*.18); g.fillStyle = '#2f5a3a'; [[.1,.8],[.17,.84],[.88,.82]].forEach(([tx,ty]) => { g.beginPath(); g.moveTo(w*tx,h*(ty-.25)); g.lineTo(w*tx-16,h*ty); g.lineTo(w*tx+16,h*ty); g.fill(); });
      window.__bearArt = c; }
    const cols = 16, rows = 8, cw = w/cols, ch = h/rows;
    for(let r = 0; r < rows; r++) for(let c = 0; c < cols; c++){ const i = r*cols+c, th = hash(c*3.1,r*7.7);
      if(th < p*1.08 - .04) px.drawImage(window.__bearArt, c*cw, r*ch, cw, ch, x0+c*cw, y0+r*ch, cw+.5, ch+.5);
      else { px.fillStyle = 'hsl('+((ta*120+i*23)%360)+',70%,'+(45+20*Math.sin(ta*6+i))+'%)'; px.globalAlpha = .55; px.fillRect(x0+c*cw, y0+r*ch, cw, ch); px.globalAlpha = 1; } }
    px.strokeStyle = '#d9a45e'; px.lineWidth = 3; px.strokeRect(x0,y0,w,h);
    px.fillStyle = '#3d2e1c'; px.fillRect(x0,y0+h+14,w,16); px.fillStyle = '#ffb35a'; px.fillRect(x0,y0+h+14,w*p,16);
    px.fillStyle = ink; px.font = 'bold 24px system-ui,sans-serif'; px.fillText(p >= 1 ? 'Done' : Math.round(p*100)+'%', x0+w-70, 52); }
    else if (a === 'respond') { const c = ta%8; px.fillStyle = '#b98448'; px.fillRect(240,86,248,54); px.fillStyle = '#1b140c'; px.fillText('Hi! Need a hand?',252,122);
      if (c > 1.5) { px.fillStyle = '#4a3a26'; px.fillRect(24,160,320,116); px.fillStyle = ink;
        if (c < 3.2) { for (let i = 0; i < 3; i++) { px.beginPath(); px.arc(64+i*32,218,9+3*sin(ta*8+i),0,6.3); px.fill(); } }
        else { px.fillText('Sure, happy to help!',40,204); if (c > 4.5) px.fillText('Let me look into it.',40,246); } } }
  }


  const FILL = { cream: ['#fff3d2','#f3dcaa','#d9b472'], black: ['#4a443d','#1d1a17','#0c0a09'] };
  const OUT = '#b98448';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = (a, b) => a + Math.random()*(b-a);
  const pick = a => a[Math.floor(Math.random()*a.length)];

  function create(api) {
    const BW = 340, BH = 280, S = 30, OX = 170, OY = BH - 14;
    const cfg = () => api.cfg();
    const scaleNow = () => clamp((cfg().size2d || 70)/100, .35, 1.8) * (innerWidth < 700 ? .85 : 1);
    let scale = scaleNow(), dpr = 1;

    const host = document.createElement('div'); host.id = 'bear-companion-2d-host';
    host.style.cssText = 'all:initial;position:fixed;left:0;top:0;right:0;bottom:0;z-index:2147483646;pointer-events:none;display:none';
    const sh = host.attachShadow({ mode: 'open' });
    sh.innerHTML = `<style>
      .bear{position:absolute;left:0;top:0;pointer-events:none;will-change:transform}
      canvas{display:block}
      .hit{position:absolute;left:0;top:0;pointer-events:auto;cursor:grab;touch-action:none}
      .hit.drag{cursor:grabbing}
      .bubble{position:absolute;left:0;top:0;max-width:220px;padding:6px 11px;border-radius:13px;background:#fff8e8;color:#4a3216;border:2px solid #b98448;font:600 13px/1.25 system-ui,sans-serif;pointer-events:none;opacity:0;transition:opacity .18s;white-space:nowrap;box-shadow:0 4px 12px rgba(0,0,0,.18)}
      .bubble.on{opacity:1}
      .bubble::after{content:"";position:absolute;left:50%;bottom:-9px;margin-left:-6px;border:6px solid transparent;border-top-color:#b98448;border-bottom:0}
      .menu{position:absolute;display:none;pointer-events:auto;min-width:190px;padding:6px;border-radius:12px;background:rgba(36,26,14,.95);color:#f6e3b8;font:500 13px/1.2 system-ui,sans-serif;box-shadow:0 10px 28px rgba(0,0,0,.4)}
      .menu.open{display:block}
      .menu button{all:unset;display:block;width:100%;box-sizing:border-box;padding:8px 10px;border-radius:8px;cursor:pointer}
      .menu button:hover,.menu button:focus-visible{background:rgba(246,227,184,.18)}
      .menu hr{border:0;border-top:1px solid rgba(246,227,184,.2);margin:4px 0}
      .cover{position:absolute;display:none;pointer-events:none;border-radius:8px}
      @media (prefers-reduced-motion:reduce){.bubble{transition:none}}
    </style>
    <div class="cover"></div><div class="bear"><canvas></canvas></div><div class="hit" role="img" aria-label="Teddy bear companion. Right-click for options."></div><div class="bubble"></div>
    <div class="menu" role="menu">
      <button data-m="feed" role="menuitem">\ud83c\udf4e Feed the bear</button><button data-m="trick" role="menuitem">\u2728 Do a funny trick</button><button data-m="nap" role="menuitem">\ud83d\ude34 Take a nap</button><hr>
      <button data-m="3d" role="menuitem">\ud83e\uddca Switch to 3D (Ctrl+Shift+3)</button><button data-m="settings" role="menuitem">\u2699 Settings</button><button data-m="hide" role="menuitem">\u00d7 Hide until reload</button></div>`;
    const wrap = sh.querySelector('.bear'), canvas = sh.querySelector('canvas'), ctx = canvas.getContext('2d'), hit = sh.querySelector('.hit');
    const bubble = sh.querySelector('.bubble'), menu = sh.querySelector('.menu'), cover = sh.querySelector('.cover');
    const pcv = document.createElement('canvas'); pcv.width = 512; pcv.height = 340; const pctx = pcv.getContext('2d');
    const rig = buildRig();

    // ---------- state ----------
    const B = { x: innerWidth - 190, y: innerHeight - 3, vy: 0, surf: 'floor', face: 1, drag: null, clipY: null, hopping: false, noPhys: false, peak: 0 };
    let act = 'stand', emo = 'normal', actStart = 0, eyeMode = 'normal', first = true, shown = false, raf = 0, lastDraw = 0, yaw = 0;
    let base = { act: 'sit', emo: 'normal', label: '', kind: 'idle' }, lastKind = 'idle', ovr = null, runner = null, pauseUntil = 0;
    const mouse = { x: innerWidth/2, y: innerHeight/2, t: 0 };
    let bubbleT = 0, headScr = [0,0], foodType = 'apple', parts = [], cryAcc = 0, sparkAcc = 0, panelSide = 1, canvasLeft = 0, canvasTop = 0;
    const cur = { ...D }, ctr = { erase: null };
    const nowS = () => performance.now()/1000;

    // ---------- page surfaces (chat bar) ----------
    let bar = null, edit = null, barT = -9;
    const visible = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight; };
    function findEditor() {
      let best = null, bt = -1;
      document.querySelectorAll('textarea,div[contenteditable="true"],[role="textbox"]').forEach(el => {
        if (!visible(el)) return; const r = el.getBoundingClientRect(); if (r.width < 150 || r.height < 14) return;
        if (r.top > bt) { bt = r.top; best = el; } });
      return best;
    }
    function barOf(ed) {
      const er = ed.getBoundingClientRect(); let best = er, el = ed.parentElement;
      for (let i = 0; i < 8 && el && el !== document.body; i++, el = el.parentElement) { const r = el.getBoundingClientRect(); if (r.width > Math.max(er.width*1.5, er.width + 180) || r.height > 300) break; best = r; }
      return { left: best.left, right: best.right, top: best.top, bottom: best.bottom, width: best.width };
    }
    function refreshBar() {
      const n = nowS(); if (n - barT < .5) return; barT = n;
      edit = findEditor(); bar = edit ? barOf(edit) : null;
      if (bar && (bar.top < 80 || bar.width < 200)) bar = null;
    }
    const floorY = () => innerHeight - 3;
    const barTop = () => bar ? bar.top + 2 : null;
    const editText = () => edit ? ((edit.value !== undefined ? edit.value : edit.innerText) || '').trim() : '';
    function bgColorOf(el) {
      for (let e = el; e && e !== document.documentElement; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; if (c && !/rgba\(\s*0,\s*0,\s*0,\s*0\s*\)|transparent/.test(c)) return c; }
      return getComputedStyle(document.body).backgroundColor || '#fff';
    }

    // ---------- speech bubble ----------
    function say(text, ms) { bubble.textContent = text; bubble.classList.add('on'); clearTimeout(bubbleT); bubbleT = setTimeout(() => bubble.classList.remove('on'), ms || 2200); }

    // ---------- actions ----------
    function setA(a, force) { if (a !== act || force) { act = a; actStart = nowS(); if (a === 'eat') foodType = pick(['apple','cookie','honey']); } }
    function setE(e) { emo = e; eyeMode = e; }
    const go = (x, o) => ({ k: 'goto', x, ...(o || {}) });
    const doA = (a, ms, o) => ({ k: 'do', act: a, ms, ...(o || {}) });
    const fn = f => ({ k: 'fn', f });
    const anim = (a, ms, u, o) => ({ k: 'anim', act: a, ms, u, ...(o || {}) });
    const hop = (to, x) => ({ k: 'hop', to, x });
    function toBar(x) {
      if (!bar) return [];
      const tx = clamp(x, bar.left + 40, bar.right - 40);
      return B.surf === 'bar' ? [go(tx)] : [go(tx), hop('bar', tx)];
    }
    const toFloor = x => B.surf === 'bar' ? [hop('floor', x)] : [go(x)];
    const floorX = (m) => (m || 90) + Math.random()*(innerWidth - 2*(m || 90));

    const BEH = {
      stroll: () => [...toFloor(B.x), go(floorX()), doA('stand', rnd(700,1600))],
      dance: () => [...toFloor(B.x), doA('dance', 5200, { emo: 'happy', say: '\u266a la la' })],
      wave: () => [doA('waveR', 2600, { emo: 'happy', say: 'hello!' })],
      sneeze: () => [doA('sneeze', 2400, { says: [[1.0, 'ACHOO!']] })],
      moon: () => [...toFloor(B.x), go(floorX(), { moon: true }), doA('stand', 500)],
      chase: () => [...toFloor(B.x), go(clamp(mouse.x, 60, innerWidth - 60), { run: true }), doA('waveR', 1800, { emo: 'happy', say: 'gotcha!' })],
      trip: () => [...toFloor(B.x), go(floorX()), fn(() => fall())],
      peek: () => { const side = Math.random() < .5 ? -1 : 1, ex = side > 0 ? innerWidth + 100*scale : -100*scale, ix = side > 0 ? innerWidth - 38*scale : 38*scale;
        return [...toFloor(B.x), go(ex, {}), anim('peek', 1100, p => { B.x = ex + (ix-ex)*p; B.face = -side; }, { noPhys: true, enter: () => { B.x = ex; } }),
          doA('peek', 2600, { emo: 'happy', say: 'peekaboo!', face: -side }), anim('walk', 900, p => { B.x = ix + (ex-ix)*p; B.face = side; })]; },
      sitBar: () => bar ? [...toBar(bar.left + 60 + Math.random()*Math.max(1, bar.width-120)), doA('sitbar', rnd(6000,10000), { says: [[1.5, pick(['just chilling','nice view from here','la la la'])]] })] : null,
      nap: () => bar ? [...toBar(bar.left + 80 + Math.random()*Math.max(1, bar.width-160)), doA('sleep', 9000, { emo: 'sleepy' })] : null,
      peekBar: () => { if (!bar) return null; const x = bar.left + 80 + Math.random()*Math.max(1, bar.width-160), by = () => barTop();
        return [...toFloor(B.x), go(clamp(x, 60, innerWidth-60)), fn(() => { B.x = x; B.surf = 'bar'; B.clipY = by(); B.y = by() + 190*scale; }),
          anim('stand', 900, p => { B.y = by() + (190 - 75*p)*scale; B.clipY = by(); }, { noPhys: true }),
          doA('peek', 2200, { emo: 'happy', say: 'boo!', noPhys: true }), anim('stand', 700, p => { B.y = by() + (115 + 75*p)*scale; }, { noPhys: true }),
          fn(() => { B.clipY = null; B.y = by(); })]; },
      erase: () => {
        if (!bar || !edit || !editText() || cfg().pranks === false) return null;
        const er = edit.getBoundingClientRect(), x0 = Math.max(er.left, 20), x1 = Math.min(er.right, innerWidth - 20), ty = () => clamp(er.bottom + 4, barTop() + 20, barTop() + 150);
        return [...toBar(x0 + 24), anim('stand', 650, p => { B.y = barTop() + (ty()-barTop())*p; }, { noPhys: true }),
          fn(() => { ctr.erase = { x0, x1, y: er.top - 4, h: Math.min(er.height, 130) + 8, color: bgColorOf(edit), w: 0, owner: runner }; B.face = 1; }),
          anim('erase', 2800, p => { B.x = x0 + 24 + (x1 - x0 - 48)*p; B.y = ty(); if (ctr.erase) ctr.erase.w = clamp(B.x + 34*scale - x0, 0, x1 - x0); B.face = 1; }, { noPhys: true }),
          doA('jump', 1900, { emo: 'happy', noPhys: true, says: [[0, 'all clean!'], [1.0, 'just kidding! \ud83d\ude1c']] }),
          fn(() => { if (ctr.erase) ctr.erase.fade = nowS(); }), anim('stand', 650, p => { B.y = ty() + (barTop() - ty())*p; }, { noPhys: true }), fn(() => { B.y = barTop(); })];
      }
    };
    function nextBehavior() {
      if (cfg().idleRandom === false) { const s = bar ? [...toBar(bar.left + bar.width*.8), { k: 'hold' }] : [go(innerWidth - 120), { k: 'hold' }]; setRunner({ steps: s, i: 0, st: null, quiet: true }); return; }
      const hasText = !!(bar && edit && editText()) && cfg().pranks !== false, chase = nowS() - mouse.t < 15;
      const opts = [['stroll',3],['dance',1.2],['wave',1.2],['sneeze',1],['moon',1],['peek',1.4],['trip',.6],['sitBar',bar?3:0],['nap',bar?1:0],['peekBar',bar?1.5:0],['erase',hasText?4:0],['chase',chase?3:0]];
      const tot = opts.reduce((a, o) => a + o[1], 0); let r = Math.random()*tot, name = 'stroll';
      for (const o of opts) { r -= o[1]; if (r <= 0) { name = o[0]; break; } }
      const steps = BEH[name]() || BEH.stroll(); setRunner({ steps, i: 0, st: null, name });
    }
    const workAct = () => { const a = base.act; return a === 'sit' || a === 'limit' ? 'sitbar' : a; };
    function goWork() {
      refreshBar(); const s = [];
      if (bar) { s.push(...toBar(B.surf === 'bar' ? B.x : bar.left + bar.width*.8)); } else s.push(...toFloor(B.x), go(innerWidth - 130));
      s.push({ k: 'hold' }); setRunner({ steps: s, i: 0, st: null, work: true });
    }

    function setRunner(r) { runner = r; B.noPhys = false; B.hopping = false; B.clipY = null; }
    // ---------- runner ----------
    function stepRunner(dt, t) {
      const r = runner; if (!r) return;
      const s = r.steps[r.i]; if (!s) { runner = null; pauseUntil = t + (r.work ? 0 : rnd(.8, 2.2)); return; }
      const next = () => { r.i++; r.st = null; };
      if (!r.st) {
        r.st = { t0: t }; B.noPhys = !!s.noPhys;
        if (s.k === 'goto') { setA(s.run ? 'run' : s.moon ? 'moonwalk' : 'walk'); B.face = Math.sign(s.x - B.x) || 1; setE('normal'); }
        else if (s.k === 'hop') { B.hopping = true; B.noPhys = true; r.st.x0 = B.x; r.st.y0 = B.y; r.st.x1 = s.x; r.st.y1 = s.to === 'bar' ? barTop() : floorY(); if (r.st.y1 == null) { next(); return; } setA('jump', true); B.face = Math.sign(s.x - B.x) || 1; }
        else if (s.k === 'do') { setA(s.act, true); setE(s.emo || 'normal'); if (s.face !== undefined) B.face = s.face; if (s.say) say(s.say, s.sayMs || 2400); r.st.says = (s.says || []).slice(); }
        else if (s.k === 'anim') { setA(s.act, true); setE(s.emo || 'normal'); if (s.enter) s.enter(); }
        else if (s.k === 'fn') { s.f(); next(); return; }
      }
      const el = t - r.st.t0;
      if (s.k === 'goto') {
        const v = (s.run ? 230 : 95)*scale*1.3, d = s.x - B.x, m = v*dt; if (Math.abs(d) <= m) { B.x = s.x; next(); } else B.x += Math.sign(d)*m;
        if (B.surf === 'bar' && bar) B.x = clamp(B.x, bar.left + 20, bar.right - 20);
      } else if (s.k === 'hop') {
        const u = clamp(el/.75, 0, 1), y1 = s.to === 'bar' ? barTop() : floorY(); B.x = r.st.x0 + (s.x - r.st.x0)*u; B.y = r.st.y0 + (y1 - r.st.y0)*u - 4*70*scale*u*(1-u);
        if (u >= 1) { B.y = y1; B.surf = s.to; B.hopping = false; B.noPhys = false; B.vy = 0; next(); }
      } else if (s.k === 'do') {
        r.st.says.forEach(q => { if (el >= q[0]) { say(q[1], 1800); q[0] = 1e9; } });
        if (el*1000 >= s.ms) next();
      } else if (s.k === 'anim') { const p = clamp(el*1000/s.ms, 0, 1); s.u(p); if (p >= 1) next(); }
      else if (s.k === 'hold') { setA(workAct()); setE(base.emo || 'normal'); }
    }

    // ---------- overrides (feed / fall / poke) ----------
    function override(a, e, ms, sayText) { ovr = { until: nowS() + ms/1000 }; setRunner(null); B.hopping = false; B.noPhys = false; setA(a, true); setE(e); if (sayText) say(sayText, 2000); api.activity(); }
    function feed() { override('eat', 'happy', 8400, 'yum!'); }
    function fall() { if (ovr && act === 'fall') return; if (B.surf === 'bar') B.surf = 'floor'; override('fall', 'sad', 4700, 'ouch!'); setTimeout(() => say('waaah!', 2200), 600); }
    function poke() { if (ovr || B.drag) return; override('waveR', 'happy', 2200, pick(['hi!','hehe','boop!','hello friend!'])); }

    // ---------- physics ----------
    function physics(dt) {
      if (B.drag || B.noPhys || B.hopping) return;
      const fy = floorY(), by = barTop(), onBar = B.surf === 'bar' && by != null && B.x >= bar.left - 10 && B.x <= bar.right + 10;
      if (B.surf === 'bar' && !onBar) B.surf = 'floor';
      const sy = B.surf === 'bar' ? by : fy;
      if (B.y < sy - 1) {
        const py = B.y; B.vy += 2600*dt; B.y += B.vy*dt; B.peak = Math.max(B.peak, B.vy);
        if (by != null && B.x >= bar.left && B.x <= bar.right && py <= by && B.y >= by) { B.y = by; B.surf = 'bar'; land(); }
        else if (B.y >= fy) { B.y = fy; B.surf = 'floor'; land(); }
      } else { B.y += (sy - B.y)*Math.min(1, dt*14); B.vy = 0; }
    }
    function land() { const hard = B.peak > 1300; B.vy = 0; B.peak = 0; if (hard) fall(); else if (!ovr) { setA('jump', true); } }
    function resetPos() { B.x = clamp(B.x, 30, innerWidth - 30); B.y = B.surf === 'bar' && bar ? barTop() : floorY(); }

    // ---------- pointer interaction ----------
    addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.t = nowS(); if (B.drag) { dragMove(e); } }, { passive: true });
    function dragMove(e) {
      const d = B.drag; if (!d) return;
      if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 5) { d.moved = true; hit.classList.add('drag'); runner = null; ovr = null; B.noPhys = false; B.hopping = false; B.clipY = null; setA('hang', true); setE('surprised'); }
      if (d.moved) { B.x = e.clientX - d.dx; B.y = e.clientY - d.dy; B.vy = 0; B.peak = 0; }
    }
    hit.addEventListener('pointerdown', e => {
      if (e.button !== 0) return; menu.classList.remove('open'); hit.setPointerCapture(e.pointerId);
      B.drag = { sx: e.clientX, sy: e.clientY, dx: e.clientX - B.x, dy: e.clientY - B.y, moved: false }; api.activity();
    });
    hit.addEventListener('pointermove', e => { if (B.drag) dragMove(e); });
    hit.addEventListener('pointerup', e => {
      const d = B.drag; B.drag = null; hit.classList.remove('drag'); if (!d) return;
      if (d.moved) { setE('normal'); B.surf = 'floor'; B.peak = 0; setA('jump', true); } else poke();
    });
    hit.addEventListener('dblclick', () => fall());
    hit.addEventListener('contextmenu', e => { e.preventDefault(); menu.style.left = clamp(e.clientX, 8, innerWidth - 210) + 'px'; menu.style.top = clamp(e.clientY, 8, innerHeight - 230) + 'px'; menu.classList.add('open'); });
    addEventListener('pointerdown', e => { if (!e.composedPath().includes(menu)) menu.classList.remove('open'); }, true);
    addEventListener('keydown', e => { if (e.key === 'Escape') menu.classList.remove('open'); }, true);
    menu.addEventListener('click', e => {
      const m = e.target.closest('button'); if (!m) return; menu.classList.remove('open');
      ({ feed, trick: () => { ovr = null; nextBehavior(); }, nap: () => { ovr = null; setRunner({ steps: BEH.nap() || [doA('sleep', 9000, { emo: 'sleepy' })], i: 0, st: null }); },
         '3d': () => api.set3D(), settings: () => api.openSettings(), hide: () => api.hideAll() })[m.dataset.m]();
    });

    // ---------- rendering ----------
    function resize() { scale = scaleNow(); dpr = Math.min(window.devicePixelRatio || 1, 2); canvas.width = Math.round(BW*scale*dpr); canvas.height = Math.round(BH*scale*dpr); canvas.style.width = BW*scale + 'px'; canvas.style.height = BH*scale + 'px'; resetPos(); }
    addEventListener('resize', () => { if (shown) resize(); });
    const P2 = w => [OX + w[0]*S, OY - w[1]*S];
    function ellipse(c, kind, cx, cy, rx, ry, ang) {
      const g = FILL[kind], r = Math.max(rx, ry), grad = c.createRadialGradient(cx - rx*.35, cy - ry*.4, r*.08, cx, cy, r*1.08);
      grad.addColorStop(0, g[0]); grad.addColorStop(.55, g[1]); grad.addColorStop(1, g[2]);
      c.beginPath(); c.ellipse(cx, cy, rx, ry, ang, 0, PI*2); c.fillStyle = grad; c.fill(); c.lineWidth = Math.max(2, S*.07); c.strokeStyle = kind === 'black' ? '#8a5f35' : OUT; c.stroke();
    }
    function collect(n, PR, Pt, out) {
      const R = mm(PR, rot(n.r[0], n.r[1], n.r[2])), o = mv(PR, n.p); n.R = R; n.t = [Pt[0]+o[0], Pt[1]+o[1], Pt[2]+o[2]];
      n.parts.forEach(pt => {
        const c0 = add3(n.t, mv(R, pt.p)), Rp = pt.r ? mm(R, rot(pt.r[0], pt.r[1], pt.r[2])) : R;
        const m0 = [Rp[0]*pt.s[0], Rp[1]*pt.s[1], Rp[2]*pt.s[2]], m1 = [Rp[3]*pt.s[0], Rp[4]*pt.s[1], Rp[5]*pt.s[2]];
        const sxx = (m0[0]**2+m0[1]**2+m0[2]**2)*S*S, syy = (m1[0]**2+m1[1]**2+m1[2]**2)*S*S, sxy = -(m0[0]*m1[0]+m0[1]*m1[1]+m0[2]*m1[2])*S*S;
        const mean = (sxx+syy)/2, df = Math.sqrt(((sxx-syy)/2)**2 + sxy*sxy), ang = .5*Math.atan2(2*sxy, sxx-syy), sp = P2(c0);
        out.push({ z: c0[2], f: c => ellipse(c, pt.kind, sp[0], sp[1], Math.sqrt(mean+df), Math.sqrt(Math.max(.01, mean-df)), ang) });
      });
      n.kids.forEach(k => collect(k, R, n.t, out));
    }
    const poly = (c, pts, fill, stroke, lw) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.lineWidth = lw || 2; c.strokeStyle = stroke; c.lineJoin = 'round'; c.stroke(); } };
    const line = (c, a, b, col, w, cap) => { c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineWidth = w; c.strokeStyle = col; c.lineCap = cap || 'round'; c.stroke(); };
    const spawn = (type, x, y, vx, vy, life, extra) => { if (parts.length < 120) parts.push({ type, x, y, vx, vy, life, max: life, ...(extra || {}) }); };
    const star = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 8; i++) { const rr = i%2 ? r*.28 : r, a = i*PI/4 - PI/2; c.lineTo(x + Math.cos(a)*rr, y + Math.sin(a)*rr); } c.closePath(); c.fill(); };

    function props(out, t, ta, dt) {
      const T = rig.torso, H = rig.head, AR = rig.AR, el = AR.el;
      const tl = (pos, r, l) => P2(T.w(add3(pos, mv(rot(r,0,0), l))));
      const hh = P2(H.t); headScr = hh;
      if (act === 'read') { const pos = [0,1.55,1.8], r = -.6, q = (x,y,z) => tl(pos, r, [x,y,z]);
        out.push({ z: 2.6, f: c => { poly(c, [q(-.6,-.05,-.44), q(.6,-.05,-.44), q(.6,-.05,.44), q(-.6,-.05,.44)], '#8a4b2d', '#5e3320', 2);
          poly(c, [q(-.56,0,-.38), q(0,0,-.38), q(0,0,.38), q(-.56,0,.38)], '#f8efd8', '#d9c9a6', 1.5); poly(c, [q(0,0,-.38), q(.56,0,-.38), q(.56,0,.38), q(0,0,.38)], '#f8efd8', '#d9c9a6', 1.5);
          for (let i = 0; i < 5; i++) { const z = -.28+i*.14; line(c, q(-.45,.01,z), q(-.08,.01,z), '#d6c49a', 1.5); line(c, q(.08,.01,z), q(.45,.01,z), '#d6c49a', 1.5); } } }); }
      if (act === 'note' || act === 'write') { const pos = [-.05,1.55,1.9], r = -.85, q = (x,y,z) => tl(pos, r, [x,y,z]);
        out.push({ z: 2.7, f: c => { poly(c, [q(-.46,0,-.58), q(.46,0,-.58), q(.46,0,.58), q(-.46,0,.58)], '#9a6a3a', '#5e4630', 2); poly(c, [q(-.38,.04,-.5), q(.38,.04,-.5), q(.38,.04,.5), q(-.38,.04,.5)], '#fffaf0', '#e5d8bd', 1.5);
          for (let i = 0; i < 6; i++) line(c, q(-.28,.05,-.3+i*.13), q(.28,.05,-.3+i*.13), '#cdbf9f', 1.3); } }); }
      if (act === 'note' || act === 'write' || act === 'draw') { const a = P2(el.w([0,-.64,0])), b = P2(el.w([0,-1.42,0])), e = P2(el.w([0,-1.5,0]));
        out.push({ z: 3, f: c => { line(c, a, b, '#f2c230', S*.11, 'butt'); line(c, b, e, '#5e4630', S*.1, 'butt'); } }); }
      if (act === 'search') { const a = P2(el.w([0,-.65,0])), b = P2(el.w([0,-1.34,0])), m = P2(el.w([0,-1.66,0]));
        out.push({ z: 3, f: c => { line(c, a, b, '#5e4630', S*.1); c.beginPath(); c.arc(m[0], m[1], S*.32, 0, PI*2); c.fillStyle = 'rgba(191,227,245,.45)'; c.fill(); c.lineWidth = S*.1; c.strokeStyle = '#b98448'; c.stroke(); } }); }
      if (act === 'erase') { const e0 = P2(el.w([0,-1.15,0])), e1 = P2(el.w([0,-1.6,0]));
        out.push({ z: 3, f: c => { line(c, e0, e1, '#f08aa4', S*.34, 'butt'); line(c, e1, [e1[0] + (e1[0]-e0[0])*.1, e1[1] + (e1[1]-e0[1])*.1], '#fff', S*.34, 'butt'); } });
        if (Math.random() < .5) spawn('dust', e1[0], e1[1], (Math.random()-.5)*50, -20 - Math.random()*30, .5); }
      if (act === 'imagine') { const tip = P2(el.w([0,-1.6,0])), a = P2(el.w([0,-.7,0]));
        out.push({ z: 3, f: c => { line(c, a, tip, '#5e4630', S*.09); star(c, tip[0], tip[1], S*(.5 + .12*sin(t*9)), '#fff2a8'); } });
        sparkAcc += dt*22; while (sparkAcc >= 1) { sparkAcc -= 1; const px = panelSide > 0 ? BW - 66 : 66; spawn('spark', tip[0], tip[1], (px - tip[0])*1.1, (54 - tip[1])*1.1, .9, { r: 5 + Math.random()*5 }); } }
      if (act === 'observe' && H.R[8] > .1) { const pts = [-.3,.3].map(x => P2(H.w([x,-.08,1.75])));
        out.push({ z: H.t[2]+1.9, f: c => { line(c, pts[0], pts[1], '#1d1a17', S*.16); pts.forEach(p => { c.beginPath(); c.arc(p[0], p[1], S*.3, 0, PI*2); c.fillStyle = '#1d1a17'; c.fill(); c.beginPath(); c.arc(p[0], p[1], S*.2, 0, PI*2); c.fillStyle = '#9fd0ea'; c.fill(); }); } }); }
      if (act === 'eat') { const ec = ta%8.4;
        if (ec < 6.2) { const bites = clamp(Math.floor((ec-1)/1.25), 0, 4), sz = 1.7*Math.max(.3, 1 - .17*bites), pp = P2(T.w([0, 2.3 + (ec < 1 ? Math.pow(1-ec,2)*4.5 : 0), 1.7]));
          if (bites > 0 && bites !== props.lb) { for (let i = 0; i < 6; i++) spawn('crumb', pp[0], pp[1], (Math.random()-.5)*90, -30-Math.random()*40, .8); } props.lb = bites;
          out.push({ z: 3.2, f: c => { if (foodType === 'apple') { c.fillStyle = '#d9382e'; c.beginPath(); c.arc(pp[0], pp[1], S*.34*sz, 0, PI*2); c.fill(); c.lineWidth = 2; c.strokeStyle = '#8f1f18'; c.stroke(); c.fillStyle = '#4f9a3a'; c.fillRect(pp[0]-1, pp[1]-S*.45*sz, 3, S*.15*sz); }
            else if (foodType === 'cookie') { c.fillStyle = '#d9a45e'; c.beginPath(); c.arc(pp[0], pp[1], S*.38*sz, 0, PI*2); c.fill(); c.lineWidth = 2; c.strokeStyle = '#9a6a2a'; c.stroke(); c.fillStyle = '#4a2c18'; [[-.15,-.1],[.12,.05],[-.02,.2],[.2,-.2]].forEach(([x,y]) => { c.beginPath(); c.arc(pp[0]+x*S*sz, pp[1]+y*S*sz, S*.05*sz, 0, PI*2); c.fill(); }); }
            else { c.fillStyle = '#f0a820'; c.fillRect(pp[0]-S*.27*sz, pp[1]-S*.2*sz, S*.54*sz, S*.42*sz); c.fillStyle = '#8a5a2a'; c.fillRect(pp[0]-S*.3*sz, pp[1]-S*.28*sz, S*.6*sz, S*.1*sz); c.fillStyle = '#fff3d0'; c.fillRect(pp[0]-S*.12*sz, pp[1]-S*.08*sz, S*.24*sz, S*.16*sz); } } }); }
        else if (ec < 8.3 && Math.random() < .12) spawn('heart', hh[0] + (Math.random()-.5)*60, hh[1] - 30, (Math.random()-.5)*20, -45, 1.3);
      }
      if (act === 'fall' && ta > .35 && ta < 3.95) { cryAcc += dt*45; const ex = [H.R[0], H.R[3], H.R[6]], ey = [H.R[1], H.R[4], H.R[7]];
        while (cryAcc >= 1) { cryAcc -= 1; [-1,1].forEach(sd => { const e = P2(H.w([sd*.5,-.12,1.35])), sp = (60 + Math.random()*110)*sd; spawn('tear', e[0], e[1], sp, -60 - Math.random()*110, .9 + Math.random()*.4); }); } }
      if (act === 'fall' && ta > .35 && ta < 3.4) out.push({ z: 9, f: c => { for (let i = 0; i < 3; i++) { const a = t*4 + i*2.09; star(c, hh[0] + Math.cos(a)*S*1.3, hh[1] - S*1.9 + sin(a)*S*.3, S*.28, '#ffd84a'); } } });
      if (act === 'sleep') out.push({ z: 9, f: c => { c.textAlign = 'center'; c.textBaseline = 'middle'; for (let i = 0; i < 3; i++) { const u = (t*.4 + i/3)%1, x = hh[0] + S*1.8 + u*S*1.4, y = hh[1] - S*.4 - u*S*2.4; c.globalAlpha = (u < .15 ? u/.15 : 1 - (u-.15)/.85)*.95;
          c.font = 'italic 900 ' + Math.round(S*(.7 + u*.9)) + 'px system-ui,Arial,sans-serif'; c.lineWidth = 5; c.strokeStyle = '#fff'; c.strokeText('Z', x, y); c.fillStyle = '#6a7dff'; c.fillText('Z', x, y); } c.globalAlpha = 1; } });
      if (act === 'think') out.push({ z: 9, f: c => { const bx = hh[0] + S*2.3*panelSide, by = hh[1] - S*1.7 + sin(t*2)*3, cl = [[-22,6,20],[0,-6,24],[24,2,19],[8,16,19],[-14,18,15],[-38*panelSide,36,6],[-48*panelSide,50,4]];
        c.lineWidth = 6; c.strokeStyle = OUT; cl.forEach(([x,y,r]) => { c.beginPath(); c.arc(bx+x, by+y, r, 0, PI*2); c.stroke(); }); c.fillStyle = '#fff8e8'; cl.forEach(([x,y,r]) => { c.beginPath(); c.arc(bx+x, by+y, r, 0, PI*2); c.fill(); });
        c.fillStyle = '#8a5f35'; c.font = 'bold 30px system-ui,sans-serif'; c.textAlign = 'center'; c.fillText('?', bx+2, by+14); c.textAlign = 'start'; } });
      if (act !== 'observe' && H.R[8] > .15) { const m = eyeMode, blink = (t%4.2) > 4.05 ? .1 : 1, col = m === 'love' ? '#ff9ab8' : '#f6e3b8', ex = [H.R[0], H.R[3], H.R[6]], ey = [H.R[1], H.R[4], H.R[7]];
        out.push({ z: H.t[2]+1.5, f: c => [-1,1].forEach(sd => { const ct = H.w([sd*.42,.05,1.45]), pts = [], ring = m === 'surprised', fy = (m === 'angry' ? .3 : m === 'sleepy' ? .15 : 1)*blink, tilt = m === 'sad' ? -sd*.4 : m === 'angry' ? sd*.5 : 0, up = m === 'happy' || m === 'love';
          for (let i = 0; i <= 20; i++) { const th = ring ? i/20*PI*2 : (up ? 0 : PI) + i/20*PI, rr = ring ? .22 : .17, lx = rr*cos(th), ly = rr*sin(th)*(ring ? blink : fy), x2 = lx*cos(tilt)-ly*sin(tilt), y2 = lx*sin(tilt)+ly*cos(tilt);
            pts.push(P2([ct[0]+ex[0]*x2+ey[0]*y2, ct[1]+ex[1]*x2+ey[1]*y2, 0])); }
          c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.lineWidth = S*.095; c.lineCap = 'round'; c.strokeStyle = col; c.stroke(); }) }); }
    }

    function drawParts(c, dt) {
      parts = parts.filter(q => { q.life -= dt; if (q.life <= 0) return false; q.x += q.vx*dt; q.y += q.vy*dt; if (q.type === 'tear' || q.type === 'crumb') q.vy += 380*dt; if (q.type === 'dust') q.vy += 40*dt; return true; });
      parts.forEach(q => { const u = q.life/q.max;
        if (q.type === 'tear') { c.fillStyle = 'rgba(110,190,255,.95)'; c.beginPath(); c.arc(q.x, q.y, 3.4*Math.min(1, u*2.5), 0, PI*2); c.fill(); }
        else if (q.type === 'crumb') { c.fillStyle = '#d9a45e'; c.fillRect(q.x, q.y, 3, 3); }
        else if (q.type === 'dust') { c.fillStyle = 'rgba(120,110,100,' + u*.7 + ')'; c.beginPath(); c.arc(q.x, q.y, 2.5, 0, PI*2); c.fill(); }
        else if (q.type === 'spark') star(c, q.x, q.y, q.r*sin((1-u)*PI), 'rgba(255,230,140,' + sin((1-u)*PI) + ')');
        else if (q.type === 'heart') { c.globalAlpha = Math.min(1, u*2); c.fillStyle = '#ff6f9c'; c.beginPath(); c.moveTo(q.x, q.y+6); c.bezierCurveTo(q.x-12, q.y-4, q.x-5, q.y-12, q.x, q.y-5); c.bezierCurveTo(q.x+5, q.y-12, q.x+12, q.y-4, q.x, q.y+6); c.fill(); c.globalAlpha = 1; } });
    }

    function frame(now) {
      raf = requestAnimationFrame(frame);
      if (document.hidden || now - lastDraw < 32) return;
      const dt = Math.min(.05, (now - lastDraw)/1000 || .016); lastDraw = now; const t = now/1000, ta = t - actStart;
      refreshBar();
      // state from the page detector
      if (base.kind !== lastKind) { lastKind = base.kind; if (!ovr && !B.drag) { runner = null; B.noPhys = false; B.hopping = false; B.clipY = null; ctr.erase = null; } }
      if (ovr && t > ovr.until) { ovr = null; runner = null; setA(workAct() === 'sitbar' ? 'stand' : 'stand', true); setE('normal'); }
      if (!ovr && !B.drag) {
        if (!runner && t > pauseUntil) { if (base.kind === 'idle') nextBehavior(); else goWork(); }
        stepRunner(dt, t);
        if (!runner && t <= pauseUntil && base.kind === 'idle' && !ovr) { if (SITT.has(act) && B.surf !== 'bar') setA('stand'); else if (act === 'dance' || act === 'walk' || act === 'run' || act === 'moonwalk') setA('stand'); }
      }
      physics(dt);
      // pose
      panelSide = B.x < innerWidth/2 ? 1 : -1;
      const tg = pose(act, emo, t, ta), kk = 1 - Math.exp(-dt*(act === 'run' ? 22 : 12));
      for (const k in cur) cur[k] = first ? tg[k] : cur[k] + (tg[k]-cur[k])*kk; first = false;
      const ty = (act === 'walk' || act === 'run' || act === 'erase') ? B.face*(act === 'erase' ? .55 : 1.15) : act === 'peek' ? B.face*.5 : 0;
      yaw += (ty - yaw)*(1 - Math.exp(-dt*10));
      const { root, hips, torso, head, AL, AR, LL, LR } = rig, lk = (act === 'sleep' || act === 'fall' || act === 'eat' || act === 'hang') ? 0 : 1;
      root.p = [-cur.lie*2.9*(yaw ? 0 : 1), cur.lie*1.24, 0]; root.r = [0, yaw, -cur.lie*1.5]; hips.p[1] = cur.hipsY - .52 + cur.jumpY; torso.r[0] = cur.torsoX;
      const lx = clamp((mouse.x - B.x)/500, -1, 1), ly = clamp((mouse.y - (B.y - 100*scale))/500, -1, 1);
      head.r = [cur.hdX + ly*.2*lk, cur.hdY + lx*.45*lk*(Math.abs(yaw) > .3 ? .3 : 1), cur.hdZ];
      LL.hp.r[0] = cur.lhX; LL.kn.r[0] = cur.lkX; LR.hp.r[0] = cur.rhX; LR.kn.r[0] = cur.rkX;
      AL.sh.r = [cur.lsX, 0, cur.lsZ]; AL.el.r = [cur.leX, 0, cur.leZ]; AR.sh.r = [cur.rsX, 0, cur.rsZ]; AR.el.r = [cur.reX, 0, cur.reZ];
      // place canvas + hit box
      canvasLeft = B.x - OX*scale; canvasTop = B.y - OY*scale; wrap.style.transform = `translate(${canvasLeft}px,${canvasTop}px)`;
      wrap.style.clipPath = B.clipY != null ? `inset(0 0 ${Math.max(0, canvasTop + BH*scale - B.clipY)}px 0)` : '';
      const lying = cur.lie > .5; hit.style.width = (lying ? 190 : 100)*scale + 'px'; hit.style.height = (lying ? 80 : 175)*scale + 'px';
      hit.style.transform = `translate(${B.x - (lying ? 95 : 50)*scale}px,${B.y - (lying ? 75 : 172)*scale}px)`; hit.style.display = B.clipY != null ? 'none' : '';
      // draw
      const c = ctx; c.setTransform(dpr*scale, 0, 0, dpr*scale, 0, 0); c.clearRect(0, 0, BW, BH);
      if (B.clipY == null && B.surf === 'floor') { c.fillStyle = 'rgba(0,0,0,.16)'; c.beginPath(); c.ellipse(OX, OY + 1, S*1.8*(1 - Math.min(.5, cur.jumpY*.15)), S*.26, 0, 0, PI*2); c.fill(); }
      if (PANEL.has(act) && B.clipY == null) { if (t - (frame.lp || 0) > .08) { frame.lp = t; drawPanel(pctx, act, ta); } c.globalAlpha = .96; c.drawImage(pcv, panelSide > 0 ? BW - 126 : 6, 12, 120, 80); c.globalAlpha = 1; }
      const out = []; collect(root, [1,0,0,0,1,0,0,0,1], [0,0,0], out); props(out, t, ta, dt); out.sort((a, b) => a.z - b.z); out.forEach(o => o.f(c)); drawParts(c, dt);
      // fake "erase" cover over the user's text (visual only: the real text is never touched)
      const e = ctr.erase; if (e && !e.fade && e.owner !== runner) e.fade = t;
      if (e) { const fade = e.fade ? clamp(1 - (t - e.fade)/.7, 0, 1) : 1; if (fade <= 0) { ctr.erase = null; cover.style.display = 'none'; } else { cover.style.display = 'block'; cover.style.cssText += `;left:${e.x0}px;top:${e.y}px;width:${e.w}px;height:${e.h}px;background:${e.color};opacity:${fade}`; } } else cover.style.display = 'none';
      // speech bubble follows the head
      bubble.style.transform = `translate(${canvasLeft + headScr[0]*scale}px,${canvasTop + headScr[1]*scale - 2.4*S*scale - 12}px) translate(-50%,-100%)`;
    }

    return {
      show() { if (shown) return; shown = true; (document.body || document.documentElement).appendChild(host); host.style.display = ''; resize(); resetPos(); first = true; lastDraw = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); },
      hide() { shown = false; cancelAnimationFrame(raf); host.style.display = 'none'; ctr.erase = null; setRunner(null); ovr = null; cover.style.display = 'none'; menu.classList.remove('open'); },
      resize() { if (shown) resize(); },
      setBase(o) { Object.assign(base, o); },
      feed, fall, poke, trick() { ovr = null; nextBehavior(); }, beh(n) { ovr = null; const st = BEH[n] && BEH[n](); if (st) setRunner({ steps: st, i: 0, st: null, name: n }); return !!st; }, isShown: () => shown
    };
  }
  window.__bear2D = { create };
})();
