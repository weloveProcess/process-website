/* 내가 감독이라면 — 경기 엔진(화면 없음 · 순수 셈).
   결과 = 선발의 능력치와 체력 + 전술과 상대의 상성 + 운. */
(function (root, f) { if (typeof module === 'object' && module.exports) module.exports = f(); else root.MG = f(); })(this, function () {
  var LINE = { GK: 'GK', CB: 'DF', FB: 'DF', DM: 'MF', CM: 'MF', AM: 'MF', W: 'FW', ST: 'FW' };
  var ROLE_KO = { GK: '골키퍼', CB: '센터백', FB: '풀백', DM: '수비형 미드필더', CM: '중앙 미드필더', AM: '공격형 미드필더', W: '윙어', ST: '스트라이커' };

  /* [역할, 왼쪽 %, 위 %] — 위가 상대 골문 */
  var FORMS = {
    '4-2-3-1': [['GK', 50, 91], ['FB', 13, 70], ['CB', 37, 75], ['CB', 63, 75], ['FB', 87, 70], ['DM', 36, 53], ['DM', 64, 53], ['W', 15, 29], ['AM', 50, 33], ['W', 85, 29], ['ST', 50, 11]],
    '4-3-3': [['GK', 50, 91], ['FB', 13, 70], ['CB', 37, 75], ['CB', 63, 75], ['FB', 87, 70], ['DM', 50, 56], ['CM', 28, 43], ['CM', 72, 43], ['W', 15, 21], ['ST', 50, 11], ['W', 85, 21]],
    '4-4-2': [['GK', 50, 91], ['FB', 13, 70], ['CB', 37, 75], ['CB', 63, 75], ['FB', 87, 70], ['W', 13, 42], ['CM', 37, 48], ['CM', 63, 48], ['W', 87, 42], ['ST', 36, 14], ['ST', 64, 14]],
    '3-4-3': [['GK', 50, 91], ['CB', 25, 74], ['CB', 50, 77], ['CB', 75, 74], ['FB', 10, 49], ['CM', 37, 52], ['CM', 63, 52], ['FB', 90, 49], ['W', 18, 22], ['ST', 50, 11], ['W', 82, 22]]
  };

  var NEAR = {
    'CB>FB': .88, 'FB>CB': .86, 'DM>CM': .96, 'CM>DM': .95, 'CM>AM': .94, 'AM>CM': .94, 'DM>AM': .86, 'AM>DM': .84,
    'AM>W': .93, 'W>AM': .93, 'W>ST': .91, 'ST>W': .88, 'FB>W': .86, 'W>FB': .82, 'DM>CB': .88, 'CB>DM': .86,
    'AM>ST': .88, 'ST>AM': .86, 'CM>W': .84, 'CM>FB': .82, 'FB>DM': .82
  };
  function fit(p, role) {
    if (p.p === role) return 1;
    if (p.a === role) return .98;
    if (p.p === 'GK' || role === 'GK') return .35;
    return NEAR[p.p + '>' + role] || .72;
  }
  function eff(p, role, st) { return p.o * fit(p, role) * (.8 + .2 * (st == null ? 100 : st) / 100); }

  /* 가장 잘 맞는 (자리, 선수) 짝부터 채운다 */
  function autoXI(players, form, stam, out) {
    var slots = FORMS[form], xi = new Array(slots.length), used = {}, left = slots.length, i, j;
    var pool = players.filter(function (p) { return !(out && out[p.id] > 0); });
    while (left > 0) {
      var best = -1, bi = -1, bp = null;
      for (i = 0; i < slots.length; i++) {
        if (xi[i]) continue;
        for (j = 0; j < pool.length; j++) {
          var p = pool[j]; if (used[p.id]) continue;
          var e = eff(p, slots[i][0], stam ? stam[p.id] : 100);
          if (slots[i][0] === 'GK' && p.p === 'GK') e += 50;
          if (stam && stam[p.id] < 60) e *= .9; /* 지친 선수는 쉬게 한다 */
          if (e > best) { best = e; bi = i; bp = p; }
        }
      }
      if (!bp) break;
      xi[bi] = bp.id; used[bp.id] = 1; left--;
    }
    return xi;
  }

  function avg(a) { if (!a.length) return 0; var s = 0; a.forEach(function (v) { s += v; }); return s / a.length; }

  /* xi = [{p, role, st}] */
  function ratings(xi) {
    var g = { GK: [], DF: [], MF: [], FW: [] }, wide = [], st = [], all = [], stam = [];
    xi.forEach(function (x) {
      var e = eff(x.p, x.role, x.st);
      g[LINE[x.role]].push(e); all.push(e); stam.push(x.st == null ? 100 : x.st);
      if (x.role === 'W' || x.role === 'FB') wide.push(e);
      if (x.role === 'ST') st.push(e);
    });
    var gk = avg(g.GK), df = avg(g.DF), mf = avg(g.MF), fw = avg(g.FW);
    return {
      att: .5 * fw + .35 * mf + .15 * df,
      def: .28 * gk + .42 * df + .22 * mf + .08 * fw,
      mid: mf, wide: avg(wide) || mf, air: avg(st) || fw, avg: avg(all), stam: avg(stam), gk: gk
    };
  }

  var WEAK = {
    slowBack: '수비 뒤 공간이 느립니다', weakWide: '측면 수비가 약합니다', weakPressure: '압박을 받으면 실수가 잦습니다',
    weakAir: '공중볼에 약합니다', narrow: '가운데로 몰려 측면이 빕니다'
  };
  var STRONG = {
    pressResist: '압박을 잘 벗겨 냅니다', fastCounter: '역습이 빠릅니다', aerial: '세트피스와 공중볼이 강합니다', possession: '공을 오래 지킵니다'
  };
  var TAC = {
    press: { q: '상대가 공을 가졌을 때', o: [['high', '앞에서 압박'], ['mid', '중간에서'], ['low', '내려서']] },
    build: { q: '우리가 공을 가졌을 때', o: [['short', '짧게 풀기'], ['wide', '측면으로'], ['long', '길게 한 번에']] },
    trans: { q: '공을 되찾은 순간', o: [['counter', '바로 역습'], ['keep', '공 지키기'], ['mixed', '상황 따라']] }
  };
  var BASE = 1.22, DIV = 15;
  var PRESS_COST = { high: 8, mid: 4, low: 0 };

  /* 기대 득점 · 실점과 «왜»를 낸다. home: true 홈 · false 원정 · null 중립 */
  function plan(r, opp, tac, home) {
    var lf = BASE * Math.exp((r.att - opp.def) / DIV), la = BASE * Math.exp((opp.att - r.def) / DIV);
    var good = [], bad = [];
    function G(m, goal, say) { lf *= m; good.push({ goal: goal, say: say }); }
    function B(m, goal, say) { la *= m; bad.push({ goal: goal, say: say }); }
    if (home === true) { lf *= 1.08; la *= .93; } else if (home === false) { lf *= .95; la *= 1.06; }

    if (tac.press === 'high') { lf *= 1.08; la *= .96; } else if (tac.press === 'low') { lf *= .88; la *= .86; }
    if (tac.trans === 'counter') { lf *= 1.06; la *= 1.04; } else if (tac.trans === 'keep') { lf *= .95; la *= .91; } else { la *= .98; }
    var unit = tac.build === 'short' ? r.mid : tac.build === 'wide' ? r.wide : r.air;
    lf *= 1 + (unit - r.avg) / 110;

    var w = opp.weak, s = opp.strong;
    if (w === 'weakPressure' && tac.press === 'high') G(1.22, '앞선 압박으로 공을 뺏어 {s} 득점', '앞선 압박이 상대 실수를 끌어냈습니다');
    if (w === 'slowBack' && tac.trans === 'counter') G(1.18, '되찾자마자 뒤 공간으로, {s} 마무리', '빠른 역습이 느린 뒤 공간을 찔렀습니다');
    if (w === 'slowBack' && tac.build === 'long') G(1.1, '긴 패스 한 번에 뒤 공간, {s} 득점', '긴 패스가 뒤 공간에 통했습니다');
    if (w === 'weakWide' && tac.build === 'wide') G(1.22, '측면을 허문 크로스, {s} 득점', '측면 공격이 약한 풀백을 흔들었습니다');
    if (w === 'narrow' && tac.build === 'wide') G(1.16, '빈 측면에서 올린 공을 {s} 마무리', '가운데로 몰린 상대의 측면이 비었습니다');
    if (w === 'narrow' && tac.build === 'short') { lf *= .92; bad.push({ say: '가운데가 막혀 짧은 패스가 끊겼습니다' }); }
    if (w === 'weakAir' && tac.build === 'long') G(1.22, '길게 띄운 공을 {s} 머리로', '긴 공이 공중볼에 약한 수비를 이겼습니다');

    if (s === 'pressResist' && tac.press === 'high') B(1.3, '압박이 벗겨지며 실점', '상대가 압박을 벗겨 내 뒤가 열렸습니다');
    if (s === 'fastCounter' && tac.press === 'high') B(1.25, '역습 한 번에 실점', '올라선 수비 뒤로 역습을 맞았습니다');
    if (s === 'fastCounter' && tac.press === 'low') { la *= .86; good.push({ say: '내려선 수비가 역습 길을 막았습니다' }); }
    if (s === 'fastCounter' && tac.trans === 'keep') { la *= .92; good.push({ say: '공을 지켜 역습 기회를 주지 않았습니다' }); }
    if (s === 'aerial' && tac.press === 'low') B(1.25, '세트피스에서 헤더 실점', '내려서다 세트피스를 많이 내줬습니다');
    if (s === 'possession' && tac.press === 'high') { lf *= 1.08; la *= 1.05; good.push({ goal: '높은 위치에서 끊어 {s} 득점', say: '점유하려는 상대를 앞에서 끊었습니다' }); }
    if (s === 'possession' && tac.press !== 'high') { lf *= .86; la *= 1.06; bad.push({ goal: '오래 끌려다니다 실점', say: '공을 오래 내줘 공격 기회가 적었습니다' }); }

    return { lf: lf, la: la, good: good, bad: bad };
  }

  function poisson(l, rng) { var L = Math.exp(-l), k = 0, p = 1; do { k++; p *= rng(); } while (p > L); return k - 1; }
  function pick(a, rng) { return a[Math.floor(rng() * a.length)]; }

  var GOAL_ANY = ['짧은 패스 끝에 {s} 득점', '{s}의 중거리 슛이 꽂힙니다', '코너킥에서 {s} 득점', '{s}, 침착한 마무리', '흘러나온 공을 {s} 밀어 넣습니다'];
  var CONC_ANY = ['수비 실수로 실점', '중거리 슛 실점', '페널티킥 실점', '코너킥에서 실점'];
  var SCORE_W = { ST: 6, W: 4.5, AM: 3, CM: 1.5, DM: .7, FB: .5, CB: .5, GK: 0 };

  function scorer(xi, rng) {
    var t = 0, i; for (i = 0; i < xi.length; i++) t += SCORE_W[xi[i].role] * xi[i].p.o;
    var r = rng() * t; for (i = 0; i < xi.length; i++) { r -= SCORE_W[xi[i].role] * xi[i].p.o; if (r <= 0) return xi[i].p; }
    return xi[xi.length - 1].p;
  }

  /* half 1 · 2. mood: 'same' · 'attack' · 'hold'(후반만). tired: 후반 체력 저하 */
  function playHalf(pl, xi, half, mood, tired, rng) {
    var lf = pl.lf / 2, la = pl.la / 2, ev = [], i;
    if (half === 2) {
      if (mood === 'attack') { lf *= 1.28; la *= 1.22; } else if (mood === 'hold') { lf *= .72; la *= .76; }
      if (tired) la *= 1.18;
    }
    var gf = poisson(lf, rng), ga = poisson(la, rng), base = half === 1 ? 1 : 46;
    var goalSay = pl.good.filter(function (x) { return x.goal; }), concSay = pl.bad.filter(function (x) { return x.goal; });
    for (i = 0; i < gf; i++) {
      var p = scorer(xi, rng), tx = goalSay.length && rng() < .6 ? pick(goalSay, rng).goal : pick(GOAL_ANY, rng);
      ev.push({ m: base + Math.floor(rng() * 45), us: true, who: p.id, text: tx.replace('{s}', p.n) });
    }
    for (i = 0; i < ga; i++) {
      var cx = half === 2 && tired && rng() < .5 ? '체력이 떨어진 뒤 공간을 내주며 실점' : concSay.length && rng() < .6 ? pick(concSay, rng).goal : pick(CONC_ANY, rng);
      ev.push({ m: base + Math.floor(rng() * 45), us: false, text: cx });
    }
    ev.sort(function (a, b) { return a.m - b.m; });
    return { gf: gf, ga: ga, ev: ev };
  }

  function shootout(r, opp, rng) {
    var p = .5 + (r.gk - 76) / 120 + (r.att - opp.att) / 300, us = 0, them = 0, n = 0;
    p = Math.max(.35, Math.min(.65, p));
    while (n < 5 || us === them) { if (rng() < .76 + (p - .5) / 3) us++; if (rng() < .76 - (p - .5) / 3) them++; n++; if (n > 12 && us === them) { if (rng() < p) us++; else them++; } }
    return [us, them];
  }

  /* 우리 팀이 끼지 않은 경기 */
  function simOther(a, b, home, rng) {
    var la = BASE * 1.08 * Math.exp((a.att - b.def) / DIV), lb = BASE * 1.08 * Math.exp((b.att - a.def) / DIV);
    if (home) { la *= 1.08; lb *= .93; }
    return [poisson(la, rng), poisson(lb, rng)];
  }

  function rating(gf, ga, r, opp, pl) {
    var v = 6 + (gf - ga) * .65 + ((opp.att + opp.def) / 2 - (r.att + r.def) / 2) / 9 + pl.good.length * .25 - pl.bad.length * .2;
    if (gf > ga) v += .5; else if (gf < ga) v -= .4;
    return Math.round(Math.max(3, Math.min(10, v)) * 10) / 10;
  }

  function row(i) { return { i: i, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }; }
  function addResult(t, a, b, ga, gb) {
    var A = t[a], B = t[b]; A.p++; B.p++; A.gf += ga; A.ga += gb; B.gf += gb; B.ga += ga;
    if (ga > gb) { A.w++; B.l++; A.pts += 3; } else if (ga < gb) { B.w++; A.l++; B.pts += 3; } else { A.d++; B.d++; A.pts++; B.pts++; }
  }
  function sorted(t) {
    return t.slice().sort(function (x, y) { return y.pts - x.pts || (y.gf - y.ga) - (x.gf - x.ga) || y.gf - x.gf || x.i - y.i; });
  }
  /* 팀 n 개의 두 바퀴 일정: [[홈, 원정]…] 의 배열 */
  function fixtures(n, rng) {
    var ids = [], i, r, rounds = [];
    for (i = 1; i < n; i++) ids.push(i);
    for (i = ids.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)), t = ids[i]; ids[i] = ids[j]; ids[j] = t; }
    for (r = 0; r < n - 1; r++) {
      var line = [0].concat(ids), ms = [];
      for (i = 0; i < n / 2; i++) { var a = line[i], b = line[n - 1 - i]; ms.push((r + i) % 2 ? [a, b] : [b, a]); }
      rounds.push(ms); ids.unshift(ids.pop());
    }
    return rounds.concat(rounds.map(function (ms) { return ms.map(function (m) { return [m[1], m[0]]; }); }));
  }

  return {
    LINE: LINE, ROLE_KO: ROLE_KO, FORMS: FORMS, WEAK: WEAK, STRONG: STRONG, TAC: TAC, PRESS_COST: PRESS_COST,
    fit: fit, eff: eff, autoXI: autoXI, ratings: ratings, plan: plan, playHalf: playHalf, shootout: shootout,
    simOther: simOther, rating: rating, row: row, addResult: addResult, sorted: sorted, fixtures: fixtures, poisson: poisson
  };
});
