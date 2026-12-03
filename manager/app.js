/* 내가 감독이라면 — 화면. 진행은 이 기기(localStorage)에만 저장한다. */
(function () {
  'use strict';
  var D = window.MGDATA, MG = window.MG, BD = window.MGBoard, KEY = 'process_manager_v1';
  var app = document.getElementById('app'), S = null, timer = null, rng = Math.random;
  var STAGE = { group: '조별리그', r16: '16강', qf: '8강', sf: '4강', f: '결승' };
  var NEXT = { r16: 'qf', qf: 'sf', sf: 'f' };
  var GMD = [[[0, 1], [2, 3]], [[0, 2], [1, 3]], [[0, 3], [1, 2]]];
  var LINES = [['GK', '골키퍼'], ['DF', '수비'], ['MF', '미드필더'], ['FW', '공격']];
  var REC = { kr: 24, mu: 18 };
  var quiet = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function T() { return D[S.mode]; }
  function P(id) { var s = T().squad; for (var i = 0; i < s.length; i++) if (s[i].id === id) return s[i]; return null; }
  function squad() { return S.squad.map(P); }
  function h(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { S.unsaved = true; } }
  function load() { try { var r = localStorage.getItem(KEY); var o = r ? JSON.parse(r) : null; if (!o || o.v !== 1 || !D[o.mode]) return null; o.tac = MG.fill(o.tac); if (o.m && !o.m.pl.ph) o.m = null, o.scr = o.scr === 'live' || o.scr === 'result' ? 'hub' : o.scr; return o; } catch (e) { return null; } }
  function wipe() { try { localStorage.removeItem(KEY); } catch (e) { S = null; } }
  function pickOne(a) { return a[Math.floor(rng() * a.length)]; }
  function power(o) { return Math.round((o.att + o.def) / 2); }

  /* ───── 새 게임 ───── */
  function newGame(mode) {
    S = { v: 1, mode: mode, squad: [], st: {}, out: {}, form: '4-2-3-1', xi: [], tac: MG.fill({}), tab: 'att', log: [], scr: 'hub', m: null, end: null };
    var t = T();
    if (t.pick) {
      var gk = t.squad.filter(function (p) { return p.p === 'GK'; }).slice(0, 3);
      var rest = t.squad.filter(function (p) { return p.p !== 'GK'; }).sort(function (a, b) { return b.o - a.o; }).slice(0, t.pick - gk.length);
      S.squad = gk.concat(rest).map(function (p) { return p.id; });
      S.scr = 'pick';
    } else {
      S.squad = t.squad.map(function (p) { return p.id; });
      begin();
    }
    save(); render();
  }
  function begin() {
    var t = T(), i;
    S.squad.forEach(function (id) { S.st[id] = 100; });
    if (S.mode === 'kr') {
      var pot = function (n) { var a = []; t.opps.forEach(function (o, i) { if (o.pot === n) a.push(i); }); return a; };
      var g = [pickOne(pot(2)), pickOne(pot(3)), pickOne(pot(4))];
      S.kr = { g: g, t: [0, 1, 2, 3].map(MG.row), md: 0, stage: 'group', faced: g.slice(), ko: -1 };
    } else {
      var rows = []; for (i = 0; i < 20; i++) rows.push(MG.row(i));
      S.mu = { fx: MG.fixtures(20, rng), t: rows, rd: 0 };
    }
    fixXI(true); S.scr = 'hub';
  }
  function fixXI(force) {
    var slots = MG.FORMS[S.form], ok = !force && S.xi.length === slots.length, seen = {};
    if (ok) S.xi.forEach(function (id) { if (!id || seen[id] || S.squad.indexOf(id) < 0 || S.out[id] > 0) ok = false; seen[id] = 1; });
    if (!ok) S.xi = MG.autoXI(squad(), S.form, S.st, S.out);
  }
  function xiObjs() { var slots = MG.FORMS[S.form]; return S.xi.map(function (id, i) { return { p: P(id), role: slots[i][0], st: S.st[id] }; }); }

  function nextMatch() {
    var t = T();
    if (S.mode === 'kr') {
      var k = S.kr;
      if (k.stage === 'group') { var oi = GMD[k.md][0][1]; return { opp: t.opps[k.g[oi - 1]], home: null, label: '조별리그 ' + (k.md + 1) + '차전', ko: false, ti: oi }; }
      return { opp: t.opps[k.ko], home: null, label: STAGE[k.stage], ko: true };
    }
    var m = null; S.mu.fx[S.mu.rd].forEach(function (x) { if (x[0] === 0 || x[1] === 0) m = x; });
    var home = m[0] === 0, ti = home ? m[1] : m[0];
    return { opp: t.opps[ti - 1], home: home, label: (S.mu.rd + 1) + '라운드 · ' + (home ? '홈' : '원정'), ko: false, ti: ti };
  }
  function drawKo(stage) {
    var t = T(), pots = { r16: [3, 2], qf: [2], sf: [1], f: [1] }[stage], a = [], b = [];
    t.opps.forEach(function (o, i) { if (S.kr.faced.indexOf(i) >= 0) return; b.push(i); if (pots.indexOf(o.pot) >= 0) a.push(i); });
    var i = pickOne(a.length ? a : b); S.kr.faced.push(i); return i;
  }

  /* ───── 경기 ───── */
  function kick() {
    fixXI(false);
    var xi = xiObjs(), r = MG.ratings(xi), nm = nextMatch(), pl = MG.plan(r, nm.opp, S.tac, nm.home);
    S.m = { label: nm.label, opp: nm.opp, ko: nm.ko, home: nm.home, ti: nm.ti, r: r, pl: pl, h1: MG.playHalf(pl, xi, 1, 'same', false, rng), h2: null, pk: null, done: false };
    S.scr = 'live'; save(); render();
  }
  function second(mood) {
    var m = S.m, xi = xiObjs();
    m.pl = MG.plan(m.r, m.opp, S.tac, m.home); /* 하프타임에 바꾼 전술로 */
    m.tired = m.r.stam - (MG.cost(S.tac) - 20) * 1.5 < 72;
    m.mood = mood;
    m.h2 = MG.playHalf(m.pl, xi, 2, mood, m.tired, rng);
    var gf = m.h1.gf + m.h2.gf, ga = m.h1.ga + m.h2.ga;
    if (m.ko && gf === ga) m.pk = MG.shootout(m.r, m.opp, rng);
    finalize(); S.scr = 'live'; save(); if (!document.getElementById('tl')) { app.className = 'app s-live'; app.innerHTML = vLive(); } renderLive(2);
  }
  function finalize() {
    var m = S.m, gf = m.h1.gf + m.h2.gf, ga = m.h1.ga + m.h2.ga, t = T(), cost = MG.cost(S.tac);
    var win = gf > ga || (m.pk && m.pk[0] > m.pk[1]);
    m.gf = gf; m.ga = ga; m.win = win; m.rating = MG.rating(gf, ga, m.r, m.opp, m.pl); m.hurt = [];
    S.log.push({ opp: m.opp.n, gf: gf, ga: ga, pk: m.pk, rating: m.rating, label: m.label, win: win });
    Object.keys(S.out).forEach(function (id) { if (--S.out[id] <= 0) delete S.out[id]; });
    S.xi.forEach(function (id) {
      if (S.st[id] < 45 && rng() < .22) { S.out[id] = 2; m.hurt.push(P(id).n); }
      S.st[id] = Math.max(25, S.st[id] - cost);
    });
    S.squad.forEach(function (id) { S.st[id] = Math.min(100, S.st[id] + REC[S.mode]); });

    if (S.mode === 'kr') {
      var k = S.kr;
      if (k.stage === 'group') {
        MG.addResult(k.t, 0, m.ti, gf, ga);
        var o = GMD[k.md][1], a = t.opps[k.g[o[0] - 1]], b = t.opps[k.g[o[1] - 1]], rs = MG.simOther(a, b, false, rng);
        MG.addResult(k.t, o[0], o[1], rs[0], rs[1]);
        if (++k.md === 3) {
          var sorted = MG.sorted(k.t), rank = 0; sorted.forEach(function (x, i) { if (x.i === 0) rank = i + 1; });
          if (rank <= 2 || (rank === 3 && k.t[0].pts >= 4)) { k.stage = 'r16'; k.ko = drawKo('r16'); k.rank = rank; }
          else finish('조별리그 탈락');
        }
      } else if (win) {
        if (k.stage === 'f') finish('우승'); else { k.stage = NEXT[k.stage]; k.ko = drawKo(k.stage); }
      } else finish(k.stage === 'f' ? '준우승' : STAGE[k.stage]);
    } else {
      var u = S.mu;
      u.fx[u.rd].forEach(function (x) {
        if (x[0] === 0) MG.addResult(u.t, 0, x[1], gf, ga);
        else if (x[1] === 0) MG.addResult(u.t, x[0], 0, ga, gf);
        else { var r2 = MG.simOther(t.opps[x[0] - 1], t.opps[x[1] - 1], true, rng); MG.addResult(u.t, x[0], x[1], r2[0], r2[1]); }
      });
      if (++u.rd === u.fx.length) {
        var pos = 0; MG.sorted(u.t).forEach(function (x, i) { if (x.i === 0) pos = i + 1; });
        finish(pos === 1 ? '리그 우승' : '리그 ' + pos + '위');
      }
    }
    m.done = true;
  }
  function finish(title) {
    var w = 0, d = 0, l = 0, rt = 0;
    S.log.forEach(function (x) { if (x.gf > x.ga) w++; else if (x.gf < x.ga) l++; else d++; rt += x.rating; });
    S.end = { title: title, rec: w + '승 ' + d + '무 ' + l + '패', n: S.log.length, rating: Math.round(rt / S.log.length * 10) / 10, pts: S.mode === 'mu' ? S.mu.t[0].pts : null };
  }

  /* ───── 그리기 ───── */
  function bar(title, sub) { return '<header class="bar"><button class="back" data-act="home" aria-label="처음으로">‹</button><div><b>' + h(title) + '</b>' + (sub ? '<span>' + h(sub) + '</span>' : '') + '</div></header>'; }
  function stCls(v) { return v < 50 ? 'low' : v < 70 ? 'mid' : ''; }

  function vHome() {
    var sv = load(), s = '<section class="hero"><p class="eyebrow">PROCESS GAME</p><h1>내가<br><em>감독</em>이라면</h1><p class="lead">선발 11명과 전술 세 가지를 고르면 경기가 시작됩니다. 한 경기 1분.</p></section>';
    if (sv && !sv.end) s += '<button class="card resume" data-act="resume"><span class="tag">이어서 하기</span><b>' + h(D[sv.mode].name) + '</b><small>' + sv.log.length + '경기 진행</small></button>';
    s += '<button class="card team" data-act="new" data-mode="kr"><i class="kit kr"></i><b>대한민국</b><small>26명을 뽑아 조별리그 3경기와 토너먼트를 치릅니다. 지면 끝.</small><span class="tag">대회 · 최대 7경기</span></button>';
    s += '<button class="card team" data-act="new" data-mode="mu"><i class="kit mu"></i><b>맨유</b><small>리그 38경기를 이어 갑니다. 체력을 나눠 써야 시즌을 버팁니다.</small><span class="tag">시즌 · 38경기</span></button>';
    s += '<p class="fine">진행은 이 기기에 저장됩니다. 팬이 만든 시뮬레이션이며 구단 · 협회 · 대회와 공식 제휴가 없습니다. 선수 능력치는 재미를 위한 임의의 값입니다.</p>';
    s += '<a class="out" href="../index.html">PROCESS 홈으로</a>';
    return s;
  }

  function vPick() {
    var t = T(), n = S.squad.length, gk = 0, s = bar('소집 명단', t.pick + '명을 뽑습니다');
    S.squad.forEach(function (id) { if (P(id).p === 'GK') gk++; });
    s += '<div class="list">';
    LINES.forEach(function (L) {
      s += '<h3>' + L[1] + '</h3>';
      t.squad.forEach(function (p) {
        if (MG.LINE[p.p] !== L[0]) return;
        var on = S.squad.indexOf(p.id) >= 0;
        s += '<button class="prow' + (on ? ' on' : '') + '" data-act="toggle" data-id="' + p.id + '" aria-pressed="' + on + '"><span class="pos">' + p.p + '</span><b>' + h(p.n) + '</b><span class="num">' + p.o + '</span><span class="chk">' + (on ? '소집' : '') + '</span></button>';
      });
    });
    var ok = n === t.pick && gk >= 2;
    s += '</div><footer class="dock"><span class="count' + (ok ? '' : ' warn') + '">' + n + ' / ' + t.pick + (gk < 2 ? ' · 골키퍼 2명 이상' : '') + '</span><button class="btn" data-act="confirm"' + (ok ? '' : ' disabled') + '>명단 확정</button></footer>';
    return s;
  }

  function table() {
    var t = T(), rows, names, s = '<table class="tb"><thead><tr><th></th><th>팀</th><th>경기</th><th>득실</th><th>승점</th></tr></thead><tbody>';
    if (S.mode === 'kr') { rows = MG.sorted(S.kr.t); names = [t.name].concat(S.kr.g.map(function (i) { return t.opps[i].n; })); }
    else { rows = MG.sorted(S.mu.t); names = [t.name].concat(t.opps.map(function (o) { return o.n; })); }
    rows.forEach(function (r, i) {
      var gd = r.gf - r.ga;
      s += '<tr' + (r.i === 0 ? ' class="me"' : '') + '><td>' + (i + 1) + '</td><td>' + h(names[r.i]) + '</td><td>' + r.p + '</td><td>' + (gd > 0 ? '+' : '') + gd + '</td><td>' + r.pts + '</td></tr>';
    });
    return s + '</tbody></table>';
  }
  function oppCard(nm, full) {
    var o = nm.opp, s = '<div class="opp"><span class="tag">' + h(nm.label) + '</span><b>' + h(o.n) + '</b><span class="pw">전력 ' + power(o) + '</span>'
      + '<p><i class="g">약점</i>' + MG.WEAK[o.weak] + '</p><p><i class="r">강점</i>' + MG.STRONG[o.strong] + '</p>';
    if (full) s += '<p><i>수비</i>' + MG.SCOUT.b[o.b] + '</p><p><i>압박</i>' + MG.SCOUT.pr[o.pr] + '</p><p><i>공격</i>' + MG.SCOUT.at[o.at] + '</p><p><i>코너킥 수비</i>' + MG.SCOUT.sp[o.sp] + '</p>';
    return s + '</div>';
  }
  function vHub() {
    var t = T(), nm = nextMatch(), s = bar(t.name, S.mode === 'mu' ? (S.mu.rd) + ' / 38 경기' : STAGE[S.kr.stage]);
    s += oppCard(nm, true);
    var tired = squad().filter(function (p) { return S.st[p.id] < 70 || S.out[p.id]; }).sort(function (a, b) { return S.st[a.id] - S.st[b.id]; }).slice(0, 6);
    if (tired.length) {
      s += '<div class="box"><h3>몸 상태</h3><div class="chips">';
      tired.forEach(function (p) { s += '<span class="chip ' + (S.out[p.id] ? 'low' : stCls(S.st[p.id])) + '">' + h(p.n) + ' ' + (S.out[p.id] ? '부상 ' + S.out[p.id] + '경기' : S.st[p.id]) + '</span>'; });
      s += '</div></div>';
    }
    if (S.mode === 'kr' && S.kr.stage !== 'group') {
      s += '<div class="box"><h3>토너먼트</h3><p class="path">' + ['r16', 'qf', 'sf', 'f'].map(function (k) { return '<span' + (k === S.kr.stage ? ' class="now"' : '') + '>' + STAGE[k] + '</span>'; }).join('<i>›</i>') + '</p></div>';
    } else s += '<div class="box"><h3>' + (S.mode === 'kr' ? '조별리그' : '순위') + '</h3><div class="scroll">' + table() + '</div></div>';
    if (S.log.length) {
      s += '<div class="box"><h3>지난 경기</h3><ul class="logs">';
      S.log.slice(-5).reverse().forEach(function (x) { s += '<li><span>' + h(x.label) + '</span><b>' + h(x.opp) + '</b><em class="' + (x.gf > x.ga || x.win ? 'w' : x.gf < x.ga || x.pk ? 'l' : 'd') + '">' + x.gf + ':' + x.ga + (x.pk ? ' (PK ' + x.pk[0] + ':' + x.pk[1] + ')' : '') + '</em></li>'; });
      s += '</ul></div>';
    }
    return s + '<footer class="dock"><button class="btn" data-act="go" data-scr="lineup">선발 짜기</button></footer>';
  }

  function pitch(tap) {
    var slots = MG.FORMS[S.form], s = '<div class="pitch"><span class="circle"></span>';
    S.xi.forEach(function (id, i) {
      var p = P(id), f = MG.fit(p, slots[i][0]), st = S.st[id];
      s += '<' + (tap ? 'button data-act="slot" data-i="' + i + '"' : 'div') + ' class="pl' + (slots[i][0] === 'GK' ? ' gk' : '') + (f < .9 ? ' off' : '') + ' ' + stCls(st) + '" style="left:' + slots[i][1] + '%;top:' + slots[i][2] + '%"><i>' + slots[i][0] + '</i><u>' + h(p.n) + '</u></' + (tap ? 'button' : 'div') + '>';
    });
    return s + '</div>';
  }
  function vLineup() {
    fixXI(false);
    var nm = nextMatch(), r = MG.ratings(xiObjs()), s = bar('선발 11명', nm.label + ' · ' + nm.opp.n);
    s += '<div class="chips forms">' + Object.keys(MG.FORMS).map(function (f) { return '<button class="chip' + (f === S.form ? ' on' : '') + '" data-act="form" data-f="' + f + '">' + f + '</button>'; }).join('') + '</div>';
    s += pitch(true);
    s += '<div class="meter"><span>공격 <b>' + Math.round(r.att) + '</b></span><span>수비 <b>' + Math.round(r.def) + '</b></span><span>체력 <b>' + Math.round(r.stam) + '</b></span><span>상대 <b>' + power(nm.opp) + '</b></span></div>';
    s += '<p class="fine">자리를 누르면 선수를 바꿉니다. 점선은 제 포지션이 아닌 선수, 주황 · 빨강은 지친 선수입니다.</p>';
    return s + '<footer class="dock two"><button class="btn ghost" data-act="auto">자동 선발</button><button class="btn" data-act="go" data-scr="tactics">전술 고르기</button></footer>';
  }
  function sheet(i) {
    var role = MG.FORMS[S.form][i][0], cur = S.xi[i];
    var list = squad().slice().sort(function (a, b) { return MG.eff(b, role, S.st[b.id]) - MG.eff(a, role, S.st[a.id]); });
    var s = '<div class="shade" data-act="close"></div><div class="sheet" role="dialog" aria-label="선수 고르기"><h3>' + MG.ROLE_KO[role] + '<button class="x" data-act="close" aria-label="닫기">✕</button></h3><div class="list">';
    list.forEach(function (p) {
      var inXI = S.xi.indexOf(p.id) >= 0, out = S.out[p.id] > 0, f = MG.fit(p, role);
      s += '<button class="prow' + (p.id === cur ? ' on' : '') + '" data-act="put" data-i="' + i + '" data-id="' + p.id + '"' + (out ? ' disabled' : '') + '><span class="pos' + (f < .9 ? ' off' : '') + '">' + p.p + '</span><b>' + h(p.n) + '</b><span class="num">' + p.o + '</span><span class="st ' + stCls(S.st[p.id]) + '">' + (out ? '부상' : '체력 ' + S.st[p.id]) + '</span><span class="chk">' + (p.id === cur ? '지금' : inXI ? '선발' : '') + '</span></button>';
    });
    return s + '</div></div>';
  }

  function vTactics() {
    var half = S.m && S.m.h1 && !S.m.done, nm = half ? { opp: S.m.opp, label: S.m.label } : nextMatch(), tab = S.tab || 'att';
    var s = bar(half ? '후반 전술' : '전술', nm.label + ' · ' + nm.opp.n);
    s += '<details class="scout"' + (S.scoutOpen ? ' open' : '') + '><summary><b>' + h(nm.opp.n) + ' 분석</b><span>' + MG.WEAK[nm.opp.weak] + '</span></summary>' + oppCard(nm, true) + '</details>';
    s += '<div class="presets"><span>한 번에</span>' + MG.PRESETS.map(function (p, i) { return '<button class="chip" data-act="preset" data-i="' + i + '">' + p[0] + '</button>'; }).join('') + '</div>';
    s += '<div class="tabs" role="tablist">' + MG.TABS.map(function (t) { return '<button role="tab" aria-selected="' + (t[0] === tab) + '" class="tab' + (t[0] === tab ? ' on' : '') + '" data-act="tab" data-t="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>';
    s += '<div class="bdwrap">' + BD.tactic({ form: S.form, tac: S.tac, opp: nm.opp, tab: tab }) + '<p>' + BD.HINT[tab] + '</p></div>';
    MG.TAC[tab].forEach(function (q) {
      s += '<div class="q"><h3>' + q.q + '</h3><div class="opts n' + q.o.length + '">' + q.o.map(function (o) { return '<button class="opt' + (S.tac[q.k] === o[0] ? ' on' : '') + '" data-act="tac" data-k="' + q.k + '" data-v="' + o[0] + '" aria-pressed="' + (S.tac[q.k] === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div></div>';
    });
    s += '<div class="sum">' + MG.TABS.map(function (t) { return '<p><b>' + t[1] + '</b>' + MG.TAC[t[0]].map(function (q) { var l = ''; q.o.forEach(function (o) { if (o[0] === S.tac[q.k]) l = o[1]; }); return l; }).join(' · ') + '</p>'; }).join('') + '</div>';
    s += '<p class="fine">앞에서 압박하거나 즉시 압박을 쓰면 체력이 더 빨리 떨어집니다. 전술은 다음 경기에도 그대로 남습니다.</p>';
    if (half) return s + '<footer class="dock"><button class="btn" data-act="mood" data-v="same">후반 시작</button></footer>';
    return s + '<footer class="dock two"><button class="btn ghost" data-act="go" data-scr="lineup">선발 다시</button><button class="btn" data-act="kick">경기 시작</button></footer>';
  }

  function evLi(e) { return '<li class="' + (e.us ? 'us' : 'them') + '"><b>' + e.m + '′</b><span>' + h(e.text) + (e.sp ? '<i class="spt">세트피스</i>' : '') + '</span></li>'; }
  function vLive() { return bar(S.m.label, T().name + ' · ' + S.m.opp.n) + '<div class="score"><span id="sf">0</span><i>:</i><span id="sa">0</span><p id="clock">전반</p></div><div class="bdwrap" id="lb">' + BD.live(S.form) + '</div><ul class="tl" id="tl"></ul><div id="after"></div>'; }
  function renderLive(half) {
    var m = S.m, hv = half === 1 ? m.h1 : m.h2, tl = document.getElementById('tl'), sf = document.getElementById('sf'), sa = document.getElementById('sa');
    if (!tl) { render(); return; }
    var f = half === 1 ? 0 : m.h1.gf, a = half === 1 ? 0 : m.h1.ga, i = 0;
    if (half === 2) tl.innerHTML = m.h1.ev.map(evLi).join('') + '<li class="sep">후반</li>';
    sf.textContent = f; sa.textContent = a;
    document.getElementById('after').innerHTML = '';
    document.getElementById('clock').textContent = half === 1 ? '전반' : '후반';
    function step() {
      if (i < hv.ev.length) {
        var e = hv.ev[i++]; if (e.us) f++; else a++;
        tl.insertAdjacentHTML('beforeend', evLi(e)); sf.textContent = f; sa.textContent = a;
        BD.play(document.getElementById('lb'), e, fast);
        
        return true;
      }
      clearInterval(timer); timer = null; after(half); return false;
    }
    clearInterval(timer);
    var fast = quiet || (half === 1 && m.seen1);
    if (fast) { while (step()); } else timer = setInterval(step, hv.ev.length ? 1500 : 400);
  }
  function after(half) {
    var m = S.m, el = document.getElementById('after'); if (!el) return;
    if (half === 1) {
      document.getElementById('clock').textContent = '전반 종료'; m.seen1 = true;
      if (!m.h1.ev.length) document.getElementById('tl').innerHTML = '<li class="sep">득점 없이 전반이 끝났습니다</li>';
      el.innerHTML = '<div class="box half"><h3>후반은 어떻게 할까요</h3><div class="opts"><button class="opt" data-act="mood" data-v="same">그대로</button><button class="opt" data-act="mood" data-v="attack">더 공격적으로</button><button class="opt" data-act="mood" data-v="hold">지키기</button></div><button class="btn ghost" data-act="go" data-scr="tactics">전술 바꾸기</button></div>';
    } else {
      document.getElementById('clock').textContent = m.pk ? '승부차기 ' + m.pk[0] + ' : ' + m.pk[1] : '경기 종료';
      el.innerHTML = '<footer class="dock"><button class="btn" data-act="go" data-scr="result">결과 보기</button></footer>';
    }
    el.scrollIntoView({ block: 'nearest' });
  }

  var GRADE = { ok: '통했습니다', so: '무난했습니다', no: '막혔습니다' };
  function vResult() {
    var m = S.m, res = m.gf > m.ga || (m.pk && m.win) ? ['승리', 'w'] : m.gf < m.ga || m.pk ? ['패배', 'l'] : ['무승부', 'd'];
    var s = bar(m.label, '경기 종료') + '<div class="final"><span class="res ' + res[1] + '">' + res[0] + '</span><div class="score big"><span>' + m.gf + '</span><i>:</i><span>' + m.ga + '</span></div><p>' + h(T().name) + ' · ' + h(m.opp.n) + (m.pk ? ' · 승부차기 ' + m.pk[0] + ':' + m.pk[1] : '') + '</p></div>';
    var ev = m.h1.ev.concat(m.h2.ev);
    if (ev.length) s += '<ul class="tl">' + ev.map(evLi).join('') + '</ul>';
    s += '<div class="box note"><h3>감독 평점 <b>' + m.rating.toFixed(1) + '</b></h3>';
    MG.TABS.forEach(function (t) {
      var p = m.pl.ph[t[0]], g = MG.grade(p.v), seen = {};
      s += '<div class="phase ' + g + '"><h4>' + t[1] + '<em>' + GRADE[g] + '</em></h4>';
      p.say.forEach(function (x) { if (seen[x.t]) return; seen[x.t] = 1; s += '<p class="' + (x.ok ? 'ok' : 'no') + '">' + x.t + '</p>'; });
      s += '</div>';
    });
    if (m.tired) s += '<p class="no">후반에 체력이 떨어졌습니다. 덜 지친 선수를 쓰거나 압박을 낮춰 보세요.</p>';
    if (m.hurt.length) s += '<p class="no">부상: ' + h(m.hurt.join(', ')) + ' · 2경기 결장</p>';
    s += '</div>';
    return s + '<footer class="dock"><button class="btn" data-act="next">' + (S.end ? '최종 성적 보기' : '다음 경기') + '</button></footer>';
  }

  function vEnd() {
    var e = S.end, t = T(), s = bar(t.name, '최종 성적');
    s += '<div class="endcard"><p class="eyebrow">내가 ' + h(t.name) + ' 감독이라면</p><h2>' + h(e.title) + '</h2><p class="rec">' + e.n + '경기 ' + e.rec + (e.pts != null ? ' · 승점 ' + e.pts : '') + '</p><p class="rt">감독 평점 <b>' + e.rating.toFixed(1) + '</b></p></div>';
    if (S.mode === 'mu') s += '<div class="box"><h3>최종 순위</h3><div class="scroll">' + table() + '</div></div>';
    s += '<div id="shot"></div>';
    s += '<footer class="dock two"><button class="btn ghost" data-act="share">결과 카드 만들기</button><button class="btn" data-act="again">다시 하기</button></footer>';
    s += '<a class="out" href="https://processstudio.netlify.app/" target="_blank" rel="noopener">PROCESS STUDIO에서 전술 더 깊게 짜기 ↗</a>';
    return s;
  }

  function card() {
    var e = S.end, t = T(), c = document.createElement('canvas'), x = c.getContext('2d'), f = '"Noto Sans KR", sans-serif';
    c.width = 1080; c.height = 1350;
    x.fillStyle = '#070708'; x.fillRect(0, 0, 1080, 1350);
    x.fillStyle = t.color; x.fillRect(0, 0, 1080, 18);
    x.fillStyle = '#85878d'; x.font = '600 40px Montserrat, ' + f; x.fillText('PROCESS GAME', 80, 150);
    x.fillStyle = '#f1efea'; x.font = '700 64px ' + f; x.fillText('내가 ' + t.name + ' 감독이라면', 80, 260);
    x.font = '900 190px ' + f; var size = 190; while (x.measureText(e.title).width > 920 && size > 80) { size -= 10; x.font = '900 ' + size + 'px ' + f; }
    x.fillText(e.title, 80, 620);
    x.fillStyle = '#c7c5bf'; x.font = '500 56px ' + f; x.fillText(e.n + '경기 ' + e.rec + (e.pts != null ? ' · 승점 ' + e.pts : ''), 80, 760);
    x.fillText('감독 평점 ' + e.rating.toFixed(1), 80, 850);
    x.fillStyle = '#85878d'; x.font = '400 36px ' + f; x.fillText('팬이 만든 시뮬레이션 · 공식 제휴 없음', 80, 1250);
    return c;
  }
  function share() {
    var c = card(), box = document.getElementById('shot');
    c.toBlob(function (b) {
      if (!b) { box.innerHTML = '<p class="fine">이 기기에서는 그림을 만들지 못했습니다.</p>'; return; }
      var file = null; try { file = new File([b], 'process-manager.png', { type: 'image/png' }); } catch (e) { file = null; }
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title: '내가 감독이라면' }).catch(function () { show(b); });
      } else show(b);
    }, 'image/png');
    function show(b) {
      var u = URL.createObjectURL(b);
      box.innerHTML = '<img class="shot" alt="결과 카드" src="' + u + '"><a class="btn ghost dl" download="process-manager.png" href="' + u + '">그림 저장</a>';
      box.scrollIntoView({ block: 'nearest' });
    }
  }

  function render() {
    clearInterval(timer); timer = null;
    var scr = S ? S.scr : 'home';
    if (S && scr === 'live' && S.m && S.m.done) scr = S.scr = 'result';
    app.className = 'app s-' + scr;
    app.innerHTML = { home: vHome, pick: vPick, hub: vHub, lineup: vLineup, tactics: vTactics, live: vLive, result: vResult, end: vEnd }[scr]();
    window.scrollTo(0, 0);
    if (scr === 'live') renderLive(1);
    var me = app.querySelector('.scroll .me'); if (me) me.closest('.scroll').scrollTop = Math.max(0, me.offsetTop - 130);
  }

  /* ───── 누르기 ───── */
  app.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-act]'); if (!b || b.disabled) return;
    var a = b.getAttribute('data-act'), id = b.getAttribute('data-id'), i;
    if (a === 'home') { S = null; render(); }
    else if (a === 'resume') { S = load(); if (S) render(); }
    else if (a === 'new') newGame(b.getAttribute('data-mode'));
    else if (a === 'again') { var md = S.mode; wipe(); newGame(md); }
    else if (a === 'toggle') { i = S.squad.indexOf(id); if (i >= 0) S.squad.splice(i, 1); else if (S.squad.length < T().pick) S.squad.push(id); save(); var y = window.scrollY; render(); window.scrollTo(0, y); }
    else if (a === 'confirm') { begin(); save(); render(); }
    else if (a === 'go') { S.scr = b.getAttribute('data-scr'); save(); render(); }
    else if (a === 'form') { S.form = b.getAttribute('data-f'); fixXI(true); save(); render(); }
    else if (a === 'auto') { fixXI(true); save(); render(); }
    else if (a === 'slot') { app.insertAdjacentHTML('beforeend', sheet(+b.getAttribute('data-i'))); }
    else if (a === 'close') { closeSheet(); }
    else if (a === 'put') { i = +b.getAttribute('data-i'); var j = S.xi.indexOf(id); if (j >= 0) S.xi[j] = S.xi[i]; S.xi[i] = id; save(); render(); }
    else if (a === 'tac') { S.tac[b.getAttribute('data-k')] = b.getAttribute('data-v'); save(); var y2 = window.scrollY; render(); window.scrollTo(0, y2); }
    else if (a === 'tab') { S.tab = b.getAttribute('data-t'); save(); var y3 = window.scrollY; render(); window.scrollTo(0, y3); }
    else if (a === 'preset') { var pz = MG.PRESETS[+b.getAttribute('data-i')][1]; for (var kk in pz) S.tac[kk] = pz[kk]; save(); var y4 = window.scrollY; render(); window.scrollTo(0, y4); }
    else if (a === 'kick') kick();
    else if (a === 'mood') second(b.getAttribute('data-v'));
    else if (a === 'next') { S.scr = S.end ? 'end' : 'hub'; S.m = null; save(); render(); }
    else if (a === 'share') share();
  });
  app.addEventListener('toggle', function (e) { if (S && e.target.classList && e.target.classList.contains('scout')) S.scoutOpen = e.target.open; }, true);
  app.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.getAttribute && e.target.getAttribute('role') === 'button' && e.target.closest('svg')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); } });
  function closeSheet() { var q = app.querySelectorAll('.shade,.sheet'); for (var i = 0; i < q.length; i++) q[i].remove(); }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSheet(); });

  window.__mg = { state: function () { return S; } };
  render();
})();
