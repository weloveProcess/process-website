/* 내가 감독이라면 — 경기 화면(캔버스).
   주요 장면(골 · 선방 · 골대)만 «실제 속도»로 보여 준다: 운동장은 105×68m, 선수는 가속 · 감속하며 뛰고(최고 약 8m/s),
   공은 굴러가며 느려지고 뜬 공은 포물선을 그린다. 카메라는 공을 따라간다. 장면 사이에는 한 팀이 뒤에서 공을 돌린다.
   결과(골 · 슛)는 engine.js 가 정하고, 여기는 그 장면을 그려 보일 뿐이다.
   좌표(m): x 0~68 · y 0~105(0 = 상대 골라인 · 105 = 우리 골라인). 팀 기준(%) 좌표는 제 골문이 100. */
(function (root, f) { if (typeof module === 'object' && module.exports) module.exports = f(); else root.MGPitch = f(); })(this, function () {
  var FW = 68, FL = 105, CW = 160, CH = 100, GX = 34, GOAL = 3.66;
  var cv = null, ctx = null, raf = 0, last = 0, T = 0, paused = false, speed = 1, fin = false;
  var P = [], ball = null, queue = [], mode = 'idle', clip = null, fade = 0, fadeTo = null, pops = [], cam = { l: 52, f: 150, pan: 0 }, idle = null, net = 0, trail = [];
  var rec = [], rp = null;
  var stick = { x: 0, y: 0 }, pad = null, bot = false, keys = {}, PLAYT = 22;
  /* tm[0] 우리 · tm[1] 상대: block 수비 블록 높이 · long 긴 패스 · lane 공격 폭 · roles 자리별 역할 */
  var cfg = { poss: .5, colUs: '#d11a2d', colOp: '#f1f3f7', tm: [tmDef(), tmDef()] };
  function tmDef() { return { block: 'mid', cp: false, counter: false, long: false, lane: 'wide', roles: [], line: 0 }; }
  var EMIN = { high: 30, mid: 44, low: 58 };
  function rnd() { return Math.random(); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function hyp(x, y) { return Math.sqrt(x * x + y * y); }
  function dist(a, b) { return hyp(a.x - b.x, a.y - b.y); }
  /* 팀 기준 % → 운동장 m */
  function W(t, px, py) { return t ? { x: (100 - px) * .68, y: (100 - py) * 1.05 } : { x: px * .68, y: py * 1.05 }; }
  function fr(t, p) { return t ? { x: 100 - p.x / .68, y: 100 - p.y / 1.05 } : { x: p.x / .68, y: p.y / 1.05 }; }
  function team(t) { return P.filter(function (p) { return p.team === t; }); }
  function gk(t) { return team(t)[0]; }
  function byRole(t, roles, side, not) {
    var c = team(t).filter(function (p) { return roles.indexOf(p.role) >= 0 && (!not || not.indexOf(p) < 0); });
    if (!c.length) c = team(t).filter(function (p) { return !p.gk && (!not || not.indexOf(p) < 0); });
    if (side) { var s = c.filter(function (p) { return (p.hx - 50) * side > 0; }); if (s.length) c = s; }
    c.sort(function (a, b) { return roles.indexOf(a.role) - roles.indexOf(b.role); });
    var r0 = c[0].role; c = c.filter(function (p) { return p.role === r0; });
    return c[Math.floor(rnd() * c.length)];
  }

  function mount(host, o) {
    stop(); if (!host) return;
    cv = document.createElement('canvas'); cv.className = 'pitchcv'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', '경기 화면');
    host.innerHTML = ''; host.appendChild(cv);
    cv.addEventListener('click', function () { if (mode === 'replay' && !fadeTo) { fadeTo = function () { rp = null; startIdle(false); }; } else if (mode === 'clip' && !(clip && clip.play) && !fadeTo && fade <= 0) { pops = []; clip.skip = true; cut(); } });
    /* 직접 플레이: 화면을 끌면 그 방향으로 몬다. 버튼으로 패스 · 슛 */
    var o0 = null;
    cv.style.touchAction = 'none';
    cv.addEventListener('pointerdown', function (ev) { if (!playing()) return; o0 = { x: ev.clientX, y: ev.clientY, id: ev.pointerId }; try { cv.setPointerCapture(ev.pointerId); } catch (x) { o0.cap = 0; } ev.preventDefault(); });
    cv.addEventListener('pointermove', function (ev) { if (!o0 || ev.pointerId !== o0.id) return; var dx = ev.clientX - o0.x, dy = ev.clientY - o0.y, d = hyp(dx, dy); if (d < 8) { stick.x = stick.y = 0; return; } var k = Math.min(1, d / 34) / d; stick.x = dx * k; stick.y = dy * k; });
    function up(ev) { if (o0 && ev.pointerId === o0.id) { o0 = null; stick.x = stick.y = 0; } }
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    pad = document.createElement('div'); pad.className = 'playpad'; pad.hidden = true;
    pad.innerHTML = '<button type="button" class="pp pass" data-pp="pass">패스</button><button type="button" class="pp shoot" data-pp="shoot">슛</button>';
    host.appendChild(pad);
    pad.addEventListener('pointerdown', function (ev) { var b = ev.target.closest('[data-pp]'); if (!b) return; ev.preventDefault(); act(b.getAttribute('data-pp')); });
    if (!window.__mgKeys) { window.__mgKeys = 1;
      window.addEventListener('keydown', function (ev) { if (!playing()) return; var k = ev.key.toLowerCase(); keys[k] = 1; if (k === 'x' || k === 's') act('pass'); else if (k === ' ' || k === 'd' || k === 'z') { act('shoot'); ev.preventDefault(); } else if (k.indexOf('arrow') === 0) ev.preventDefault(); });
      window.addEventListener('keyup', function (ev) { keys[ev.key.toLowerCase()] = 0; }); }
    var dpr = Math.min(3, window.devicePixelRatio || 1), w = Math.min(host.clientWidth || 320, 560);
    cv.style.width = w + 'px'; cv.style.height = Math.round(w * CH / CW) + 'px'; cv.width = Math.round(w * dpr); cv.height = Math.round(w * CH / CW * dpr);
    ctx = cv.getContext('2d');
    if (o.colUs) cfg.colUs = o.colUs;
    P = []; pops = []; queue = []; clip = null; T = 0; fin = false; paused = false; fade = 0; fadeTo = null; net = 0;
    [o.us, o.op].forEach(function (slots, t) {
      slots.forEach(function (s, i) {
        P.push({ team: t, i: i, role: s[0], gk: s[0] === 'GK', name: (o.names && !t && o.names[i]) || '', hx: s[1], hy: s[2], x: 0, y: 0, vx: 0, vy: 0, face: t ? 1.57 : -1.57, step: rnd() * 6, job: null, ctrl: 0, ph: rnd() * 6.3 });
      });
    });
    ball = { x: 34, y: 52.5, z: 0, vx: 0, vy: 0, vz: 0, own: null, to: null, team: 0, shot: null };
    startIdle(true);
    last = 0; raf = requestAnimationFrame(loop);
  }
  function stop() { if (clip && clip.play && clip.e.done) { var d9 = clip.e.done; clip.play = false; try { d9('lost'); } catch (x) { } } if (raf) cancelAnimationFrame(raf); raf = 0; cv = null; ctx = null; P = []; queue = []; clip = null; }
  function names(a) { team(0).forEach(function (p, i) { p.name = a[i] || ''; }); }
  function flow(o) { for (var k in o) { if (k === 'us' || k === 'op') { var d = cfg.tm[k === 'us' ? 0 : 1]; for (var j in o[k]) d[j] = o[k][j]; } else cfg[k] = o[k]; } }
  function busy() { return !!cv && (queue.length > 0 || mode === 'clip' || mode === 'replay' || !!fadeTo); }
  function event(e) { if (cv) queue.push(e); }
  function pop(text, big, col) { pops.push({ text: text, t: 0, big: big, col: col || '#fff' }); }

  /* ───────── 자리 잡기 ─────────
     공을 가졌을 때: 빌드업(센터백이 벌리고 풀백이 오른다) → 전진(다섯 레인) → 마무리(앞선이 최종 라인, 뒤에 남는 수비)
     공이 없을 때: 세 줄이 간격을 좁힌 블록이 공 쪽으로 쏠린다 */
  function shape(t, bw, has) {
    var o = cfg.tm[t], b = fr(t, bw), mates = team(t), opps = team(1 - t), out = {};
    var lastDef = 100; opps.forEach(function (q) { if (!q.gk) lastDef = Math.min(lastDef, fr(t, q).y); });
    var ph = b.y > 62 ? 0 : b.y > 38 ? 1 : 2, nCB = mates.filter(function (p) { return p.role === 'CB'; }).length;
    var wideW = {}; mates.forEach(function (p) { if (p.role === 'W' && o.roles[p.i] !== 'in') wideW[p.hx < 50 ? -1 : 1] = 1; });
    var E = EMIN[o.block] + o.line, Fm = clamp(b.y + 7, E, 80), Fd = Fm + 11; if (b.y > 74) { Fd = Math.min(93, Math.max(Fd, b.y + 5)); Fm = Fd - 8; } var Ff = Fm - 12;
    var lw = o.lane === 'center' ? .82 : o.lane === 'half' ? .92 : 1;
    mates.forEach(function (p) {
      var x, y, r = p.role, k = o.roles[p.i], sd = p.hx < 50 ? -1 : 1;
      if (p.gk) { var gy = has ? (b.y < 55 ? 88 : 94) : 100 - clamp((100 - b.y) * .13, 1.2, 6); x = 50 + (b.x - 50) * (has ? .1 : .16); y = gy; }
      else if (has) {
        if (r === 'CB') { y = clamp(b.y + [12, 17, 22][ph], 50, 87); x = 50 + (p.hx - 50) * (ph === 0 ? (nCB > 2 ? 1.25 : 1.5) : 1.05); }
        else if (r === 'FB') {
          if (k === 'def') { y = clamp(b.y + 8, 45, 84); x = 50 + sd * 38; }
          else if (k === 'inv') { y = clamp(b.y + 5, 40, 78); x = 50 + sd * 16; }
          else { y = b.y + [1, -7, -3][ph]; x = 50 + sd * (wideW[sd] && ph ? 30 : 43); }
        }
        else if (r === 'DM') { y = clamp(b.y + (k === 'reg' ? 5 : 9), 42, 80); x = 50 + (p.hx - 50) * .8 + (b.x - 50) * .25; }
        else if (r === 'CM') { y = ph === 2 ? (k === 'b2b' ? 15 : Math.max(b.y + 4, 23)) : b.y - 5; if (k === 'hold') y += 6; x = 50 + sd * 20 * lw + (b.x - 50) * .2; }
        else if (r === 'AM') { y = k === 'shadow' ? lastDef + 1.5 : Math.max(lastDef + 3, b.y - 11); x = 50 + (p.hx - 50) * .6 + (b.x - 50) * .35; }
        else if (r === 'W') { x = 50 + sd * (k === 'in' ? 22 : 43 * lw); y = Math.max(lastDef + 1, b.y - 16); }
        else { y = k === 'drop' ? Math.max(lastDef + 5, b.y - 9) : Math.max(lastDef + .8, b.y - 30); x = 50 + (p.hx - 50) * .8 + (b.x - 50) * .2; }
        y = clamp(y, Math.max(5, lastDef + .8), 92);
      } else {
        y = r === 'CB' ? Fd : r === 'FB' ? Fd - 1 : r === 'DM' ? Fm + 4 : r === 'AM' ? Fm - 6 : r === 'ST' ? Ff : Fm;
        x = 50 + (p.hx - 50) * .62 + (b.x - 50) * (r === 'ST' ? .3 : .5);
      }
      out[p.i] = W(t, clamp(x, 3, 97), clamp(y, 1.5, 98.5));
    });
    return out;
  }
  /* 지금 공 위치에 맞는 자리로 바로 세운다(장면을 자를 때) */
  function place(t, bw, has) { var s = shape(t, bw, has); team(t).forEach(function (p) { var q = s[p.i]; p.x = q.x + (p.gk ? 0 : (rnd() - .5) * 2); p.y = q.y + (p.gk ? 0 : (rnd() - .5) * 2); p.vx = p.vy = 0; p.job = null; p.ctrl = 0; }); }
  function give(p) { if (p.job && p.job.recv) p.job = null; ball.own = p; ball.team = p.team; ball.to = null; ball.z = 0; ball.vz = 0; p.ctrl = .32; }

  /* ───────── 공 ───────── */
  function kick(p, tx, ty, kind, v) {
    var dx = tx - ball.x, dy = ty - ball.y, d = Math.max(.5, hyp(dx, dy)), tf;
    ball.own = null; ball.last = p; p.kickT = .28;
    if (kind === 'lob') { tf = clamp(d / 19, .75, 2.3); ball.vx = dx / tf; ball.vy = dy / tf; ball.vz = 4.9 * tf; ball.z = .05; }
    else { var v0 = v || Math.max(clamp(9 + d * .5, 10, 24), .55 * d * 1.75); ball.vx = dx / d * v0; ball.vy = dy / d * v0; ball.vz = kind === 'shot' ? 2.2 + rnd() * 2 : 0; ball.z = 0; tf = -Math.log(Math.max(.05, 1 - .55 * d / v0)) / .55; }
    ball.eta = T + tf;
    return tf;
  }
  function ballStep(dt) {
    var o = ball.own;
    if (o) { var a = o.face; ball.x = o.x + Math.cos(a) * .85; ball.y = o.y + Math.sin(a) * .85; ball.z = 0; ball.vx = o.vx; ball.vy = o.vy; return; }
    ball.x += ball.vx * dt; ball.y += ball.vy * dt;
    if (ball.z > 0 || ball.vz > 0) { ball.vz -= 9.8 * dt; ball.z += ball.vz * dt; if (ball.z <= 0) { ball.z = 0; if (ball.vz < -2) { ball.vz = -ball.vz * .38; ball.vx *= .72; ball.vy *= .72; } else ball.vz = 0; } }
    else { var k = Math.exp(-.55 * dt); ball.vx *= k; ball.vy *= k; }
    var s = ball.shot;
    if (s && s.done && s.res === 'goal') { ball.y = s.team ? Math.min(ball.y, 106.7) : Math.max(ball.y, -1.7); ball.x = clamp(ball.x, GX - GOAL + .3, GX + GOAL - .3); }   /* 골망에 걸린다 */
    if (s && !s.done) shotStep(s);
    else if (ball.to && ((dist(ball.to, ball) < 1.6 && ball.z < 2.4) || (T > ball.eta + .3 && dist(ball.to, ball) < 7))) {
      if (dist(ball.to, ball) > 1.6) { ball.x = ball.to.x; ball.y = ball.to.y; ball.z = Math.min(ball.z, 2); } if (ball.first) { var f = ball.first; ball.first = null; ball.own = null; ball.to = null; f(); } else give(ball.to); }
  }

  /* ───────── 선수 ───────── */
  function goTo(p, x, y, sp) { p.tx = x; p.ty = y; p.ts = sp; }
  function think(dt) {
    var carrier = ball.own, focus = carrier || ball.to || ball, at = ball.team, df = 1 - at;
    var sa = shape(at, ball, true), sd = shape(df, ball, false);
    P.forEach(function (p) {
      var j = p.job, s = (p.team === at ? sa : sd)[p.i];
      if (j && j.after > 0) { j.after -= dt; j = null; }
      if (j && j.go) { goTo(p, j.go.x, j.go.y, j.sp || 6.5); return; }
      if (j && j.recv) { var bd = dist(p, ball); if (bd < 5 && ball.z < 2.5) goTo(p, ball.x + ball.vx * .2, ball.y + ball.vy * .2, 7.6); else goTo(p, j.recv.x, j.recv.y, j.sp || 7.4); return; }
      if (j && j.dive) { goTo(p, j.dive.x, j.dive.y, j.sp); return; }
      var d = dist(p, s); goTo(p, s.x + Math.sin(T * .5 + p.ph) * .5, s.y + Math.cos(T * .4 + p.ph) * .5, d > 15 ? 6.8 : d > 5 ? 4.6 : 2.6);
    });
    if (carrier && !carrier.job && !carrier.gk) { var g = carrier.team ? 1 : -1; if (clip && clip.play && !carrier.team) { var dd0 = dir(); goTo(carrier, clamp(carrier.x + dd0.x * 8, .5, FW - .5), clamp(carrier.y + dd0.y * 8, .5, FL - .5), dd0.m ? 3 + 4.3 * dd0.m : 0); } else goTo(carrier, carrier.x, carrier.y + g * 4, mode === 'idle' ? 1.6 : 3); }
    /* 수비: 가장 가까운 선수가 공을 막아서고(덤비지 않는다), 둘째가 뒤를 받치고, 나머지는 박스로 들어오는 공격수를 골문 쪽에서 붙는다 */
    var D = team(df).filter(function (p) { return !p.gk && !p.job; }), goal = { x: GX, y: df ? 0 : FL };
    if (!D.length) return;
    var hot = mode === 'clip' || (cfg.tm[df].block === 'high');
    D.sort(function (a, b) { return dist(a, focus) - dist(b, focus); });
    var gd = hyp(goal.x - focus.x, goal.y - focus.y) || 1, ux = (goal.x - focus.x) / gd, uy = (goal.y - focus.y) / gd, first = D[0], d1 = dist(first, focus);
    if (hot || d1 < 9) { var pl0 = clip && clip.play && !clip.over, gap = pl0 ? (d1 > 4 ? 1.6 : .85) : mode === 'clip' ? (d1 > 5 ? 1.4 : 2.3) : 4.5; goTo(first, focus.x + ux * gap, focus.y + uy * gap, d1 > 5 ? (pl0 ? 6.6 : 7.3) : pl0 ? 4.9 : 4.2); }
    if (mode === 'clip' && D[1]) goTo(D[1], focus.x + ux * 7 + (GX - focus.x) * .08, focus.y + uy * 7, 6.4);
    if (mode === 'clip') for (var n3 = 2; n3 < 4 && n3 < D.length; n3++) if (dist(D[n3], focus) < 8) goTo(D[n3], focus.x + ux * 4 - uy * (n3 === 2 ? 3.2 : -3.2), focus.y + uy * 4 + ux * (n3 === 2 ? 3.2 : -3.2), 5.8);
    var taken = {};
    team(at).forEach(function (a) {
      if (a.gk || a === carrier || hyp(a.x - goal.x, a.y - goal.y) > 30) return;
      var best = null, bd = 9; D.forEach(function (q, i) { if (i < (mode === 'clip' ? 2 : 1) || taken[q.i]) return; var dd = dist(q, a); if (dd < bd) { bd = dd; best = q; } });
      if (!best) return; taken[best.i] = 1;
      var l = hyp(goal.x - a.x, goal.y - a.y) || 1; goTo(best, a.x + (goal.x - a.x) / l * 1.4, a.y + (goal.y - a.y) / l * 1.4, 7.1);
    });
  }
  function move(dt) {
    P.forEach(function (p) {
      var dx = p.tx - p.x, dy = p.ty - p.y, d = hyp(dx, dy), want = Math.min(p.ts, d * 2.4), wx = d > .05 ? dx / d * want : 0, wy = d > .05 ? dy / d * want : 0;
      if (p === ball.own && p.ctrl > 0) { var kc = clip && clip.play ? .75 : .35; wx *= kc; wy *= kc; }
      var ax = wx - p.vx, ay = wy - p.vy, a = hyp(ax, ay), amax = (a > 0 && (ax * p.vx + ay * p.vy) < 0 ? 7.5 : 5.2) * dt;
      if (a > amax) { ax *= amax / a; ay *= amax / a; }
      p.vx += ax; p.vy += ay; p.x += p.vx * dt; p.y += p.vy * dt;
      var v = hyp(p.vx, p.vy), tf = v > .7 ? Math.atan2(p.vy, p.vx) : Math.atan2(ball.y - p.y, ball.x - p.x), df = tf - p.face;
      while (df > Math.PI) df -= 6.283; while (df < -Math.PI) df += 6.283;
      p.face += df * Math.min(1, dt * (p === ball.own ? 6 : 9)); p.step += v * dt * 2.2;
      if (p.ctrl > 0) p.ctrl -= dt; if (p.kickT > 0) p.kickT -= dt;
    });
    /* 서로 겹치지 않게 살짝 민다 */
    for (var i = 0; i < P.length; i++) for (var j = i + 1; j < P.length; j++) {
      var a = P[i], b = P[j], dx = b.x - a.x, dy = b.y - a.y, d = hyp(dx, dy);
      if (d < 1.15 && d > .01) { var k = (1.15 - d) / 2 / d; a.x -= dx * k; a.y -= dy * k; b.x += dx * k; b.y += dy * k; }
    }
  }

  /* ───────── 장면 사이: 뒤에서 공을 돌린다 ───────── */
  function startIdle(first) {
    trail = []; mode = 'idle'; clip = null; ball.shot = null; ball.first = null; ball.to = null;
    var t = rnd() < cfg.poss ? 0 : 1, at = W(t, 36 + rnd() * 28, 64 + rnd() * 8);
    ball.x = at.x; ball.y = at.y; ball.z = 0; ball.vx = ball.vy = ball.vz = 0; ball.team = t;
    place(1 - t, ball, false); place(t, ball, true);
    var c = team(t).filter(function (p) { return p.role === 'CB' || p.role === 'DM'; }).sort(function (a, b) { return dist(a, ball) - dist(b, ball); })[0] || team(t)[1];
    c.x = ball.x; c.y = ball.y; give(c);
    idle = { wait: 1.2 + rnd() * 1.5, n: 0, prev: null };
    cam.l = clamp(FL - ball.y, 22, FL - 22); if (first) cam.f = 128;
  }
  function idleStep(dt) {
    var c = ball.own; if (!c || c.ctrl > 0) return;
    idle.wait -= dt; if (idle.wait > 0) return;
    var t = c.team, cf = fr(t, c), opps = team(1 - t), best = null, bw = 0;
    team(t).forEach(function (m) {
      if (m === c || m === idle.prev) return; var d = dist(m, c); if (d < 6 || d > 34) return;
      var mf = fr(t, m), open = 99; opps.forEach(function (o) { open = Math.min(open, dist(o, m)); });
      if (mf.y < 40 || open < 4) return;
      var w = (m.gk ? .25 : 1) * (.5 + rnd()) * (d < 22 ? 1 : .6) * clamp(open / 8, .4, 1.3) * (mf.y < cf.y ? 1.2 : 1);
      if (w > bw) { bw = w; best = m; }
    });
    if (!best) { idle.wait = .6; return; }
    var tf = kick(c, best.x + best.vx * .6, best.y + best.vy * .6, 'pass'); ball.to = best; best.job = { recv: { x: best.x, y: best.y }, sp: 4 }; idle.prev = c; idle.n++;
    idle.wait = tf + 1.1 + rnd() * 1.9;
  }

  /* ───────── 장면 ───────── */
  function begin(e) {
    var t = e.us ? 0 : 1, s = rnd() < .5 ? 1 : -1, k = e.k || 'shot', B = [], a, b, c, used;
    function X(d) { return 50 + d * s; }
    function at(p, px, py) { var w = W(t, px, py); p.x = w.x; p.y = w.y; p.vx = p.vy = 0; }
    function run(p, px, py, sp, after) { p.job = { go: W(t, px, py), sp: sp || 6.5, after: after || 0 }; }
    trail = []; rec = []; rp = null; mode = 'clip'; ball.shot = null; ball.first = null; ball.to = null; ball.z = 0; ball.vx = ball.vy = ball.vz = 0; pops = [];
    function setup(bx, by, holder, their) {
      var w = W(t, bx, by); ball.x = w.x; ball.y = w.y;
      if (their) { ball.team = 1 - t; place(t, ball, false); place(1 - t, ball, true); } else { ball.team = t; place(1 - t, ball, false); place(t, ball, true); }
      at(holder, bx, by); give(holder);
    }
    if (e.play) { beginPlay(e, s, setup, run); return; }
    var v = Math.floor(rnd() * 3), jx = (rnd() - .5) * 6, jy = (rnd() - .5) * 5;
    if (k === 'cross') {
      a = byRole(t, ['CM', 'DM', 'AM']); b = byRole(t, ['W', 'FB'], s, [a]); c = byRole(t, ['ST', 'AM', 'W'], 0, [a, b]);
      setup(X(-6 + jx), 56 + jy, a); used = [a, b, c];
      if (v === 1) {
        /* 윙어가 안으로 좁히고, 겹쳐 올라온 풀백이 끝줄에서 낮게 꺾어 준다 */
        var fb = byRole(t, ['FB', 'CM', 'W'], s, [a, b, c]); used.push(fb); run(fb, X(43), 24, 7.6, .6);
        B = [{ p: a, wait: .9, to: b, at: [X(34), 38] }, { p: b, carry: [X(27), 31], sp: 5.5 }, { p: b, wait: .05, to: fb, at: [X(42), 15], lead: 1 }, { p: fb, carry: [X(40), 8], sp: 7 }, { p: fb, wait: .05, to: c, at: [X(6), 11] }, { p: c, shot: 1 }];
        run(c, X(4), 15, 5.5);
      } else if (v === 2) {
        /* 일찍 올리는 크로스: 먼 포스트 */
        B = [{ p: a, wait: .9, to: b, at: [X(40), 36] }, { p: b, carry: [X(41), 30], sp: 5 }, { p: b, wait: .05, to: c, at: [X(-6), 9], lob: 1, first: 1 }, { p: c, shot: 1, head: 1 }];
        run(c, X(-8), 19, 5.5);
      } else {
        B = [{ p: a, wait: .9, to: b, at: [X(41), 41] }, { p: b, carry: [X(43), 14], sp: 7.2 }, { p: b, wait: .05, to: c, at: [X(5), 8.5], lob: 1, first: 1 }, { p: c, shot: 1, head: 1 }];
        run(c, X(-3), 17, 5.5);
      }
      team(t).forEach(function (p) { if (p.gk || used.indexOf(p) >= 0) return; if (p.role === 'W') run(p, X(-13), 10, 6.8, 1.5); else if (p.role === 'AM' || p.role === 'ST') run(p, 50, 15, 6, 1.8); else if (p.role === 'CM') run(p, X(9), 23, 5.5, 2); });
    } else if (k === 'through') {
      a = byRole(t, ['DM', 'CM']); b = byRole(t, ['AM', 'CM'], 0, [a]); c = byRole(t, ['ST', 'W'], 0, [a, b]);
      setup(X(-4 + jx), 60 + jy, a);
      if (v === 1) {
        /* 벽 패스: 내려온 공격수에게 주고 돌아 들어간다 */
        B = [{ p: a, wait: .8, to: b, at: [X(3), 44] }, { p: b, carry: [X(3), 39], sp: 4.5 }, { p: b, wait: .05, to: c, at: [X(6), 29], then: [X(11), 21] }, { p: c, wait: .1, to: b, at: [X(11), 19], lead: 1 }, { p: b, carry: [X(8), 13], sp: 7.2 }, { p: b, shot: 1 }];
        run(c, X(6), 30, 5);
      } else if (v === 2) {
        /* 측면에서 안쪽 채널로 찔러 준다 */
        var w2 = byRole(t, ['W', 'FB'], s, [a, b, c]);
        B = [{ p: a, wait: .8, to: w2, at: [X(36), 44] }, { p: w2, carry: [X(33), 36], sp: 5 }, { p: w2, wait: .05, to: c, at: [X(16), 14], lead: 1 }, { p: c, carry: [X(11), 10.5], sp: 7.4 }, { p: c, shot: 1 }];
      } else B = [{ p: a, wait: .8, to: b, at: [X(3), 43] }, { p: b, carry: [X(2), 37], sp: 4.5 }, { p: b, wait: .05, to: c, at: [X(10), 16], lead: 1 }, { p: c, carry: [X(7), 11.5], sp: 7.4 }, { p: c, shot: 1 }];
    } else if (k === 'counter') {
      a = byRole(t, ['DM', 'CM', 'CB']); b = byRole(t, ['W', 'ST'], s, [a]); c = byRole(t, ['ST', 'AM', 'W'], 0, [a, b]);
      setup(X(-5), 74, a, true); ball.team = t;
      B = [{ p: a, wait: .5, to: b, at: [X(30), 52], lob: 1 }, { p: b, carry: [X(24), 24], sp: 7.9 }, { p: b, wait: .05, to: c, at: [X(-3), 15], lead: 1 }, { p: c, carry: [X(-2), 12], sp: 7 }, { p: c, shot: 1 }];
      run(b, X(32), 54, 7.6); run(c, X(-6), 22, 7.8, .4); used = [a, b, c];
      team(t).forEach(function (p) { if (!p.gk && used.indexOf(p) < 0 && ['W', 'AM', 'ST', 'CM'].indexOf(p.role) >= 0) run(p, 50 + (p.hx - 50) * .7, 22 + rnd() * 10, 7.2, .5); });
    } else if (k === 'press') {
      a = byRole(1 - t, ['CB']); b = byRole(t, ['AM', 'CM', 'W', 'ST']); c = byRole(t, ['ST', 'W', 'AM'], 0, [b]);
      var w0 = W(t, X(12), 21); ball.x = w0.x; ball.y = w0.y; ball.team = 1 - t; place(t, ball, false); place(1 - t, ball, true); a.x = w0.x; a.y = w0.y; give(a);
      at(b, X(6), 34); at(c, X(16), 27); c.job = { go: W(t, X(13), 23), sp: 7.4 };
      B = [{ p: a, wait: 1.1, to: b, at: [X(4), 31], steal: 1 }, { p: b, carry: [X(3), 19], sp: 7.2 }, { p: b, shot: 1 }];
    } else if (k === 'fk') {
      a = byRole(t, ['AM', 'W', 'CM']); setup(X(-12), 25, a);
      var bw = W(t, X(-12), 25), gy = t ? FL : 0, l = hyp(GX - bw.x, gy - bw.y), ux = (GX - bw.x) / l, uy = (gy - bw.y) / l;
      team(1 - t).filter(function (p) { return !p.gk; }).sort(function (p, q) { return dist(p, bw) - dist(q, bw); }).slice(0, 4).forEach(function (p, i) { p.x = bw.x + ux * 9.15 - uy * (i - 1.5) * .95; p.y = bw.y + uy * 9.15 + ux * (i - 1.5) * .95; p.job = { go: { x: p.x, y: p.y }, sp: 1 }; });
      at(a, X(-13), 28.5); ball.own = null; ball.x = bw.x; ball.y = bw.y; a.job = { go: { x: bw.x - ux * .9, y: bw.y - uy * .9 }, sp: 4.5, after: 1.2 };
      B = [{ p: a, free: 1, wait: 1.9, shot: 1, curl: 1 }];
    } else if (k.indexOf('ck') === 0) {
      a = byRole(t, ['W', 'FB', 'AM']); c = byRole(t, ['CB', 'ST'], 0, [a]);
      var cw = W(t, X(49.6), .6); ball.x = cw.x; ball.y = cw.y; ball.team = t; corner(t, a, s); at(a, X(52), .2); ball.own = null;
      a.job = { go: { x: cw.x + (cw.x > 34 ? .8 : -.8), y: cw.y }, sp: 3, after: .9 };
      var tx = k === 'ck:near' ? X(6) : k === 'ck:far' ? X(-6) : X(2);
      B = [{ p: a, free: 1, wait: 1.7, to: c, at: [tx, 8], lob: 1, first: 1 }, { p: c, shot: 1, head: 1 }];
    } else {
      a = byRole(t, ['CM', 'DM']); b = byRole(t, ['W', 'FB'], s, [a]); c = byRole(t, ['AM', 'CM', 'ST'], 0, [a, b]);
      setup(X(-10 + jx), 50 + jy, a);
      if (v === 1) {
        /* 반대로 크게 전환한 뒤 안으로 좁혀 감아 찬다 */
        var w3 = byRole(t, ['W', 'FB'], -s, [a, b, c]);
        B = [{ p: a, wait: .8, to: b, at: [X(30), 42] }, { p: b, wait: .5, to: w3, at: [X(-34), 30], lob: 1 }, { p: w3, carry: [X(-19), 23], sp: 6 }, { p: w3, shot: 1, far: 1 }];
      } else {
        B = [{ p: a, wait: .8, to: b, at: [X(27), 31] }, { p: b, carry: [X(22), 28], sp: 4.5 }, { p: b, wait: .05, to: c, at: [X(4), 26] }, { p: c, carry: [X(2), 23.5], sp: 3.6 }, { p: c, shot: 1, far: 1 }];
        run(c, X(6), 29, 5);
      }
    }
    clip = { e: e, team: t, B: B, k: 0, w: 0, on: false, end: 0, s: s, wind: 0 };
    cam.l = clamp(FL - ball.y, 22, FL - 22);
  }
  /* 코너킥 배치: 키 큰 선수들이 박스로, 둘은 뒤에 남고, 수비는 골문 앞을 지역으로 지킨다 */
  function corner(t, taker, s) {
    var at = [[46, 9], [54, 11], [50, 14], [57, 8], [43, 13], [50, 21], [62, 20]], back = [[40, 52], [60, 52], [50, 45]], ai = 0, bi = 0, ord = ['CB', 'ST', 'CM', 'AM', 'W', 'DM', 'FB'];
    team(t).forEach(function (p) { if (p.gk) { var g = W(t, 50, 78); p.x = g.x; p.y = g.y; } });
    team(t).filter(function (p) { return !p.gk && p !== taker; }).sort(function (a, b) { return ord.indexOf(a.role) - ord.indexOf(b.role); }).forEach(function (p, i) {
      var sp = i < 6 ? at[ai++] : back[bi++ % 3], w = W(t, sp[0], sp[1] + (i < 6 ? 5 : 0)); p.x = w.x; p.y = w.y; p.vx = p.vy = 0; p.ctrl = 0; p.job = { go: W(t, sp[0], sp[1]), sp: 6.5, after: .9 + rnd() * .5 };
    });
    var zone = [[47, 95.5], [53, 95.5], [50, 92.5], [44, 91.5], [56, 91.5], [50, 88.5], [40, 90], [60, 90], [50, 84], [50, 62]], zi = 0, d = 1 - t;
    team(d).forEach(function (p) { var z = p.gk ? [50, 98.6] : zone[zi++] || [50, 80], w = W(d, z[0], z[1]); p.x = w.x; p.y = w.y; p.vx = p.vy = 0; p.ctrl = 0; p.job = p.gk ? null : { go: w, sp: 3 }; });
  }
  function clipStep(dt) {
    var c = clip, b = c.B[c.k]; c.w += dt;
    if (c.end > 0) { c.end -= dt; if (c.end <= 0) cut(); return; }
    if (c.play) { playStep(dt); return; }
    if (!b) { if (!ball.shot || (!ball.shot.done && c.w > 4)) c.end = .8; return; }
    var p = b.p, has = ball.own === p && p.ctrl <= 0;
    if (c.w > 7 && !has && !b.shot) { p.x = ball.x; p.y = ball.y; give(p); p.ctrl = 0; has = true; }   /* 막히면 풀어 준다 */
    if (b.carry) {
      if (!c.on) { if (!has) return; c.on = true; p.job = { go: W(c.team, b.carry[0], b.carry[1]), sp: b.sp }; c.w = 0; }
      else if (dist(p, p.job ? p.job.go : p) < 1.6 || c.w > 6) { p.job = null; next(); }
      return;
    }
    if (b.shot) {
      if (c.wind > 0) { c.wind -= dt; if (c.wind <= 0) { p.job = null; shoot(p, b); next(); } return; }
      if (b.free ? c.w >= b.wait : (has || (ball.own === null && dist(p, ball) < 1.6) || c.w > 5)) {
        if (b.head || b.free || ball.own !== p) { shoot(p, b); next(); }
        else { c.wind = .26; p.job = { go: { x: p.x + p.vx * .25, y: p.y + p.vy * .25 }, sp: 2 }; }   /* 디딤발을 놓고 찬다 */
      }
      return;
    }
    if (!(b.free ? dist(p, ball) < 1.6 : has) || c.w < b.wait) return;
    /* 패스 */
    var q = b.to, w = W(c.team, b.at[0], b.at[1]), tf;
    if (!b.lead && !b.lob && !b.steal) { w = { x: w.x * .5 + q.x * .5, y: w.y * .5 + q.y * .5 }; }
    if (b.free) { ball.own = null; }
    var dq = dist(q, w), est = b.lob ? clamp(hyp(w.x - ball.x, w.y - ball.y) / 19, .75, 2.3) : hyp(w.x - ball.x, w.y - ball.y) / 14, reach = 1 + 6.2 * Math.max(0, est - .35);
    if (dq > reach) { w = { x: q.x + (w.x - q.x) * reach / dq, y: q.y + (w.y - q.y) * reach / dq }; }
    tf = kick(p, w.x, w.y, b.lob ? 'lob' : 'pass'); ball.to = q; q.job = { recv: w, sp: clamp(dist(q, w) / Math.max(.3, tf - .25), 4, 9.2) };
    if (b.then) p.job = { go: W(c.team, b.then[0], b.then[1]), sp: 7.6 };
    if (b.first) { var nb = c.B[c.k + 1]; ball.first = function () { shoot(q, nb); c.k++; c.w = 0; c.on = false; }; }
    next();
    function next() { c.k++; c.w = 0; c.on = false; }
  }
  function shoot(p, b) {
    var c = clip, e = c.e, t = c.team, res = e.t ? e.res : 'goal', g = gk(1 - t), gy = t ? FL : 0, sd = rnd() < .5 ? 1 : -1, tx, v = b.head ? 15 : b.curl ? 22 : 27;
    if (res === 'goal') { sd = g.x > GX ? -1 : g.x < GX ? 1 : sd; tx = GX + sd * (2.3 + rnd() * 1.0); }
    else if (res === 'save') tx = clamp(g.x + sd * (1.2 + rnd() * 1.4), GX - 3.2, GX + 3.2);
    else if (res === 'post') tx = GX + sd * (GOAL + .06);
    else if (res === 'wide') tx = GX + sd * (GOAL + 1 + rnd() * 2.5);
    else tx = GX + sd * rnd() * 2;
    ball.own = null; ball.to = null; ball.first = null; ball.x = p.x + Math.cos(p.face) * .6; ball.y = p.y + Math.sin(p.face) * .6;
    var dx = tx - ball.x, dy = (gy + (t ? .6 : -.6)) - ball.y, d = hyp(dx, dy); p.kickT = .3;
    ball.vx = dx / d * v; ball.vy = dy / d * v; ball.vz = b.head ? -1 + rnd() : b.curl ? 7.5 : 1.5 + rnd() * 2.2; ball.z = b.head ? 2.3 : 0;
    var tf = d / v; if (b.curl) ball.vz = 4.9 * tf * .95;
    ball.shot = { res: res, team: t, gy: gy, tx: tx, done: false, who: p, label: e.label };
    /* 골키퍼: 막는 슛이면 닿고, 골이면 한 박자 늦다 */
    g.job = { dive: { x: res === 'save' ? tx : g.x + (tx - g.x) * (res === 'goal' ? .55 : .8), y: gy + (t ? -.8 : .8) }, sp: res === 'save' ? Math.max(5, Math.abs(tx - g.x) / Math.max(.15, tf - .05)) : 5.5 };
    if (res === 'block') { var dfd = team(1 - t).filter(function (q) { return !q.gk; }).sort(function (a2, b2) { return dist(a2, p) - dist(b2, p); })[0]; if (dfd) ball.shot.wall = dfd; }
  }
  function shotStep(s) {
    var t = s.team, g = gk(1 - t), past = t ? ball.y >= s.gy : ball.y <= s.gy;
    if (s.wall && dist(s.wall, ball) < 1.3) { ball.vx *= -.25; ball.vy *= -.3; ball.vz = 2; s.done = true; clip.end = 1; return; }
    if (s.res === 'save' && dist(g, ball) < 1.5) {
      s.done = true; pop('선방');
      if (rnd() < .5) { give(g); } else { ball.vx = (ball.x > GX ? 1 : -1) * (6 + rnd() * 4); ball.vy = -ball.vy * .12; ball.vz = 3; }
      clip.end = 1.3; return;
    }
    if (!past) return;
    s.done = true;
    if (s.res === 'save') { pop('선방'); ball.x = g.x; ball.y = g.y; give(g); clip.end = 1.2; }
    else if (s.res === 'goal') { clip.goalI = Math.max(0, rec.length - 1); ball.vx *= .12; ball.vy *= .12; ball.vz = 0; net = 1; pop('GOAL', true, t ? '#cfd6e4' : '#fff'); if (s.label) pop(s.label); clip.end = 2.6; celebrate(s); }
    else if (s.res === 'post') { pop('골대'); ball.vy = -ball.vy * .45; ball.vx = (ball.x > GX ? 1 : -1) * 5; ball.vz = 2.5; clip.end = 1.4; }
    else { clip.end = 1.1; }
  }
  function celebrate(s) {
    var t = s.team, w = s.who, cx = w.x > GX ? FW - 4 : 4, cy = t ? FL - 6 : 6; if (!t && rnd() < .5) { cx = 1.2; cy = 38 + rnd() * 10; }   /* 감독이 있는 벤치 쪽으로 */
    w.job = { go: { x: cx, y: cy }, sp: 7.5 };
    team(t).forEach(function (p) { if (p !== w && !p.gk) p.job = { go: { x: cx + (rnd() - .5) * 8, y: cy + (t ? -1 : 1) * (2 + rnd() * 8) }, sp: 6.4, after: .3 + rnd() * .5 }; });
    team(1 - t).forEach(function (p) { p.job = { go: { x: p.x, y: p.y }, sp: 1.2 }; });
  }
  /* ───────── 직접 플레이 ─────────
     우리 공격 기회를 사용자가 몬다. 끌기 = 이동, 패스 = 끄는 방향의 동료에게, 슛 = 골문으로(끄는 방향이 위 · 아래면 그쪽 구석).
     수비가 공에 닿거나 패스를 끊으면 끝난다. 결과는 e.done(res) 로 돌려준다. */
  function playing() { return mode === 'clip' && clip && clip.play && !clip.over && !fadeTo; }
  function beginPlay(e, s, setup, run) {
    var t = 0, easy = !e.t, a = byRole(t, easy ? ['AM', 'ST', 'CM'] : ['CM', 'AM', 'DM']), py = easy ? 27 + rnd() * 5 : 36 + rnd() * 6;
    setup(50 + s * (4 + rnd() * 12), py, a);
    team(0).forEach(function (p) { if (p.gk || p === a) return; if (p.role === 'ST') run(p, 50 - s * 6, 17, 6.4, .2); else if (p.role === 'W') run(p, p.hx < 50 ? 16 : 84, 19, 6.8, .1); else if (p.role === 'AM') run(p, 50 + s * 10, 24, 6, .3); else if (p.role === 'FB' && (p.hx - 50) * s > 0) run(p, p.hx < 50 ? 8 : 92, 34, 6.6, .4); });
    if (easy) team(1).filter(function (p) { return !p.gk; }).sort(function (p, q) { return dist(p, ball) - dist(q, ball); }).slice(0, 3).forEach(function (p) { p.y += 11; });   /* 좋은 기회: 가까운 수비 둘이 뒤처져 있다 */
    clip = { e: e, team: 0, B: [], k: 0, w: 0, on: false, end: 0, s: s, wind: 0, play: true, over: false, tk: 0, res: null, easy: easy };
    stick.x = stick.y = 0; if (pad) pad.hidden = false;
    pop('직접 플레이'); cam.l = clamp(FL - ball.y, 22, FL - 22);
  }
  function dir() {
    var sx = stick.x + (keys.arrowright ? 1 : 0) - (keys.arrowleft ? 1 : 0), sy = stick.y + (keys.arrowdown ? 1 : 0) - (keys.arrowup ? 1 : 0);
    if (bot && ball.own && !ball.own.team) { var o = ball.own, gx = GX - o.x, gy = 9 - o.y, gd = hyp(gx, gy) || 1; return { x: gx / gd, y: gy / gd, m: 1 }; }
    var m = Math.min(1, hyp(sx, sy)); if (m < .12) return { x: 0, y: 0, m: 0 };
    return { x: -sy / hyp(sx, sy), y: -sx / hyp(sx, sy), m: m };   /* 화면 오른쪽 = 공격 방향(y 가 준다), 화면 위 = 먼 쪽(x 가 는다) */
  }
  function passTarget() {
    var o = ball.own, d = dir(), best = null, bs = -9; if (!o || o.team) return null;
    team(0).forEach(function (q) {
      if (q === o || q.gk) return; var dx = q.x - o.x, dy = q.y - o.y, l = hyp(dx, dy); if (l < 4 || l > 42) return;
      var sc = d.m ? (dx * d.x + dy * d.y) / l * 2.2 : -dy / l * .9, open = 9; team(1).forEach(function (r) { open = Math.min(open, dist(r, q)); });
      sc += Math.min(open, 6) * .09 - l * .012; if (d.m && (dx * d.x + dy * d.y) / l < .35) return;
      if (sc > bs) { bs = sc; best = q; }
    });
    return best;
  }
  function act(k) {
    var c = clip, o = ball.own; if (!playing() || !o || o.team || o.ctrl > .12) return;
    if (k === 'pass') {
      var q = passTarget(); if (!q) return; var l = dist(o, q), tf0 = l / 15, w = { x: q.x + q.vx * tf0 * .8, y: q.y + q.vy * tf0 * .8 };
      var tf = kick(o, w.x, w.y, 'pass'); ball.to = q; q.job = { recv: w, sp: clamp(dist(q, w) / Math.max(.3, tf - .2), 4, 9) };
      o.job = { go: { x: clamp(o.x + (rnd() - .5) * 10, 4, FW - 4), y: Math.max(8, o.y - 9) }, sp: 6.6 };   /* 주고 들어간다 */
    } else playShoot(o);
  }
  function playShoot(p) {
    var c = clip, g = gk(1), d0 = dir(), gd = hyp(GX - p.x, p.y), press = 9; team(1).forEach(function (r) { if (!r.gk) press = Math.min(press, dist(r, p)); });
    var sd = Math.abs(d0.x) > .35 ? (d0.x > 0 ? 1 : -1) : (g.x > GX ? -1 : g.x < GX ? 1 : (rnd() < .5 ? 1 : -1));
    var u = rnd() + rnd() + rnd() - 1.5, sig = .5 + gd * .075 + (press < 2.2 ? 1.1 : 0) + (hyp(p.vx, p.vy) > 5 ? .4 : 0), tx = GX + sd * 2.5 + u * sig, off = Math.abs(tx - GX), v = 27, res;
    ball.own = null; ball.to = null; ball.first = null; ball.x = p.x + Math.cos(p.face) * .6; ball.y = p.y + Math.sin(p.face) * .6; p.kickT = .3; p.job = null;
    var dx = tx - ball.x, dy = -.6 - ball.y, d = hyp(dx, dy), tf = d / v, wall = null;
    team(1).forEach(function (r) { if (r.gk || wall) return; var rx = r.x - ball.x, ry = r.y - ball.y, al = (rx * dx + ry * dy) / d, pe = Math.abs(rx * dy - ry * dx) / d; if (al > .5 && al < 4.5 && pe < .7 && rnd() < .5) wall = r; });
    if (wall) res = 'block';
    else if (off > GOAL + .12) res = 'wide';
    else if (off > GOAL - .1) res = 'post';
    else { var reach = 1 + Math.max(0, tf - .25) * 4.2, ps = clamp((reach - Math.abs(tx - g.x)) / 2.2 + .5, .22, .93); res = rnd() < ps ? 'save' : 'goal'; }
    ball.vx = dx / d * v; ball.vy = dy / d * v; ball.vz = 1.5 + rnd() * 2.2; ball.z = 0;
    ball.shot = { res: res, team: 0, gy: 0, tx: tx, done: false, who: p, label: p.name || c.e.label, wall: wall };
    g.job = { dive: { x: res === 'save' ? tx : g.x + (tx - g.x) * (res === 'goal' ? .55 : .8), y: .8 }, sp: res === 'save' ? Math.max(5, Math.abs(tx - g.x) / Math.max(.15, tf - .05)) : 5.5 };
    c.over = true; c.res = res; if (pad) pad.hidden = true;
  }
  function lose(text) { var c = clip; c.over = true; c.res = 'lost'; c.end = 1.1; pop(text); if (pad) pad.hidden = true; }
  function playStep(dt) {
    var c = clip, o = ball.own;
    if (c.over) { if (!ball.shot && !c.end) c.end = 1; if (ball.shot && !ball.shot.done && (c.w > PLAYT + 6 || hyp(ball.vx, ball.vy) < 2.5)) { ball.shot.done = true; c.res = c.res === 'goal' ? 'wide' : c.res; c.end = .6; } return; }
    if (c.w > PLAYT) { lose('시간 초과'); return; }
    if (ball.x < -.5 || ball.x > FW + .5 || ball.y < -.5 || ball.y > FL + .5) { lose('아웃'); return; }
    if (o && o.team) { lose('차단'); return; }
    var near = null, nd = 9; team(1).forEach(function (r) { var dd = dist(r, ball); if (dd < nd) { nd = dd; near = r; } });
    if (o) {
      if (nd < .85) { c.tk += dt * (near.gk ? 3 : 1); if (c.tk > .8) { give(near); near.job = { go: { x: near.x, y: near.y + 6 }, sp: 5 }; lose('차단'); return; } } else c.tk = Math.max(0, c.tk - dt * .5);
      if (bot) { var gd = hyp(GX - o.x, o.y); if ((gd < 14 || (gd < 22 && nd < 2.2)) && o.ctrl <= .12) act('shoot'); else if (nd < 2.6 && o.ctrl <= .12 && passTarget() && rnd() < dt * 4) act('pass'); }
    } else if (ball.to && nd < .95 && ball.z < 1.4 && dist(ball.to, ball) > 2) { give(near); lose('차단'); return; }
    else if (!ball.to) { var m2 = team(0).filter(function (q) { return !q.gk; }).sort(function (a2, b2) { return dist(a2, ball) - dist(b2, ball); })[0]; if (dist(m2, ball) < 1.3) give(m2); else if (nd < 1) { give(near); lose('차단'); } }
  }
  function snap() { return { T: T, b: [ball.x, ball.y, ball.z], p: P.map(function (p) { return [p.x, p.y, p.vx, p.vy, p.face, p.step, p.kickT || 0, p.job && p.job.dive ? 1 : 0]; }) }; }
  function applyRec(r) { ball.own = null; ball.to = null; ball.shot = null; ball.x = r.b[0]; ball.y = r.b[1]; ball.z = r.b[2]; P.forEach(function (p, i) { var a = r.p[i]; p.x = a[0]; p.y = a[1]; p.vx = a[2]; p.vy = a[3]; p.face = a[4]; p.step = a[5]; p.kickT = a[6]; p.job = a[7] ? { dive: {} } : null; }); }
  function replayStep(dt) { rp.t += dt * .5; while (rp.i < rp.i1 && rec[rp.i + 1].T <= rp.t) rp.i++; applyRec(rec[rp.i]); if (rp.i >= rp.i1) fadeTo = function () { rp = null; startIdle(false); }; }
  function cut() { var c0 = clip; if (c0 && c0.play) { if (pad) pad.hidden = true; stick.x = stick.y = 0; var r0 = c0.res || 'lost'; c0.play = false; if (c0.e.done) { try { c0.e.done(r0); } catch (x) { if (window.console) console.error(x); } } }
    if (clip.goalI != null && !clip.rp && !clip.skip && speed < 4 && rec.length > 40) {   /* 골 장면 다시 보기(느리게) */
      clip.rp = 1; var gi = Math.min(clip.goalI, rec.length - 1), t1 = rec[gi].T, i0 = gi, i1 = gi;
      while (i0 > 0 && rec[i0].T > t1 - 3.2) i0--; while (i1 < rec.length - 1 && rec[i1].T < t1 + .9) i1++;
      fadeTo = function () { mode = 'replay'; pops = []; rp = { i: i0, i1: i1, t: rec[i0].T }; applyRec(rec[i0]); }; return;
    }
    clip.end = 0; fadeTo = function () { startIdle(false); }; }

  function update(dt) {
    T += dt;
    pops.forEach(function (p) { p.t += dt; }); pops = pops.filter(function (p) { return p.t < (p.big ? 2.2 : 1.6); });
    if (net > 0) net -= dt;
    if (fadeTo) { fade += dt * 4; if (fade >= 1) { fade = 1; var f = fadeTo; fadeTo = null; f(); } }
    else if (fade > 0) fade = Math.max(0, fade - dt * 4);
    if (mode === 'idle' && !fadeTo) { if (queue.length) { var e = queue.shift(); fadeTo = function () { begin(e); }; } else if (fade <= 0) idleStep(dt); }
    else if (mode === 'clip' && !fadeTo) clipStep(dt);
    if (mode === 'replay') { if (!fadeTo && rp) replayStep(dt); }
    else { think(dt); move(dt); ballStep(dt); if (mode === 'clip' && clip && !clip.play && rec.length < 900) rec.push(snap()); }
    /* 카메라: 공을 따라가고, 장면에서는 골문 쪽을 조금 더 보여 준다 */
    /* 중계 카메라: 터치라인 밖 높은 곳에서 공을 따라 좌우로 움직인다. 장면에서는 조금 당기고, 슛 순간 더 당긴다 */
    var tf = (mode === 'replay' ? 165 : mode === 'clip' ? (clip.play ? (ball.shot ? 150 : 122) : ball.shot ? 170 : 150) : 128) * (1 + clamp((ball.x - 30) / 68, -.1, .55) * .55),   /* 공이 먼 쪽에 있으면 더 당긴다 */ lead = mode === 'clip' ? (clip.team ? -6 : 6) : 0;
    cam.f += (tf - cam.f) * Math.min(1, dt * 2.2);
    cam.l += (clamp(FL - ball.y + lead, 20, FL - 20) - cam.l) * Math.min(1, dt * 3);
    var by = pr(ball.x, ball.y, 0).y0, want = clamp(by > 70 ? 70 - by : by < 46 ? 46 - by : 0, -30, 26);   /* 공이 가까운 쪽 · 먼 쪽 터치라인으로 가면 위아래로 따라간다 */
    cam.pan += (want - cam.pan) * Math.min(1, dt * 3);
    if (fin && !busy() && !pops.length) paused = true;
  }

  /* ───────── 그리기 ─────────
     운동장(m)을 중계 카메라로 본 화면에 옮긴다. 화면의 가로 = 경기장 길이(우리가 오른쪽으로 공격), 세로 = 깊이. */
  var CAMH = 15, CAMD = 14, FZ = .936, FY = .351;   /* 카메라 높이 · 터치라인 밖 거리 · 내려다보는 방향 */
  function pr(x, y, h) {
    var vx = (FL - y) - cam.l, vy = (h || 0) - CAMH, vz = x + CAMD, zc = -FY * vy + FZ * vz, yc = vy * FZ + vz * FY, sc = cam.f / zc, y0 = CH / 2 - yc * sc;
    return { x: CW / 2 + vx * sc, y: y0 + cam.pan, y0: y0, s: sc };
  }
  function quad(a, b, c2, d, fill) { var c = ctx; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.lineTo(c2.x, c2.y); c.lineTo(d.x, d.y); c.closePath(); c.fillStyle = fill; c.fill(); }
  function seg(x1, y1, x2, y2, h1, h2) { var a = pr(x1, y1, h1 || 0), b = pr(x2, y2, h2 == null ? (h1 || 0) : h2); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  function arc(cx, cy, r, a0, a1) { var c = ctx, n = 22, i; c.beginPath(); for (i = 0; i <= n; i++) { var a = a0 + (a1 - a0) * i / n, q = pr(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0); if (i) c.lineTo(q.x, q.y); else c.moveTo(q.x, q.y); } c.stroke(); }
  function draw() {
    var c = ctx, k = cv.width / CW, i;
    c.setTransform(k, 0, 0, k, 0, 0);
    /* 관중석 · 광고판(글자 없음) */
    var g = c.createLinearGradient(0, 0, 0, CH); g.addColorStop(0, '#0b0f14'); g.addColorStop(.5, '#161c25'); g.addColorStop(1, '#0d3a22'); c.fillStyle = g; c.fillRect(0, 0, CW, CH);
    var st0 = pr(0, 0, 0), top = pr(FW + 9, 0, 0).y;
    for (i = 0; i < 7; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.18)'; c.fillRect(0, top - 4 - i * 6.5, CW, 3.2); }
    c.fillStyle = 'rgba(255,255,255,.1)'; for (i = 0; i < 220; i++) { var cx2 = ((i * 37.7 - cam.l * 1.6) % CW + CW) % CW, cy2 = top - 3 - (i * 13.3) % 46; c.fillRect(cx2, cy2, 1, .75); }
    quad(pr(-7, -8, 0), pr(-7, FL + 8, 0), pr(FW + 9, FL + 8, 0), pr(FW + 9, -8, 0), '#125231');
    for (i = -1; i < 12; i++) { var y0 = i * 10, cols = ['#2a3140', '#39414f', '#222834']; quad(pr(FW + 8.6, y0, 0), pr(FW + 8.6, y0 + 9.6, 0), pr(FW + 8.6, y0 + 9.6, 1.1), pr(FW + 8.6, y0, 1.1), cols[(i + 3) % 3]); }
    /* 잔디 줄무늬 */
    for (i = 0; i < 19; i++) quad(pr(0, i * FL / 19, 0), pr(0, (i + 1) * FL / 19, 0), pr(FW, (i + 1) * FL / 19, 0), pr(FW, i * FL / 19, 0), i % 2 ? '#1d7645' : '#1a6c3f');
    c.strokeStyle = 'rgba(255,255,255,.82)'; c.lineWidth = .32; c.lineCap = 'round';
    seg(0, 0, FW, 0); seg(0, FL, FW, FL); seg(0, 0, 0, FL); seg(FW, 0, FW, FL); seg(0, FL / 2, FW, FL / 2); arc(GX, FL / 2, 9.15, 0, 6.2832);
    [0, 1].forEach(function (b) {
      var y0 = b ? FL : 0, s = b ? -1 : 1;
      seg(GX - 20.16, y0, GX - 20.16, y0 + s * 16.5); seg(GX + 20.16, y0, GX + 20.16, y0 + s * 16.5); seg(GX - 20.16, y0 + s * 16.5, GX + 20.16, y0 + s * 16.5);
      seg(GX - 9.16, y0, GX - 9.16, y0 + s * 5.5); seg(GX + 9.16, y0, GX + 9.16, y0 + s * 5.5); seg(GX - 9.16, y0 + s * 5.5, GX + 9.16, y0 + s * 5.5);
      arc(GX, y0 + s * 11, 9.15, b ? Math.PI + .93 : .93, b ? 2 * Math.PI - .93 : Math.PI - .93);
      var sp = pr(GX, y0 + s * 11, 0); c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.arc(sp.x, sp.y, .5, 0, 6.3); c.fill();
    });
    /* 깊이 차례로: 먼 것부터. 골대 기둥도 같이 섞어 그린다 */
    var items = P.map(function (p) { return { d: p.x, p: p }; });
    [0, 1].forEach(function (b) { items.push({ d: GX + GOAL, goal: b, far: 1 }, { d: GX - GOAL, goal: b, far: 0 }); });
    items.push({ d: ball.x + .01, ball: 1 });
    items.sort(function (a, b) { return b.d - a.d; });
    items.forEach(function (it) { if (it.p) player(it.p); else if (it.ball) drawBall(); else goal(it.goal, it.far); });
    /* 공 가진 우리 선수 표시와 이름 */
    var o = ball.own || (mode === 'clip' ? ball.to : null);
    if (o && !o.team) { var q = pr(o.x, o.y, 2.75); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(q.x - 1.3, q.y - 2.2); c.lineTo(q.x + 1.3, q.y - 2.2); c.lineTo(q.x, q.y - .2); c.closePath(); c.fill(); if (o.name) label(o.name, q.x, q.y - 3.6); }
    if (playing() && ball.own && !ball.own.team) {
      var pt = passTarget(); if (pt) { var a1 = pr(pt.x, pt.y, 0); c.strokeStyle = '#ffe14d'; c.lineWidth = .5; c.beginPath(); c.ellipse(a1.x, a1.y, 1.9 * a1.s / 1.6 + 1.2, (1.9 * a1.s / 1.6 + 1.2) * .38, 0, 0, 6.3); c.stroke(); }
      var left = clamp(1 - clip.w / PLAYT, 0, 1); c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(4, 3, 60, 1.6); c.fillStyle = left < .25 ? '#ff6b5e' : '#ffe14d'; c.fillRect(4, 3, 60 * left, 1.6);
    }
    radar();
    if (mode === 'replay') { c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(3, 3, 25, 6.4); c.fillStyle = '#ffe14d'; c.font = '800 4.2px Montserrat, system-ui, sans-serif'; c.textAlign = 'left'; c.fillText('▶ REPLAY', 5, 7.8); }
    pops.forEach(function (p, n) {
      var a = p.t < .15 ? p.t / .15 : Math.max(0, 1 - (p.t - (p.big ? 1.7 : 1.1)) / .5); c.globalAlpha = Math.min(1, a);
      if (p.big) { c.font = '900 22px Montserrat, system-ui, sans-serif'; c.textAlign = 'center'; c.lineWidth = 2; c.strokeStyle = 'rgba(0,0,0,.6)'; c.strokeText(p.text, CW / 2, CH / 2 - 8); c.fillStyle = p.col; c.fillText(p.text, CW / 2, CH / 2 - 8); }
      else label(p.text, CW / 2, CH / 2 + 2 + n * 7, p.col, 4.6);
      c.globalAlpha = 1;
    });
    if (fade > 0) { c.fillStyle = 'rgba(6,10,8,' + fade.toFixed(2) + ')'; c.fillRect(0, 0, CW, CH); }
  }
  function goal(b, far) {
    var c = ctx, y0 = b ? FL : 0, yb = b ? FL + 2 : -2, x = far ? GX + GOAL : GX - GOAL, i, flash = net > 0 && Math.floor(net * 9) % 2 === 0;
    if (far) {
      /* 그물: 뒤 · 위 */
      quad(pr(GX - GOAL, yb, 0), pr(GX + GOAL, yb, 0), pr(GX + GOAL, yb, 2.2), pr(GX - GOAL, yb, 2.2), flash ? 'rgba(255,255,255,.5)' : 'rgba(255,255,255,.1)');
      c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = .14;
      for (i = 0; i <= 8; i++) { var gx = GX - GOAL + i * GOAL / 4; seg(gx, yb, gx, yb, 0, 2.2); seg(gx, y0, gx, yb, 2.44, 2.2); }
      for (i = 1; i < 4; i++) seg(GX - GOAL, yb, GX + GOAL, yb, i * .6, i * .6);
    }
    c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = .14; for (i = 0; i <= 3; i++) seg(x, y0, x, yb, i * .7, i * .65);
    c.strokeStyle = '#fff'; c.lineWidth = .55; seg(x, y0, x, y0, 0, 2.44);
    if (!far) seg(GX - GOAL, y0, GX + GOAL, y0, 2.44, 2.44);
  }
  var trail2 = [];
  function drawBall() {
    var c = ctx, g0 = pr(ball.x, ball.y, 0), b = pr(ball.x, ball.y, ball.z + .16), r = Math.max(1.05, .2 * b.s * 1.5), i;
    c.fillStyle = 'rgba(0,0,0,.32)'; c.beginPath(); c.ellipse(g0.x, g0.y, r * 1.1, r * .45, 0, 0, 6.3); c.fill();
    trail.push({ x: b.x, y: b.y }); if (trail.length > 7) trail.shift();
    if (hyp(ball.vx, ball.vy) > 13 && !ball.own && trail.length > 2) { for (i = 1; i < trail.length; i++) { c.strokeStyle = 'rgba(255,255,255,' + (i / trail.length * .35).toFixed(2) + ')'; c.lineWidth = r * (.3 + i * .12); c.beginPath(); c.moveTo(trail[i - 1].x, trail[i - 1].y); c.lineTo(trail[i].x, trail[i].y); c.stroke(); } }
    c.fillStyle = '#fff'; c.strokeStyle = '#151515'; c.lineWidth = .22; c.beginPath(); c.arc(b.x, b.y - r * .2, r, 0, 6.3); c.fill(); c.stroke();
  }
  /* 서서 뛰는 선수: 그림자 · 다리(뛰면 번갈아) · 바지 · 몸통 · 팔 · 머리 */
  var HAIR = ['#2b211b', '#1c1612', '#5a3d27', '#3a2a1e', '#8a6a3c', '#16110e'];
  function player(p) {
    var c = ctx, q = pr(p.x, p.y, 0), h = 1.82 * 1.02 * q.s, v = hyp(p.vx, p.vy), run = Math.min(1, v / 6.5), sw = Math.sin(p.step * 1.15);
    var dl = v > .3 ? -p.vy / v : 0, col = p.gk ? (p.team ? '#35a7e0' : '#e3b21f') : p.team ? cfg.colOp : cfg.colUs, trim = p.team ? '#1d2433' : '#ffffff', sk = '#e3bd98';
    var x = q.x, y = q.y, hip = y - h * .46, sh = y - h * .82, w = h * .15, lean = dl * run * h * .07, amp = h * .2 * run;
    c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(x + h * .1, y + h * .02, h * .3, h * .085, 0, 0, 6.3); c.fill();
    c.save();
    if (p.job && p.job.dive && v > 3.2) { c.translate(x, y - h * .25); c.rotate((p.vx > 0 ? -1 : 1) * 1.25); c.translate(-x, -(y - h * .25)); }   /* 몸을 날린다 */
    c.lineCap = 'round';
    /* 다리 */
    var kick = p.kickT > 0 ? h * .22 * (dl || 1) : 0;
    c.strokeStyle = sk; c.lineWidth = h * .075;
    c.beginPath(); c.moveTo(x - w * .45, hip); c.lineTo(x - w * .45 + sw * amp * (dl || .35), y - Math.max(0, -sw) * amp * .6); c.stroke();
    c.beginPath(); c.moveTo(x + w * .45, hip); c.lineTo(x + w * .45 - sw * amp * (dl || .35) + kick, y - Math.max(0, sw) * amp * .6 - (kick ? h * .08 : 0)); c.stroke();
    /* 바지 */
    c.fillStyle = p.team ? '#1d2433' : '#f4f1ea'; c.fillRect(x - w * 1.02 + lean * .4, hip - h * .1, w * 2.04, h * .16);
    /* 몸통 */
    c.fillStyle = col; c.strokeStyle = trim; c.lineWidth = h * .022;
    c.beginPath(); c.moveTo(x - w + lean * .4, hip - h * .08); c.lineTo(x - w * 1.12 + lean, sh); c.quadraticCurveTo(x + lean, sh - h * .05, x + w * 1.12 + lean, sh); c.lineTo(x + w + lean * .4, hip - h * .08); c.closePath(); c.fill(); c.stroke();
    /* 팔 */
    c.strokeStyle = col; c.lineWidth = h * .065;
    c.beginPath(); c.moveTo(x - w * 1.1 + lean, sh + h * .03); c.lineTo(x - w * 1.25 + lean - sw * amp * .5 * (dl || .3), sh + h * .26); c.stroke();
    c.beginPath(); c.moveTo(x + w * 1.1 + lean, sh + h * .03); c.lineTo(x + w * 1.25 + lean + sw * amp * .5 * (dl || .3), sh + h * .26); c.stroke();
    /* 머리 */
    var hx = x + lean * 1.2, hy = sh - h * .1, hr = h * .088;
    c.fillStyle = sk; c.beginPath(); c.arc(hx, hy, hr, 0, 6.3); c.fill();
    c.fillStyle = HAIR[(p.i * 7 + p.team * 3) % HAIR.length]; c.beginPath(); c.arc(hx, hy - hr * .15, hr, Math.PI * 1.02, Math.PI * 1.98); c.fill();
    c.restore();
  }
  /* 화면 아래 레이더: 22명과 공의 위치 */
  function radar() {
    var c = ctx, rw = 32, rh = rw * FW / FL, x0 = CW - rw - 2.5, y0 = 2.5;   /* 오른쪽 위: 가까운 쪽 선수를 가리지 않게 */
    c.fillStyle = 'rgba(8,30,18,.5)'; c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = .25; c.fillRect(x0, y0, rw, rh); c.strokeRect(x0, y0, rw, rh);
    c.beginPath(); c.moveTo(x0 + rw / 2, y0); c.lineTo(x0 + rw / 2, y0 + rh); c.stroke();
    P.forEach(function (p) { c.fillStyle = p.team ? '#f1f3f7' : cfg.colUs; c.beginPath(); c.arc(x0 + (FL - p.y) / FL * rw, y0 + rh - p.x / FW * rh, .7, 0, 6.3); c.fill(); });
    c.fillStyle = '#ffd84a'; c.beginPath(); c.arc(x0 + clamp((FL - ball.y) / FL, 0, 1) * rw, y0 + rh - clamp(ball.x / FW, 0, 1) * rh, .6, 0, 6.3); c.fill();
  }
  function label(text, x, y, col, size) {
    var c = ctx; c.font = '700 ' + (size || 4.2) + 'px "Noto Sans KR", system-ui, sans-serif'; c.textAlign = 'center';
    var w = c.measureText(text).width + 3.4, h = (size || 4.2) * 1.4; x = clamp(x, w / 2 + 1, CW - w / 2 - 1); y = clamp(y, h, CH - 2);
    c.fillStyle = 'rgba(0,0,0,.62)'; c.beginPath(); c.rect(x - w / 2, y - h * .74, w, h); c.fill();
    c.fillStyle = col || '#fff'; c.fillText(text, x, y);
  }
  function loop(ts) {
    if (!cv || !cv.isConnected) { stop(); return; }
    var dt = last ? Math.min(.05, (ts - last) / 1000) : 0; last = ts;
    if (!paused && dt > 0) { var sp1 = clip && clip.play ? 1 : speed, n = Math.max(1, Math.round(sp1)); for (var i = 0; i < n; i++) update(dt * sp1 / n); }
    draw(); raf = requestAnimationFrame(loop);
  }

  return { mount: mount, stop: stop, flow: flow, event: event, busy: busy, pause: function (v) { paused = !!v; }, speed: function (v) { speed = v || 1; }, finish: function () { fin = true; }, names: names,
    bot: function (v) { bot = !!v; }, playing: playing, act: act,
    _state: function () { return { P: P, ball: ball, mode: mode, clip: clip, queue: queue, cam: { y: cam.l } }; } };
});
