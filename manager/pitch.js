/* 내가 감독이라면 — 경기 화면(캔버스).
   주요 장면(골 · 선방 · 골대)만 «실제 속도»로 보여 준다: 운동장은 105×68m, 선수는 가속 · 감속하며 뛰고(최고 약 8m/s),
   공은 굴러가며 느려지고 뜬 공은 포물선을 그린다. 카메라는 공을 따라간다. 장면 사이에는 한 팀이 뒤에서 공을 돌린다.
   결과(골 · 슛)는 engine.js 가 정하고, 여기는 그 장면을 그려 보일 뿐이다.
   좌표(m): x 0~68 · y 0~105(0 = 상대 골라인 · 105 = 우리 골라인). 팀 기준(%) 좌표는 제 골문이 100. */
(function (root, f) { if (typeof module === 'object' && module.exports) module.exports = f(); else root.MGPitch = f(); })(this, function () {
  var FW = 68, FL = 105, CW = 100, CH = 130, GX = 34, GOAL = 3.66;
  var cv = null, ctx = null, raf = 0, last = 0, T = 0, paused = false, speed = 1, fin = false;
  var P = [], ball = null, queue = [], mode = 'idle', clip = null, fade = 0, fadeTo = null, pops = [], cam = { x: 34, y: 52, h: 66 }, idle = null, net = 0, trail = [];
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
    cv.addEventListener('click', function () { if (mode === 'clip' && !fadeTo && fade <= 0) { pops = []; cut(); } });
    var dpr = Math.min(3, window.devicePixelRatio || 1), w = Math.min(host.clientWidth || 320, 420);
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
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; cv = null; ctx = null; P = []; queue = []; clip = null; }
  function names(a) { team(0).forEach(function (p, i) { p.name = a[i] || ''; }); }
  function flow(o) { for (var k in o) { if (k === 'us' || k === 'op') { var d = cfg.tm[k === 'us' ? 0 : 1]; for (var j in o[k]) d[j] = o[k][j]; } else cfg[k] = o[k]; } }
  function busy() { return !!cv && (queue.length > 0 || mode === 'clip' || !!fadeTo); }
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
    if (carrier && !carrier.job && !carrier.gk) { var g = carrier.team ? 1 : -1; goTo(carrier, carrier.x, carrier.y + g * 4, mode === 'idle' ? 1.6 : 3); }
    /* 수비: 가장 가까운 선수가 공을 막아서고(덤비지 않는다), 둘째가 뒤를 받치고, 나머지는 박스로 들어오는 공격수를 골문 쪽에서 붙는다 */
    var D = team(df).filter(function (p) { return !p.gk && !p.job; }), goal = { x: GX, y: df ? 0 : FL };
    if (!D.length) return;
    var hot = mode === 'clip' || (cfg.tm[df].block === 'high');
    D.sort(function (a, b) { return dist(a, focus) - dist(b, focus); });
    var gd = hyp(goal.x - focus.x, goal.y - focus.y) || 1, ux = (goal.x - focus.x) / gd, uy = (goal.y - focus.y) / gd, first = D[0], d1 = dist(first, focus);
    if (hot || d1 < 9) { var gap = mode === 'clip' ? (d1 > 5 ? 1.4 : 2.3) : 4.5; goTo(first, focus.x + ux * gap, focus.y + uy * gap, d1 > 5 ? 7.3 : 4.2); }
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
      if (p === ball.own && p.ctrl > 0) { wx *= .35; wy *= .35; }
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
    cam.x = ball.x; cam.y = ball.y; if (first) cam.h = 66;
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
    trail = []; mode = 'clip'; ball.shot = null; ball.first = null; ball.to = null; ball.z = 0; ball.vx = ball.vy = ball.vz = 0; pops = [];
    function setup(bx, by, holder, their) {
      var w = W(t, bx, by); ball.x = w.x; ball.y = w.y;
      if (their) { ball.team = 1 - t; place(t, ball, false); place(1 - t, ball, true); } else { ball.team = t; place(1 - t, ball, false); place(t, ball, true); }
      at(holder, bx, by); give(holder);
    }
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
    cam.x = ball.x; cam.y = ball.y;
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
    else if (s.res === 'goal') { ball.vx *= .12; ball.vy *= .12; ball.vz = 0; net = 1; pop('GOAL', true, t ? '#cfd6e4' : '#fff'); if (s.label) pop(s.label); clip.end = 2.6; celebrate(s); }
    else if (s.res === 'post') { pop('골대'); ball.vy = -ball.vy * .45; ball.vx = (ball.x > GX ? 1 : -1) * 5; ball.vz = 2.5; clip.end = 1.4; }
    else { clip.end = 1.1; }
  }
  function celebrate(s) {
    var t = s.team, w = s.who, cx = w.x > GX ? FW - 4 : 4, cy = t ? FL - 6 : 6;
    w.job = { go: { x: cx, y: cy }, sp: 7.5 };
    team(t).forEach(function (p) { if (p !== w && !p.gk) p.job = { go: { x: cx + (rnd() - .5) * 8, y: cy + (t ? -1 : 1) * (2 + rnd() * 8) }, sp: 6.4, after: .3 + rnd() * .5 }; });
    team(1 - t).forEach(function (p) { p.job = { go: { x: p.x, y: p.y }, sp: 1.2 }; });
  }
  function cut() { clip.end = 0; fadeTo = function () { startIdle(false); }; }

  function update(dt) {
    T += dt;
    pops.forEach(function (p) { p.t += dt; }); pops = pops.filter(function (p) { return p.t < (p.big ? 2.2 : 1.6); });
    if (net > 0) net -= dt;
    if (fadeTo) { fade += dt * 4; if (fade >= 1) { fade = 1; var f = fadeTo; fadeTo = null; f(); } }
    else if (fade > 0) fade = Math.max(0, fade - dt * 4);
    if (mode === 'idle' && !fadeTo) { if (queue.length) { var e = queue.shift(); fadeTo = function () { begin(e); }; } else if (fade <= 0) idleStep(dt); }
    else if (mode === 'clip' && !fadeTo) clipStep(dt);
    think(dt); move(dt); ballStep(dt);
    /* 카메라: 공을 따라가고, 장면에서는 골문 쪽을 조금 더 보여 준다 */
    var ch = mode === 'clip' ? (ball.shot ? 38 : 44) : 66, lead = mode === 'clip' ? (clip.team ? 7 : -7) : 0, cw = ch * CW / CH;
    cam.h += (ch - cam.h) * Math.min(1, dt * 2.5);
    var tx = clamp(ball.x, cw / 2 - 4, FW + 4 - cw / 2), ty = clamp(ball.y + lead, cam.h / 2 - 5, FL + 5 - cam.h / 2); if (cw >= FW + 8) tx = GX;
    cam.x += (tx - cam.x) * Math.min(1, dt * 3.2); cam.y += (ty - cam.y) * Math.min(1, dt * 3.2);
    if (fin && !busy() && !pops.length) paused = true;
  }

  /* ───────── 그리기 ───────── */
  function draw() {
    var c = ctx, sc = cv.width / CW, k = CH / cam.h, i;
    c.setTransform(sc, 0, 0, sc, 0, 0); c.fillStyle = '#0f4d2c'; c.fillRect(0, 0, CW, CH);
    c.setTransform(sc * k, 0, 0, sc * k, sc * (CW / 2 - cam.x * k), sc * (CH / 2 - cam.y * k));
    c.fillStyle = '#145c36'; c.fillRect(-6, -6, FW + 12, FL + 12);
    for (i = 0; i < 19; i++) { c.fillStyle = i % 2 ? '#1d7645' : '#1a6c3f'; c.fillRect(0, i * FL / 19, FW, FL / 19 + .05); }
    c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = .14; c.lineCap = 'butt';
    c.strokeRect(0, 0, FW, FL); line(0, FL / 2, FW, FL / 2); circle(GX, FL / 2, 9.15); dot(GX, FL / 2, .22);
    [0, 1].forEach(function (b) {
      var y0 = b ? FL : 0, s = b ? -1 : 1;
      c.strokeRect(GX - 20.16, b ? y0 - 16.5 : y0, 40.32, 16.5); c.strokeRect(GX - 9.16, b ? y0 - 5.5 : y0, 18.32, 5.5); dot(GX, y0 + s * 11, .2);
      c.beginPath(); c.arc(GX, y0 + s * 11, 9.15, b ? Math.PI + .64 : .64, b ? 2 * Math.PI - .64 : Math.PI - .64); c.stroke();
      [0, FW].forEach(function (x) { c.beginPath(); c.arc(x, y0, 1, 0, 6.3); c.stroke(); });
      /* 골대와 골망 */
      var ny = b ? y0 : y0 - 2, flash = net > 0 && Math.floor(net * 9) % 2 === 0;
      c.fillStyle = flash ? 'rgba(255,255,255,.75)' : 'rgba(255,255,255,.14)'; c.fillRect(GX - GOAL, ny, GOAL * 2, 2);
      c.save(); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = .05; for (var n = 1; n < 12; n++) line(GX - GOAL + n * GOAL / 6, ny, GX - GOAL + n * GOAL / 6, ny + 2); for (n = 1; n < 4; n++) line(GX - GOAL, ny + n * .5, GX + GOAL, ny + n * .5); c.restore();
      c.save(); c.strokeStyle = '#fff'; c.lineWidth = .22; c.strokeRect(GX - GOAL, ny, GOAL * 2, 2); c.restore();
    });
    /* 공 그림자 */
    c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(ball.x + ball.z * .35, ball.y + .16 + ball.z * .3, .46, .3, 0, 0, 6.3); c.fill();
    P.slice().sort(function (a, b) { return a.y - b.y; }).forEach(player);
    trail.push({ x: ball.x, y: ball.y - ball.z * .55 }); if (trail.length > 7) trail.shift();
    if (hyp(ball.vx, ball.vy) > 13 && !ball.own && trail.length > 2) { c.lineCap = 'round'; for (i = 1; i < trail.length; i++) { c.strokeStyle = 'rgba(255,255,255,' + (i / trail.length * .34).toFixed(2) + ')'; c.lineWidth = .16 + i * .07; line(trail[i - 1].x, trail[i - 1].y, trail[i].x, trail[i].y); } c.lineCap = 'butt'; }
    var bz = ball.z, br = .44 + bz * .06;
    c.fillStyle = '#fff'; c.strokeStyle = '#111'; c.lineWidth = .07; c.beginPath(); c.arc(ball.x, ball.y - bz * .55, br, 0, 6.3); c.fill(); c.stroke();
    /* 화면 좌표로 돌아와 글자 */
    c.setTransform(sc, 0, 0, sc, 0, 0);
    var o = ball.own || (mode === 'clip' ? ball.to : null); if (o && !o.team && o.name) label(o.name, CW / 2 + (o.x - cam.x) * k, CH / 2 + (o.y - cam.y) * k + 2.6 * k + 3);
    pops.forEach(function (p, n) {
      var a = p.t < .15 ? p.t / .15 : Math.max(0, 1 - (p.t - (p.big ? 1.7 : 1.1)) / .5); c.globalAlpha = Math.min(1, a);
      if (p.big) { c.font = '900 19px Montserrat, system-ui, sans-serif'; c.textAlign = 'center'; c.lineWidth = 1.8; c.strokeStyle = 'rgba(0,0,0,.6)'; c.strokeText(p.text, CW / 2, CH / 2 - 6); c.fillStyle = p.col; c.fillText(p.text, CW / 2, CH / 2 - 6); }
      else label(p.text, CW / 2, CH / 2 + 4 + n * 7, p.col, 4.6);
      c.globalAlpha = 1;
    });
    if (fade > 0) { c.fillStyle = 'rgba(6,10,8,' + fade.toFixed(2) + ')'; c.fillRect(0, 0, CW, CH); }
  }
  function line(a, b, x, y) { ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(x, y); ctx.stroke(); }
  function circle(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.stroke(); }
  function dot(x, y, r) { ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.fill(); }
  /* 위에서 본 선수: 그림자 · 발(뛰면 번갈아 나온다) · 어깨 · 머리 */
  function player(p) {
    var c = ctx, v = hyp(p.vx, p.vy), sw = Math.sin(p.step) * Math.min(.55, v * .09), kk = p.kickT > 0 ? .5 : 0;
    var col = p.gk ? (p.team ? '#35a7e0' : '#e3b21f') : p.team ? cfg.colOp : cfg.colUs, trim = p.team ? '#1d2433' : '#fff';
    c.save(); c.translate(p.x, p.y); c.scale(1.6, 1.6);   /* 실제 크기로는 휴대폰에서 안 보여서 키워 그린다 */
    c.fillStyle = 'rgba(0,0,0,.26)'; c.beginPath(); c.ellipse(.22, .3, .78, .52, 0, 0, 6.3); c.fill();
    c.rotate(p.face);
    if (p.job && p.job.dive && v > 3.2) c.scale(1.7, .78);   /* 몸을 날린다 */
    c.fillStyle = p.team ? '#20283a' : '#f4f1ea';
    c.beginPath(); c.ellipse(sw + kk + .1, -.26, .3, .17, 0, 0, 6.3); c.fill(); c.beginPath(); c.ellipse(-sw + .1, .26, .3, .17, 0, 0, 6.3); c.fill();
    c.fillStyle = col; c.strokeStyle = trim; c.lineWidth = .1;
    c.beginPath(); c.moveTo(-.3, -.36); c.quadraticCurveTo(-.36, -.64, 0, -.66); c.quadraticCurveTo(.38, -.64, .34, -.36); c.lineTo(.34, .36); c.quadraticCurveTo(.38, .64, 0, .66); c.quadraticCurveTo(-.36, .64, -.3, .36); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#e6c4a0'; c.beginPath(); c.arc(.07, 0, .27, 0, 6.3); c.fill();
    c.fillStyle = HAIR[(p.i * 7 + p.team * 3) % HAIR.length]; c.beginPath(); c.arc(.07, 0, .27, 1.2, 5.08); c.fill();
    c.restore();
  }
  var HAIR = ['#2b211b', '#1c1612', '#5a3d27', '#3a2a1e', '#8a6a3c', '#16110e'];
  function label(text, x, y, col, size) {
    var c = ctx; c.font = '700 ' + (size || 3.8) + 'px "Noto Sans KR", system-ui, sans-serif'; c.textAlign = 'center';
    var w = c.measureText(text).width + 3.4, h = (size || 3.8) * 1.4; x = clamp(x, w / 2 + 1, CW - w / 2 - 1); y = clamp(y, h, CH - 2);
    c.fillStyle = 'rgba(0,0,0,.62)'; c.beginPath(); c.rect(x - w / 2, y - h * .74, w, h); c.fill();
    c.fillStyle = col || '#fff'; c.fillText(text, x, y);
  }
  function loop(ts) {
    if (!cv || !cv.isConnected) { stop(); return; }
    var dt = last ? Math.min(.05, (ts - last) / 1000) : 0; last = ts;
    if (!paused && dt > 0) { var n = Math.max(1, Math.round(speed)); for (var i = 0; i < n; i++) update(dt * speed / n); }
    draw(); raf = requestAnimationFrame(loop);
  }

  return { mount: mount, stop: stop, flow: flow, event: event, busy: busy, pause: function (v) { paused = !!v; }, speed: function (v) { speed = v || 1; }, finish: function () { fin = true; }, names: names,
    _state: function () { return { P: P, ball: ball, mode: mode, clip: clip, queue: queue, cam: cam }; } };
});
