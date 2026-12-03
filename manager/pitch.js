/* 내가 감독이라면 — 경기 화면(캔버스). 22명이 공을 따라 움직인다.
   결과(골 · 슛)는 engine.js 가 정하고, 여기는 그 장면을 그려 보일 뿐이다.
   좌표: u 0~100(가로) · v 0~100(세로, 0 = 상대 골라인 · 100 = 우리 골라인). 팀 기준 좌표(f)는 제 골문이 100. */
(function (root, f) { if (typeof module === 'object' && module.exports) module.exports = f(); else root.MGPitch = f(); })(this, function () {
  var W = 100, H = 130, PX = 4, PY = 5, PW = 92, PH = 120;
  var cv = null, ctx = null, raf = 0, last = 0, T = 0, paused = false, speed = 1;
  var P = [], ball = null, script = null, queue = [], pops = [], celebrate = 0, reset = 0, flash = null, cool = 0, fin = false;
  var cfg = { poss: .5, pressUs: 1, pressOp: 1, line: 0, colUs: '#d11a2d', colOp: '#8a94a6' };
  function rnd() { return Math.random(); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function dist(a, b) { var x = a.x - b.x, y = a.y - b.y; return Math.sqrt(x * x + y * y); }
  /* 팀 기준 좌표 ↔ 운동장 좌표 */
  function wx(t, fx) { return t ? 100 - fx : fx; }
  function wy(t, fy) { return t ? 100 - fy : fy; }
  function fy(p) { return p.team ? 100 - p.y : p.y; }
  function team(t) { return P.filter(function (p) { return p.team === t; }); }
  function gk(t) { return team(t)[0]; }
  function nearest(t, pt, skipGk, not) { var b = null, bd = 1e9; team(t).forEach(function (p) { if ((skipGk && p.gk) || p === not) return; var d = dist(p, pt); if (d < bd) { bd = d; b = p; } }); return b; }
  function byRole(t, roles, side) {
    var c = team(t).filter(function (p) { return roles.indexOf(p.role) >= 0; });
    if (!c.length) c = team(t).filter(function (p) { return !p.gk; });
    if (side) { var s = c.filter(function (p) { return (p.hx - 50) * side * (t ? -1 : 1) > 0; }); if (s.length) c = s; }
    return c[Math.floor(rnd() * c.length)];
  }

  function mount(host, o) {
    stop(); if (!host) return;
    cv = document.createElement('canvas'); cv.className = 'pitchcv'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', '경기 화면');
    host.innerHTML = ''; host.appendChild(cv);
    var dpr = Math.min(3, window.devicePixelRatio || 1), w = host.clientWidth || 320; w = Math.min(w, 420);
    cv.style.width = w + 'px'; cv.style.height = Math.round(w * H / W) + 'px'; cv.width = Math.round(w * dpr); cv.height = Math.round(w * H / W * dpr);
    ctx = cv.getContext('2d'); ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
    if (o.colUs) cfg.colUs = o.colUs;
    P = []; pops = []; queue = []; script = null; celebrate = 0; flash = null; T = 0; fin = false; paused = false;
    [o.us, o.op].forEach(function (slots, t) {
      slots.forEach(function (s, i) {
        var p = { team: t, i: i, role: s[0], gk: s[0] === 'GK', name: (o.names && !t && o.names[i]) || '', hx: s[1], hy: s[2], ph: rnd() * 6.3, hold: 0, until: 1, ov: null, run: 0 };
        p.x = wx(t, p.hx); p.y = wy(t, 50 + (p.hy - 50) * .45 + 24); P.push(p);
      });
    });
    ball = { x: 50, y: 50, own: null, fly: null, z: 0, team: 0, dead: null };
    kickoff(o.start == null ? 0 : o.start, true);
    last = 0; raf = requestAnimationFrame(loop);
  }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; cv = null; ctx = null; P = []; queue = []; script = null; }
  function names(a) { team(0).forEach(function (p, i) { p.name = a[i] || ''; }); }
  function flow(o) { for (var k in o) cfg[k] = o[k]; }
  function busy() { return !!cv && (!!script || queue.length > 0 || celebrate > 0 || reset > 0); }
  function setPaused(v) { paused = !!v; }
  function setSpeed(v) { speed = v || 1; }
  function event(e) { if (!cv) return; queue.push(e); }

  function kickoff(t, instant) {
    script = null; ball.fly = null; ball.dead = null; ball.z = 0;
    P.forEach(function (p) { p.ov = null; p.run = 0; if (instant) { p.x = wx(p.team, p.hx); p.y = wy(p.team, p.gk ? 95 : 54 + (p.hy - 11) * .5); } });
    var k = team(t).filter(function (p) { return !p.gk; }).sort(function (a, b) { return a.hy - b.hy; })[0];
    if (instant) { k.x = 50; k.y = wy(t, 50.5); }
    k.ov = { x: 50, y: wy(t, 50.5), sp: 30 };
    ball.x = 50; ball.y = 50; give(k); reset = instant ? .5 : 1.5;
  }
  function give(p) { ball.own = p; ball.team = p.team; ball.fly = null; p.hold = 0; p.until = .55 + rnd() * .9; }
  function flyTo(x, y, to, v, lob, then) {
    var d = Math.sqrt((x - ball.x) * (x - ball.x) + (y - ball.y) * (y - ball.y));
    ball.fly = { x0: ball.x, y0: ball.y, x1: x, y1: y, t: 0, d: Math.max(.12, d / (v || 58)), to: to || null, lob: lob ? Math.min(1, d / 40) : 0, then: then || null };
    ball.own = null; ball.dead = null;
  }
  function pop(text, x, y, big, col) { pops.push({ text: text, x: x, y: y, t: 0, big: big, col: col }); }

  /* ── 평소 움직임 ── */
  function targets() {
    for (var t = 0; t < 2; t++) {
      var has = ball.team === t, bf = t ? 100 - ball.y : ball.y, bx = t ? 100 - ball.x : ball.x, mates = team(t);
      var shift = clamp((bf - 52) * .6, -30, 24) + (has ? -5 : 4) + (t ? 0 : cfg.line);
      if (script && script.team !== t) shift += 9;   /* 위험한 장면에서는 수비가 박스로 내려선다 */
      /* 오프사이드: 상대 맨 뒤 수비수보다 앞서 서지 않는다 */
      var lastDef = 100; team(1 - t).forEach(function (q) { if (!q.gk) { var qf = t ? q.y : 100 - q.y; lastDef = Math.min(lastDef, 100 - qf); } });
      mates.forEach(function (p) {
        var tfy, tfx;
        if (reset > 0) { tfx = p.hx; tfy = p.gk ? 95 : 54 + (p.hy - 11) * .5; p.sp = 26; }
        else if (p.gk) { tfy = bf > 38 ? 95 : 90; tfx = 50 + (bx - 50) * .12; p.sp = 7; }
        else {
          tfy = 50 + (p.hy - 50) * (has ? .74 : .6) + shift + (p.run > 0 ? -9 : 0);
          tfx = p.hx + (bx - 50) * (has ? .18 : .3); if (!has) tfx = 50 + (tfx - 50) * .82;
          tfy = clamp(tfy, Math.max(5, lastDef - 1), 93); tfx = clamp(tfx, 4, 96);
          tfx += Math.sin(T * .9 + p.ph) * 1.3; tfy += Math.cos(T * .7 + p.ph * 1.7) * 1.1;
          p.sp = p.run > 0 ? 14 : 9;
        }
        p.tx = wx(t, tfx); p.ty = wy(t, tfy);
      });
    }
    var c = ball.own;
    if (c && !script && reset <= 0) {
      var def = team(1 - c.team).filter(function (p) { return !p.gk; }).sort(function (a, b) { return dist(a, c) - dist(b, c); });
      var n = c.team === 0 ? cfg.pressOp : cfg.pressUs;
      for (var i = 0; i < n && i < def.length; i++) { def[i].tx = c.x; def[i].ty = c.y; def[i].sp = 13.5; }
      if (!c.gk) { c.ty = c.y + (c.team ? 6 : -6); c.tx = c.x + (c.hx - (c.team ? 100 - c.x : c.x)) * .08 * (c.team ? -1 : 1); c.sp = 6.5; }
    }
  }
  function move(dt) {
    P.forEach(function (p) {
      var tx = p.tx, ty = p.ty, sp = p.sp;
      if (p.ov) { tx = p.ov.x; ty = p.ov.y; sp = p.ov.sp; }
      var dx = tx - p.x, dy = ty - p.y, d = Math.sqrt(dx * dx + dy * dy), st = sp * dt;
      if (d <= st) { p.x = tx; p.y = ty; } else { p.x += dx / d * st; p.y += dy / d * st; }
      if (p.run > 0) p.run -= dt;
    });
  }
  function carrier(dt) {
    var c = ball.own; if (!c) return;
    c.hold += dt; if (cool > 0) cool -= dt;
    var opp = nearest(1 - c.team, c, true), d = opp ? dist(opp, c) : 99, q = c.team === 0 ? clamp(.44 * (1 - cfg.poss), .1, .36) : clamp(.44 * cfg.poss, .1, .36);
    if (d < 1.9 && c.hold > .4 && cool <= 0 && !c.gk) { cool = .7; if (rnd() < q * .6) { give(opp); return; } c.until = Math.min(c.until, c.hold + .12); }
    if (d < 4) c.until = Math.min(c.until, .3 + (c.ph % .3));
    if (c.hold >= c.until) pass(c, q);
  }
  function pass(c, q) {
    var cf = fy(c), best = null, bw = 0;
    team(c.team).forEach(function (m) {
      if (m === c) return; var d = dist(m, c); if (d < 6 || d > 50) return;
      var gain = cf - fy(m), w = (gain > 2 ? 1.5 + gain / 20 : gain > -6 ? 1 : .6) * (d < 30 ? 1 : .5) * (.5 + rnd());
      if (m.gk) { if (cf < 68) return; w *= .3; }
      if (cf < 26 && gain > 2) w *= .25; if (cf < 13 && gain > 0) w = 0;
      var o = nearest(1 - c.team, m, true); if (o && dist(o, m) < 2.6) w *= .5;
      if (w > bw) { bw = w; best = m; }
    });
    if (!best) { c.until = c.hold + .3; return; }
    var d2 = dist(best, c), lob = d2 > 30;
    if (rnd() < 14 / 100 && cf < 60) { var r = team(c.team).filter(function (p) { return !p.gk && p !== c && p !== best && fy(p) < cf; }); if (r.length) r[Math.floor(rnd() * r.length)].run = 1.6; }
    if (rnd() < q + (lob ? .08 : 0)) {
      var o2 = nearest(1 - c.team, best, false), px = c.x + (best.x - c.x) * .74, py = c.y + (best.y - c.y) * .74;
      o2.ov = { x: px, y: py, sp: 24 }; flyTo(px, py, o2, lob ? 48 : 58, lob); return;
    }
    var lx = best.x + (best.tx - best.x) * .4, ly = best.y + (best.ty - best.y) * .4;
    best.ov = { x: lx, y: ly, sp: 16 }; flyTo(lx, ly, best, lob ? 48 : 58, lob);
  }
  function fly(dt) {
    var f = ball.fly; if (!f) return;
    f.t += dt; var u = Math.min(1, f.t / f.d);
    ball.x = f.x0 + (f.x1 - f.x0) * u; ball.y = f.y0 + (f.y1 - f.y0) * u; ball.z = f.lob * Math.sin(u * Math.PI);
    if (u >= 1) { ball.fly = null; ball.z = 0; if (f.to) { f.to.ov = null; give(f.to); } if (f.then) f.then(); }
  }

  /* ── 장면(슛 · 골 · 파울 …) ── */
  function begin(e) {
    if (e.t === 'foul' || e.t === 'off' || e.t === 'yc') { tag(e); return; }
    var t = e.us ? 0 : 1, s = rnd() < .5 ? 1 : -1, k = e.k || 'shot', st = [], a, b, c;
    function X(dx) { return 50 + dx * s; }
    if (k === 'cross') { a = byRole(t, ['W', 'FB'], s); b = byRole(t, ['ST', 'W', 'AM']); if (b === a) b = byRole(t, ['ST', 'CM', 'AM']); st = [['pass', a, X(38), 34], ['carry', X(42), 12], ['pass', b, X(4), 9, 1], ['shoot']]; }
    else if (k === 'through') { a = byRole(t, ['AM', 'CM', 'DM']); b = byRole(t, ['ST', 'W']); st = [['pass', a, X(-4), 40], ['pass', b, X(8), 17], ['carry', X(5), 11], ['shoot']]; }
    else if (k === 'counter') { a = byRole(t, ['DM', 'CM', 'CB']); b = byRole(t, ['W', 'ST'], s); c = byRole(t, ['ST', 'AM', 'W']); if (c === b) c = byRole(t, ['ST', 'AM', 'CM']); st = [['pass', a, 50, 68], ['pass', b, X(30), 34, 1], ['pass', c, X(6), 15], ['shoot']]; }
    else if (k === 'press') { a = byRole(t, ['ST', 'AM', 'W']); st = [['theirs', X(12), 21], ['tackle', a], ['carry', X(6), 13], ['shoot']]; }
    else if (k === 'fk') { a = byRole(t, ['AM', 'W', 'CM']); st = [['dead', a, X(-13), 27, .8], ['shoot']]; }
    else if (k.indexOf('ck') === 0) {
      a = byRole(t, ['FB', 'W', 'AM']); b = byRole(t, ['CB', 'ST']); if (b === a) b = byRole(t, ['ST', 'CM']);
      st = [['dead', a, X(48), 1.5, .7]];
      if (k === 'ck:short') { c = byRole(t, ['W', 'CM', 'AM']); if (c === a || c === b) c = byRole(t, ['DM', 'CM', 'FB']); st.push(['pass', c, X(36), 12], ['pass', b, X(-3), 8, 1]); }
      else st.push(['pass', b, X(k === 'ck:near' ? 7 : -7), 8, 1]);
      st.push(['shoot']);
    }
    else { a = byRole(t, ['AM', 'CM', 'W', 'ST']); st = [['pass', a, X(10), 30], ['shoot']]; }
    script = { e: e, team: t, steps: st, k: 0, on: false, w: 0, s: s };
    /* 나머지 공격수는 박스로 들어간다 */
    team(t).forEach(function (p) { if (!p.gk && ['ST', 'W', 'AM'].indexOf(p.role) >= 0) p.ov = { x: wx(t, 50 + (p.hx - 50) * .5), y: wy(t, 9 + rnd() * 9), sp: 14 }; });
  }
  function tag(e) {
    var x = clamp(ball.x, 12, 88), y = clamp(ball.y, 8, 92);
    if (e.t === 'yc') pop('경고', x, y, false, '#f2c230'); else pop(e.t === 'foul' ? '파울' : '오프사이드', x, y, false, '#fff');
    if (e.t === 'off') { var g = gk(e.us ? 1 : 0); ball.x = g.x; ball.y = g.y; give(g); }
  }
  function step(dt) {
    var sc = script, s = sc.steps[sc.k], t = sc.team, o = ball.own; sc.w += dt;
    if (!s) { end(); return; }
    function next() { sc.k++; sc.on = false; sc.w = 0; }
    if (s[0] === 'pass') {
      if (!sc.on) { sc.on = true; var x = wx(t, s[2]), y = wy(t, s[3]); s[1].ov = { x: x, y: y, sp: 22 }; var need = Math.sqrt((x - s[1].x) * (x - s[1].x) + (y - s[1].y) * (y - s[1].y)) / 22; flyTo(x, y, s[1], s[4] ? 46 : 60, s[4]); ball.fly.d = Math.max(ball.fly.d, need * .92); }
      else if (!ball.fly) { ball.team = t; next(); }
    } else if (s[0] === 'carry') {
      if (!sc.on) { sc.on = true; if (o) o.ov = { x: wx(t, s[1]), y: wy(t, s[2]), sp: 15 }; }
      else if (!o || sc.w > 1.6 || dist(o, o.ov || o) < 1.2) next();
    } else if (s[0] === 'dead') {
      if (!sc.on) { sc.on = true; var dx = wx(t, s[2]), dy = wy(t, s[3]); ball.fly = null; ball.own = null; ball.dead = { x: dx, y: dy }; ball.x = dx; ball.y = dy; ball.team = t; s[1].ov = { x: dx, y: dy + (t ? -2 : 2), sp: 24 }; }
      else if (sc.w > s[4] && (dist(s[1], ball) < 3.5 || sc.w > 1.8)) { give(s[1]); ball.dead = null; next(); }
    } else if (s[0] === 'theirs') {
      if (!sc.on) { sc.on = true; var q = nearest(1 - t, { x: wx(t, s[1]), y: wy(t, s[2]) }, true); q.ov = { x: wx(t, s[1]), y: wy(t, s[2]), sp: 22 }; flyTo(q.ov.x, q.ov.y, q, 58); }
      else if (!ball.fly) next();
    } else if (s[0] === 'tackle') {
      if (o) s[1].ov = { x: o.x, y: o.y, sp: 22 };
      if (!o || dist(s[1], o) < 2 || sc.w > 1.5) { give(s[1]); next(); }
    } else if (s[0] === 'shoot') {
      if (!sc.on) { sc.on = true; shoot(sc); }
    }
  }
  function shoot(sc) {
    var t = sc.team, e = sc.e, res = e.t ? e.res : 'goal', g = gk(1 - t), side = rnd() < .5 ? 1 : -1, x, y, from = ball.own;
    if (from) { ball.x = from.x; ball.y = from.y; }
    if (res === 'goal') { x = 50 + side * (1 + rnd() * 3.6); y = -2.4; g.ov = { x: wx(t, 50 - side * 1.5), y: wy(t, 2.5), sp: 12 }; }
    else if (res === 'save') { x = 50 + side * rnd() * 3.5; y = 2.6; g.ov = { x: wx(t, x), y: wy(t, y), sp: 30 }; }
    else if (res === 'wide') { x = 50 + side * (7.5 + rnd() * 4); y = -3; }
    else if (res === 'post') { x = 50 + side * 5.6; y = .2; }
    else { var bx = t ? 100 - ball.x : ball.x, by = t ? 100 - ball.y : ball.y; x = bx + (50 - bx) * .45; y = by * .5; }
    var d = nearest(1 - t, { x: wx(t, x), y: wy(t, Math.max(y, 6)) }, true);
    if (res === 'block' && d) d.ov = { x: wx(t, x), y: wy(t, y), sp: 28 };
    flyTo(wx(t, x), wy(t, y), null, 85, false, function () {
      if (res === 'goal') { flash = { t: 0, team: t }; pop('GOAL', 50, 50, true, t ? '#cfd6e4' : '#fff'); if (e.label) pop(e.label, 50, 59, false, '#fff'); celebrate = 1.5; sc.goal = true; script = null; clearOv(); return; }
      if (res === 'save') { pop('선방', wx(t, x), wy(t, 9), false, '#fff'); give(g); }
      else if (res === 'post') { pop('골대', wx(t, x), wy(t, 8), false, '#fff'); flyTo(wx(t, 50 + side * 14), wy(t, 11), d, 50); }
      else if (res === 'block') { if (d) give(d); }
      else { ball.x = g.x; ball.y = g.y; give(g); }
      end();
    });
  }
  function clearOv() { P.forEach(function (p) { p.ov = null; }); }
  function end() { script = null; clearOv(); if (ball.own) ball.own.until = ball.own.hold + .7; }

  function update(dt) {
    T += dt;
    pops.forEach(function (p) { p.t += dt; }); pops = pops.filter(function (p) { return p.t < (p.big ? 1.5 : 1.1); });
    if (flash) { flash.t += dt; if (flash.t > 1.4) flash = null; }
    if (celebrate > 0) { celebrate -= dt; if (celebrate <= 0) kickoff(1 - ball.team, false); }
    else if (reset > 0) { reset -= dt; if (reset <= 0) clearOv(); }
    else if (script) step(dt);
    else if (queue.length) begin(queue.shift());
    else if (!ball.fly) carrier(dt);
    targets(); move(dt); fly(dt);
    var o = ball.own;
    if (o && !ball.fly) { var dir = o.team ? 1 : -1; ball.x = o.x + Math.sin(T * 9) * .25; ball.y = o.y + dir * 1.5; }
    if (ball.dead && !ball.fly) { ball.x = ball.dead.x; ball.y = ball.dead.y; }
    if (fin && !busy() && !pops.length) paused = true;   /* 종료 휘슬: 남은 장면까지만 보여 주고 멈춘다 */
  }

  /* ── 그리기 ── */
  function X(u) { return PX + u * PW / 100; }
  function Y(v) { return PY + v * PH / 100; }
  function draw() {
    var c = ctx, i;
    c.clearRect(0, 0, W, H);
    c.fillStyle = '#15613a'; c.fillRect(0, 0, W, H);
    for (i = 0; i < 10; i++) { c.fillStyle = i % 2 ? '#1c7446' : '#1a6b40'; c.fillRect(PX, PY + i * PH / 10, PW, PH / 10 + .05); }
    c.strokeStyle = 'rgba(255,255,255,.72)'; c.lineWidth = .45; c.strokeRect(PX, PY, PW, PH);
    c.beginPath(); c.moveTo(PX, Y(50)); c.lineTo(PX + PW, Y(50)); c.stroke();
    c.beginPath(); c.arc(X(50), Y(50), 9, 0, 6.3); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.arc(X(50), Y(50), .6, 0, 6.3); c.fill();
    [0, 1].forEach(function (b) {
      var s = b ? -1 : 1, y0 = b ? Y(100) : Y(0);
      c.strokeRect(X(21), b ? y0 - 18 : y0, X(79) - X(21), 18); c.strokeRect(X(37), b ? y0 - 6.5 : y0, X(63) - X(37), 6.5);
      c.beginPath(); c.arc(X(50), y0 + s * 12.5, 8, b ? 3.85 : .7, b ? 5.58 : 2.44); c.stroke();
      c.fillStyle = flash && flash.team === b && Math.floor(flash.t * 8) % 2 === 0 ? 'rgba(255,255,255,.85)' : 'rgba(255,255,255,.18)';
      c.fillRect(X(44.4), b ? y0 : y0 - 3, X(55.6) - X(44.4), 3); c.strokeRect(X(44.4), b ? y0 : y0 - 3, X(55.6) - X(44.4), 3);
    });
    /* 선수: 먼 쪽부터 */
    P.slice().sort(function (a, b) { return a.y - b.y; }).forEach(function (p) {
      var x = X(p.x), y = Y(p.y), own = ball.own === p;
      c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(x + .5, y + 1.6, 2.5, 1.1, 0, 0, 6.3); c.fill();
      c.fillStyle = p.gk ? (p.team ? '#3aa6dc' : '#e0b020') : p.team ? cfg.colOp : cfg.colUs;
      c.beginPath(); c.arc(x, y, 2.45, 0, 6.3); c.fill();
      c.lineWidth = own ? .9 : .55; c.strokeStyle = p.team ? '#1c2230' : '#fff'; c.stroke();
    });
    /* 공 가진 우리 선수 이름 */
    var o = ball.own; if (o && !o.team && o.name && !ball.fly) { label(o.name, X(o.x), Y(o.y) + 6.2); }
    /* 공 */
    var bx = X(ball.x), by = Y(ball.y), z = ball.z || 0;
    c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(bx + z * 1.5, by + .9 + z * 2.5, 1.3, .7, 0, 0, 6.3); c.fill();
    c.fillStyle = '#fff'; c.strokeStyle = '#111'; c.lineWidth = .35; c.beginPath(); c.arc(bx, by - z * 5, 1.35 + z * .7, 0, 6.3); c.fill(); c.stroke();
    pops.forEach(function (p) {
      var a = p.t < .15 ? p.t / .15 : Math.max(0, 1 - (p.t - (p.big ? 1.1 : .7)) / .4);
      c.globalAlpha = Math.min(1, a);
      if (p.big) { c.font = '900 17px Montserrat, system-ui, sans-serif'; c.textAlign = 'center'; c.lineWidth = 1.6; c.strokeStyle = 'rgba(0,0,0,.6)'; c.strokeText(p.text, X(p.x), Y(p.y)); c.fillStyle = p.col; c.fillText(p.text, X(p.x), Y(p.y)); }
      else label(p.text, X(p.x), Y(p.y) - 5 - p.t * 2, p.col);
      c.globalAlpha = 1;
    });
  }
  function label(text, x, y, col) {
    var c = ctx; c.font = '700 3.6px "Noto Sans KR", system-ui, sans-serif'; c.textAlign = 'center';
    var w = c.measureText(text).width + 3; x = clamp(x, w / 2 + 1, W - w / 2 - 1);
    c.fillStyle = 'rgba(0,0,0,.62)'; rr(x - w / 2, y - 3.6, w, 5, 1.6); c.fill();
    c.fillStyle = col || '#fff'; c.fillText(text, x, y);
  }
  function rr(x, y, w, h, r) { var c = ctx; c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function loop(ts) {
    if (!cv || !cv.isConnected) { stop(); return; }
    var dt = last ? Math.min(.05, (ts - last) / 1000) : 0; last = ts;
    if (!paused && dt > 0) { var n = speed > 2 ? 2 : 1; for (var i = 0; i < n; i++) update(dt * speed / n); }
    draw(); raf = requestAnimationFrame(loop);
  }

  return { mount: mount, stop: stop, flow: flow, event: event, busy: busy, pause: setPaused, speed: setSpeed, finish: function () { fin = true; }, names: names,
    _state: function () { return { P: P, ball: ball, script: script, queue: queue }; }, _update: update };
});
