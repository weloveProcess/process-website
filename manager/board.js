/* 내가 감독이라면 — 작전판(SVG).
   전술 화면: 고른 전술을 판 위에 그리고, 판의 구역 · 선을 눌러 고른다.
   경기 화면: 득점 · 실점 장면의 공 길을 재생한다.
   좌표는 0~100 퍼센트(위가 상대 골문) → X · Y 로 판 단위(100 × 124)로 바꾼다. */
(function (root, f) { root.MGBoard = f(root.MG); })(this, function (MG) {
  function X(x) { return +(4 + x * .92).toFixed(1); }
  function Y(y) { return +(4 + y * 1.16).toFixed(1); }
  var DEFS = '<defs>' + [['w', '#ffffff'], ['g', '#8dffbc'], ['r', '#ff9a9a']].map(function (c) {
    return '<marker id="ah-' + c[0] + '" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4.5" markerHeight="4.5" orient="auto"><path d="M0 0L10 5L0 10z" fill="' + c[1] + '"/></marker>';
  }).join('') + '</defs>';

  function pitch() {
    var s = '<rect width="100" height="124" class="gr"/>', i;
    for (i = 1; i < 8; i += 2) s += '<rect x="0" y="' + (4 + i * 14.5) + '" width="100" height="14.5" class="gr2"/>';
    s += '<g class="pl-lines"><rect x="4" y="4" width="92" height="116"/><line x1="4" y1="62" x2="96" y2="62"/><circle cx="50" cy="62" r="9"/>'
      + '<rect x="27" y="4" width="46" height="17"/><rect x="39" y="4" width="22" height="6.5"/><rect x="27" y="103" width="46" height="17"/><rect x="39" y="113.5" width="22" height="6.5"/>'
      + '<rect x="44" y="1.8" width="12" height="2.2"/><rect x="44" y="120" width="12" height="2.2"/></g>';
    return s;
  }
  function tok(x, y, c) { return '<circle cx="' + X(x) + '" cy="' + Y(y) + '" r="' + (/ sm/.test(c) ? 1.9 : 2.7) + '" class="t ' + c + '"/>'; }
  function ring(x, y) { return '<circle cx="' + X(x) + '" cy="' + Y(y) + '" r="4.3" class="ring"/>'; }
  function arr(x1, y1, x2, y2, c, dash) { return '<line x1="' + X(x1) + '" y1="' + Y(y1) + '" x2="' + X(x2) + '" y2="' + Y(y2) + '" class="a ' + c + '" marker-end="url(#ah-' + c + ')"' + (dash ? ' stroke-dasharray="2.2 1.6"' : '') + '/>'; }
  var LAB = [];   /* 글자는 선수 점 위에 — 맨 나중에 그린다 */
  function lab(x, y, text, c) { LAB.push(lab0(x, y, text, c)); return ''; }
  function lab0(x, y, text, c) { return '<text x="' + X(x) + '" y="' + Y(y) + '" class="lb ' + (c || '') + '" text-anchor="middle">' + text + '</text>'; }
  function zone(x0, y0, x1, y1, cls, k, v, name) {
    return '<rect x="' + X(x0) + '" y="' + Y(y0) + '" width="' + ((x1 - x0) * .92).toFixed(1) + '" height="' + ((y1 - y0) * 1.16).toFixed(1) + '" rx="1.2" class="z ' + cls + '"'
      + (k ? ' data-act="tac" data-k="' + k + '" data-v="' + v + '" role="button" tabindex="0" aria-label="' + name + '"' : '') + '/>';
  }
  function ours(form, lo, hi, tweak) {
    return MG.FORMS[form].map(function (s) {
      var p = { role: s[0], x: s[1], y: s[0] === 'GK' ? 94 : lo + (s[2] - 11) / 64 * (hi - lo) };
      if (tweak) tweak(p); return p;
    });
  }
  function drawUs(ps) { return ps.map(function (p) { return tok(p.x, p.y, p.role === 'GK' ? 'gk' : 'us'); }).join(''); }
  function drawOp(d, m, fw, gk) {
    var s = tok(50, gk, 'op');
    [16, 38, 62, 84].forEach(function (x) { s += tok(x, d, 'op') + tok(x, m, 'op'); });
    [38, 62].forEach(function (x) { s += tok(x, fw, 'op'); });
    return s;
  }
  function svg(inner, vb, cls) { var l = LAB.join(''); LAB = []; return '<svg class="bd ' + (cls || '') + '" viewBox="' + vb + '" role="img" aria-label="작전판">' + DEFS + pitch() + inner + l + '</svg>'; }
  function near(ps, x, y, n) {
    return ps.filter(function (p) { return p.role !== 'GK'; }).sort(function (a, b) { return Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y); }).slice(0, n);
  }

  /* ───── 공격: 구역을 눌러 공격 방향을 고른다 ───── */
  function att(form, t, o, roles) {
    var dl = { H: 30, M: 22, L: 15 }[o.b], s = '';
    var us = ours(form, 22, 62, function (p) {
      if (p.role === 'W') p.x = t.lane === 'wide' ? (p.x < 50 ? 7 : 93) : t.lane === 'half' ? (p.x < 50 ? 28 : 72) : (p.x < 50 ? 37 : 63);
      if (p.role === 'FB' && t.lane === 'wide') p.y -= 9;
      if (p.role === 'FB' && t.lane !== 'wide') p.x = p.x < 50 ? 9 : 91;
    });
    var weakWide = o.weak === 'weakWide' || o.weak === 'narrow';
    [[0, 18, 'wide', '측면'], [18, 38, 'half', '하프'], [38, 62, 'center', '중앙'], [62, 82, 'half', '하프'], [82, 100, 'wide', '측면']].forEach(function (z) {
      s += zone(z[0], 0, z[1], 60, (t.lane === z[2] ? 'on' : '') + (z[2] === 'wide' && weakWide ? ' weak' : ''), 'lane', z[2], '공격 방향 ' + z[3]);
      s += lab((z[0] + z[1]) / 2, 58, z[3], 'dim');
    });
    if (weakWide) s += lab(9, 3.6, '약점', 'g') + lab(91, 3.6, '약점', 'g');
    if (o.weak === 'slowBack') s += zone(8, 3, 92, dl - 3, 'weak off') + lab(50, Math.max(dl - 5, 7), '느린 뒤 공간', 'g');
    if (o.weak === 'weakAir') s += lab(50, 10, '공중볼 약함', 'g');
    if (o.weak === 'weakPressure') s += lab(50, dl + 5.5, '압박에 약함', 'g');
    var fw = dl + 26 + (o.pr === 'H' ? 8 : o.pr === 'L' ? -4 : 0);
    s += drawOp(dl, dl + 13, fw, 4);
    if (o.pr === 'H') s += arr(38, fw + 2, 38, fw + 8, 'r') + arr(62, fw + 2, 62, fw + 8, 'r') + lab(50, fw + 6, '강한 압박', 'r');
    var cbs = us.filter(function (p) { return p.role === 'CB'; });
    if (t.build !== 'long') cbs.slice(0, 2).forEach(function (c) { s += arr(c.x, c.y - 3, c.x + (50 - c.x) * .35, c.y - 12, 'w'); });
    if (t.build !== 'short') s += arr(50, 66, 50, t.build === 'long' ? 28 : 44, 'w', true);
    if (t.fin === 'cross') s += arr(91, 20, 57, 9, 'w') + lab(78, 11, '크로스');
    else if (t.fin === 'through') s += arr(46, dl + 19, 56, Math.max(dl - 6, 7), 'w', true) + lab(34, dl + 19, '침투 패스');
    else s += arr(50, dl + 21, 50, 5, 'w') + lab(64, dl + 15, '중거리 슛');
    (roles || []).forEach(function (r, i) {
      var p = us[i], k = r.role + ':' + r.k, c = p.x < 50 ? 1 : -1;
      if (k === 'FB:over') s += arr(p.x, p.y - 3, p.x, p.y - 13, 'w');
      else if (k === 'FB:inv') s += arr(p.x + c * 3, p.y - 2, p.x + c * 15, p.y - 9, 'w');
      else if (k === 'W:in') s += arr(p.x + c * 3, p.y - 2, p.x + c * 13, p.y - 8, 'w');
      else if (k === 'ST:drop') s += arr(p.x, p.y + 3, p.x, p.y + 10, 'w');
      else if (k === 'ST:run' || k === 'AM:shadow') s += arr(p.x, p.y - 3, p.x, p.y - 9, 'w');
    });
    return svg(s + drawUs(us), '0 0 100 84');
  }

  /* ───── 수비: 선을 눌러 압박 높이 · 수비 라인을 옮긴다 ───── */
  var PRESS_Y = [['high', 22, '앞에서'], ['mid', 36, '중간에서'], ['low', 50, '내려서']], LINE_Y = [['high', 62, '높게'], ['mid', 72, '중간'], ['deep', 82, '낮게']];
  function def(form, t, o) {
    var front = 36, line = 72, s = '';
    PRESS_Y.forEach(function (p) { if (p[0] === t.press) front = p[1]; });
    LINE_Y.forEach(function (p) { if (p[0] === t.line) line = p[1]; });
    var mid = (front + line) / 2;
    if (o.at === 'W') s += zone(0, front - 4, 18, line + 4, 'thr') + zone(82, front - 4, 100, line + 4, 'thr') + lab(9, front - 6, '상대 공격', 'r');
    else s += zone(36, front - 4, 64, line + 4, 'thr') + lab(50, front - 6, '상대 공격', 'r');
    function row(a, k, name, off) {
      a.forEach(function (p) {
        var y = p[1] + off, on = t[k] === p[0];
        s += '<line x1="4" x2="96" y1="' + Y(y) + '" y2="' + Y(y) + '" class="ln' + (on ? ' on' : '') + '"/>';
        s += zone(0, y - 4.5, 100, y + 4.5, 'tap', k, p[0], name + ' ' + p[2]);
        LAB.push('<text x="6" y="' + (Y(y) - 1.4) + '" class="lb ' + (on ? '' : 'dim') + '">' + (on ? name + ' · ' : '') + p[2] + '</text>');
      });
    }
    row(PRESS_Y, 'press', '압박', -4); row(LINE_Y, 'line', '수비 라인', 4);
    s += drawOp(Math.max(front - 13, 9), mid - 1, line - 5, 4);
    if (t.force === 'in') s += arr(7, mid + 5, 24, mid + 5, 'w') + arr(93, mid + 5, 76, mid + 5, 'w');
    else s += arr(42, mid + 5, 25, mid + 5, 'w') + arr(58, mid + 5, 75, mid + 5, 'w');
    return svg(s + drawUs(ours(form, front, line)), '0 0 100 124', 'tall');
  }

  /* ───── 전환 ───── */
  function tr(form, t, o) {
    var us = ours(form, 26, 66), s = drawOp(15, 30, 47, 4), n = +t.rest;
    var back = us.filter(function (p) { return p.role !== 'GK'; }).sort(function (a, b) { return b.y - a.y; }).slice(0, n);
    back.forEach(function (p) { s += ring(p.x, p.y); });
    s += lab(50, 74, '뒤에 ' + n + '명', '');
    var lx = 56, ly = 22;
    s += '<path d="M' + (X(lx) - 2) + ' ' + (Y(ly) - 2) + 'l4 4m0 -4l-4 4" class="xm"/>' + lab(lx + 21, ly + 1, '잃은 순간', 'r');
    if (t.lose === 'cp') near(us, lx, ly, 3).forEach(function (p) { s += arr(p.x, p.y, p.x + (lx - p.x) * .7, p.y + (ly - p.y) * .7, 'w'); });
    else if (t.lose === 'drop') near(us, lx, ly, 4).forEach(function (p) { s += arr(p.x, p.y + 3, p.x, p.y + 12, 'w'); });
    else s += lab(lx, ly + 6.5, '파울');
    var wx = 34, wy = 58;
    s += '<circle cx="' + X(wx) + '" cy="' + Y(wy) + '" r="1.7" class="ball"/>' + lab(wx - 16, wy + 1, '되찾은 순간', 'g');
    if (t.win === 'counter') s += arr(wx, wy, 60, 13, 'g', true);
    else if (t.win === 'keep') s += arr(wx, wy, wx + 20, wy + 1, 'g') + arr(wx + 20, wy + 4, wx + 3, wy + 5, 'g');
    else s += arr(wx, wy, 47, 38, 'g', true);
    return svg(s + drawUs(us), '0 0 100 124', 'tall');
  }

  /* ───── 세트피스: 구역을 눌러 코너킥 목표를 고른다 ───── */
  var CK = { near: [56, 1, 73, 13, '가까운 포스트'], far: [27, 1, 44, 13, '먼 포스트'], short: [77, 13, 94, 25, '짧게'] };
  function sp(form, t, o) {
    var s = '', k, z;
    for (k in CK) {
      z = CK[k];
      s += zone(z[0], z[1], z[2], z[3], (t.ck === k ? 'on' : 'pick') + (o.sp === k ? ' weak' : ''), 'ck', k, '공격 코너킥 ' + z[4]);
      s += lab((z[0] + z[2]) / 2, z[3] + 3.4, z[4] + (o.sp === k ? ' · 약점' : ''), o.sp === k ? 'g' : 'dim');
    }
    z = CK[t.ck];
    s += arr(99, .5, (z[0] + z[2]) / 2 + 2, (z[1] + z[3]) / 2, 'w', t.ck !== 'short');
    [[50, 1.5], [43, 6], [52, 7.5], [61, 5], [35, 8], [68, 9], [50, 14]].forEach(function (p) { s += tok(p[0], p[1], 'op sm'); });
    [[46, 11], [57, 12], [64, 8], [38, 12.5], [71, 15]].forEach(function (p) { s += tok(p[0], p[1], 'us sm'); });
    if (t.ck === 'short') s += tok(86, 18, 'us sm');
    return svg(s + '<circle cx="' + X(99) + '" cy="' + Y(.5) + '" r="1.6" class="ball"/>', '22 0 78 38');
  }

  function tactic(o) { return { att: att, def: def, tr: tr, sp: sp }[o.tab](o.form, MG.fill(o.tac), o.opp, o.roles); }
  var HINT = { att: '구역을 누르면 공격 방향이 바뀝니다', def: '선을 누르면 압박 높이와 수비 라인이 옮겨집니다', tr: '흰 고리가 공격할 때 뒤에 남는 선수입니다', sp: '구역을 누르면 코너킥 목표가 바뀝니다' };

  /* ───── 경기: 공 길 재생 ───── */
  function live(form) {
    return svg('<g id="mgop" class="mv">' + drawOp(16, 30, 43, 4) + '</g><g id="mgus" class="mv">' + drawUs(ours(form, 50, 85)) + '</g><g id="mgbg" class="mv"><circle id="mgball" r="1.9" class="ball" cx="50" cy="62"/></g><circle id="mgflash" r="0" class="flash" cx="50" cy="4"/>', '0 0 100 124', 'live');
  }
  var PATH = {
    cross: [[84, 46], [91, 17], [55, 9], [50, 0]], through: [[45, 48], [52, 31], [57, 12], [50, 0]], shot: [[42, 46], [50, 29], [50, 0]],
    counter: [[44, 86], [58, 52], [56, 17], [50, 0]], press: [[52, 24], [54, 12], [50, 0]], fk: [[37, 27], [50, 0]],
    'ck:near': [[99, .5], [62, 8], [52, 0]], 'ck:far': [[99, .5], [38, 8], [48, 0]], 'ck:short': [[99, .5], [85, 16], [58, 9], [50, 0]]
  };
  function play(host, e, quiet) {
    var ball = host && host.querySelector('#mgball'), fl = host && host.querySelector('#mgflash'), pts = (PATH[e.k] || PATH.shot).map(function (p) { return [X(p[0]), Y(e.us ? p[1] : 100 - p[1])]; });
    if (!ball) return;
    ball.parentNode.style.transition = 'none'; ball.parentNode.style.transform = 'none';
    var end = pts[pts.length - 1];
    function done() {
      ball.setAttribute('cx', end[0]); ball.setAttribute('cy', end[1]);
      fl.setAttribute('cx', end[0]); fl.setAttribute('cy', end[1]); fl.setAttribute('class', 'flash ' + (e.us ? 'us' : 'them') + (quiet ? '' : ' go'));
    }
    fl.setAttribute('class', 'flash');
    if (quiet || !window.requestAnimationFrame) { done(); return; }
    var t0 = null, dur = 850, seg = pts.length - 1;
    function step(ts) {
      if (!ball.isConnected) return;
      if (t0 == null) t0 = ts;
      var u = Math.min(1, (ts - t0) / dur) * seg, i = Math.min(seg - 1, Math.floor(u)), f = u - i, a = pts[i], b = pts[i + 1];
      ball.setAttribute('cx', (a[0] + (b[0] - a[0]) * f).toFixed(1)); ball.setAttribute('cy', (a[1] + (b[1] - a[1]) * f).toFixed(1));
      if (ts - t0 < dur) requestAnimationFrame(step); else done();
    }
    requestAnimationFrame(step);
  }

  /* 경기 흐름: v 가 클수록(−1~1) 우리가 밀고 올라간다 */
  function drift(host, v, rng) {
    var us = host && host.querySelector('#mgus'), op = host && host.querySelector('#mgop'), bg = host && host.querySelector('#mgbg'), ball = host && host.querySelector('#mgball');
    if (!us) return;
    var y = Math.max(-1, Math.min(1, v + (rng() - .5) * 1.5));
    us.style.transform = 'translateY(' + (-y * 13 - 4).toFixed(1) + 'px)'; op.style.transform = 'translateY(' + (-y * 9 + 2).toFixed(1) + 'px)';
    ball.setAttribute('cx', 50); ball.setAttribute('cy', 62);
    bg.style.transition = ''; bg.style.transform = 'translate(' + ((rng() - .5) * 60).toFixed(1) + 'px,' + (-y * 34 + (rng() - .5) * 14).toFixed(1) + 'px)';
  }

  return { tactic: tactic, live: live, play: play, drift: drift, HINT: HINT };
});
