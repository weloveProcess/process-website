/* 내가 감독이라면 — 화면. 진행은 이 기기(localStorage)에만 저장한다. */
(function () {
  'use strict';
  var D = window.MGDATA, MG = window.MG, BD = window.MGBoard, MK = window.MGMarket, KEY = 'process_manager_v1';
  var app = document.getElementById('app'), S = null, timer = null, rng = Math.random;
  var STAGE = { group: '조별리그', r16: '16강', qf: '8강', sf: '4강', f: '결승' };
  var NEXT = { r16: 'qf', qf: 'sf', sf: 'f' };
  var GMD = [[[0, 1], [2, 3]], [[0, 2], [1, 3]], [[0, 3], [1, 2]]];
  var LINES = [['GK', '골키퍼'], ['DF', '수비'], ['MF', '미드필더'], ['FW', '공격']];
  var REC = { kr: 24, mu: 18 };
  var quiet = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function T() { return D[S.mode]; }
  /* 선수: 자료(data.js) + 영입한 선수(S.extra)에 이 저장의 성장(S.dev)을 얹은 사본 */
  var PC = {};
  function base(id) { var s = T().squad, i; for (i = 0; i < s.length; i++) if (s[i].id === id) return s[i]; for (i = 0; i < S.extra.length; i++) if (S.extra[i].id === id) return S.extra[i]; return null; }
  function P(id) {
    var c = PC[id]; if (c && c.__s === S) return c;
    var b = base(id); if (!b) return null;
    c = {}; for (var k in b) if (k !== 's') c[k] = b[k];
    c.o = b.o + (S.dev[id] || 0); if (b.v) c.o0 = b.o; Object.defineProperty(c, '__s', { value: S, enumerable: false }); PC[id] = c; return c;
  }
  function squad() { return S.squad.map(P); }
  function h(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { S.unsaved = true; } }
  function load() { try { var r = localStorage.getItem(KEY); var o = r ? JSON.parse(r) : null; if (!o || o.v !== 1 || !D[o.mode]) return null; o.tac = MG.fill(o.tac); if (o.m && !o.m.played) o.m = null, o.scr = o.scr === 'live' || o.scr === 'result' ? 'hub' : o.scr; o.roles = o.roles || []; o.why = o.why || {}; if (!o.pos || o.pos.length !== 11) o.pos = null; o.extra = o.extra || []; o.dev = o.dev || {}; o.train = o.train || 'rest'; if (o.mu && o.mu.cash == null) o.mu.cash = 1500; return o; } catch (e) { return null; } }
  function wipe() { try { localStorage.removeItem(KEY); } catch (e) { S = null; } }
  function pickOne(a) { return a[Math.floor(rng() * a.length)]; }
  function power(o) { return Math.round((o.att + o.def) / 2); }

  /* ───── 새 게임 ───── */
  function newGame(mode) {
    S = { v: 1, mode: mode, squad: [], st: {}, out: {}, why: {}, form: '4-2-3-1', xi: [], tac: MG.fill({}), roles: [], extra: [], dev: {}, train: 'rest', seq: 0, tab: 'att', log: [], scr: 'hub', m: null, end: null };
    var t = T();
    if (t.pick) {
      var gk = t.squad.filter(function (p) { return p.p === 'GK'; }).slice(0, 3);
      var rest = t.squad.filter(function (p) { return p.p !== 'GK'; }).sort(function (a, b) { return b.o - a.o; }).slice(0, t.pick - gk.length);
      S.squad = gk.concat(rest).map(function (p) { return p.id; });
      if (t.call && t.call.length === t.pick) S.squad = t.call.slice();   /* 가장 최근 실제 소집 명단 */
      S.scr = 'pick';
    } else {
      S.squad = t.squad.map(function (p) { return p.id; });
      if (t.out) Object.keys(t.out).forEach(function (id) { S.out[id] = t.out[id]; if (t.why && t.why[id]) S.why[id] = t.why[id]; });   /* 시즌 시작 때의 실제 부상자 */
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
      if (t.group) { var real = t.group.map(function (n) { for (var j = 0; j < t.opps.length; j++) if (t.opps[j].n === n) return j; return -1; }); if (real.indexOf(-1) < 0) g = real; }   /* 실제 조 편성 */
      S.kr = { g: g, t: [0, 1, 2, 3].map(MG.row), md: 0, stage: 'group', faced: g.slice(), ko: -1 };
    } else {
      var rows = []; for (i = 0; i < 20; i++) rows.push(MG.row(i));
      S.mu = { fx: MG.fixtures(20, rng), t: rows, rd: 0, cash: 1500, mkt: null };
    }
    fixXI(true); S.scr = 'hub';
  }
  function fixXI(force) {
    var slots = MG.FORMS[F()], ok = !force && S.xi.length === slots.length, seen = {};
    if (ok) S.xi.forEach(function (id) { if (!id || seen[id] || S.squad.indexOf(id) < 0 || S.out[id] > 0) ok = false; seen[id] = 1; });
    if (!ok) S.xi = MG.autoXI(squad(), F(), S.st, S.out);
  }
  /* 끌어서 옮긴 자리(S.pos)가 있으면 그것이 이 저장의 포메이션 '*' */
  function F() { if (S.pos && S.pos.length === 11) { MG.FORMS['*'] = S.pos; return '*'; } return S.form; }
  /* 놓은 자리(왼쪽 %, 위 %)가 어떤 포지션인가 */
  function roleAt(x, y) {
    var wide = x < 24 || x > 76;
    if (y >= 62) return wide ? 'FB' : 'CB';
    if (y >= 46) return wide ? 'FB' : y >= 53 ? 'DM' : 'CM';
    if (y >= 38) return wide ? 'W' : 'CM';
    if (y >= 24) return x < 28 || x > 72 ? 'W' : 'AM';
    return wide ? 'W' : 'ST';
  }
  /* 선수 기분(0~100, 처음 70): 뛰면 오르고, 주전급이 못 뛰면 빨리 떨어진다. 기분은 경기력에 조금 반영된다 */
  /* 경기마다 다시 고른다: 훈련을 골라야 선발로, 전술 네 탭을 모두 눌러야 경기 시작 */
  function wk() { if (!S.wk) S.wk = { train: false, tabs: {} }; if (!S.wk.tabs) S.wk.tabs = {}; return S.wk; }
  function tabsLeft() { return MG.TABS.filter(function (t) { return !wk().tabs[t[0]]; }).length; }
  function mor(id) { if (!S.mor) S.mor = {}; return S.mor[id] == null ? 70 : S.mor[id]; }
  function morAdd(id, v) { S.mor[id] = Math.max(5, Math.min(100, Math.round(mor(id) + v))); }
  function mood(id) { var v = mor(id); return v >= 85 ? ['😄', '최고', ''] : v >= 62 ? ['🙂', '좋음', ''] : v >= 45 ? ['😐', '보통', ''] : v >= 28 ? ['😠', '불만', 'mid'] : ['🤬', '폭발 직전', 'low']; }
  function stEff(id, st) { return Math.max(20, Math.min(100, st + (mor(id) - 70) * .35 + (S.lazy && S.lazy[id] ? -8 : S.sharp && S.sharp[id] ? 3 : 0))); }
  function standing(id) { var o = squad().slice().sort(function (a, b) { return b.o - a.o; }).map(function (p) { return p.id; }).indexOf(id); return o < 11 ? 'key' : o < 17 ? 'rot' : 'bench'; }
  var GRIPE = { fiery: '“왜 저를 안 쓰십니까? 이해할 수 없습니다.”', pro: '“기회를 주시면 보여 드리겠습니다.”', shy: '“제가 많이 부족한가요…”' };
  function moodAfter(m, win, lose) {
    if (!S.miss) S.miss = {}; if (!S.promise) S.promise = {}; S.talked = {}; m.note = [];
    var sc = {}; m.ev.forEach(function (e) { if (e.us && e.who) sc[e.who] = 1; });
    S.squad.forEach(function (id) {
      var pp = P(id), d = win ? 2 : lose ? -2 : 0, played = (m.played[id] || 0) >= 30;
      if (S.out[id]) { S.miss[id] = 0; return; }
      if (played) { S.miss[id] = 0; d += 4; if (sc[id]) { d += 8; m.note.push(['ok', pp.n + ' 😄 골을 넣어 기분이 최고입니다']); } if (S.promise[id]) { d += 6; delete S.promise[id]; m.note.push(['ok', pp.n + ' 🙂 약속대로 뛰게 해 줘 고마워합니다']); } }
      else {
        var n = S.miss[id] = (S.miss[id] || 0) + 1, k = standing(id), young = MK.age(pp) <= 21;
        if (S.promise[id]) { d -= 16; delete S.promise[id]; m.note.push(['no', pp.n + ' 🤬 선발 약속을 어겨 크게 화가 났습니다']); }
        else if (S.lazy && S.lazy[id]) d -= 0;   /* 훈련을 대충 해서 빠진 것은 받아들인다 */
        else if (k === 'key') d -= young ? 4 : 7; else if (k === 'rot') d -= n >= 2 ? (young ? 2 : 4) : 1; else d -= n >= 4 ? 2 : 0;
        if (mor(id) + d < 45 && mor(id) >= 45) m.note.push(['no', pp.n + ' 😠 뛰지 못해 불만이 쌓였습니다']);
      }
      morAdd(id, d);
    });
  }
  function chat(id, k) {
    var pp = P(id), tp = temper(pp), d, say;
    if (!S.promise) S.promise = {}; if (!S.talked) S.talked = {};
    if (k === 'promise') { d = 12; S.promise[id] = 1; say = '“알겠습니다. 다음 경기, 준비하겠습니다.”'; }
    else if (k === 'fight') { d = tp === 'fiery' ? 9 : tp === 'pro' ? 4 : -7; say = d > 0 ? '“좋습니다. 훈련에서 증명하겠습니다.”' : '“…알겠습니다.” 고개를 숙이고 나갔습니다.'; }
    else { d = tp === 'shy' ? 9 : tp === 'pro' ? 3 : -5; say = d > 0 ? '“말씀해 주셔서 감사합니다.”' : '“변명은 듣고 싶지 않습니다.”'; }
    morAdd(id, d); S.talked[id] = 1; save(); toast(pp.n + ' ' + say);
  }
  function moodBox() {
    var bad = squad().filter(function (p) { return !S.out[p.id] && mor(p.id) < 45; }).sort(function (a, b) { return mor(a.id) - mor(b.id); }).slice(0, 4), s;
    var hi = squad().filter(function (p) { return mor(p.id) >= 85; }).length, lo = squad().filter(function (p) { return mor(p.id) < 45; }).length;
    s = '<div class="box"><h3>선수단 분위기</h3><p class="fine">주장 Ⓒ <b>' + h(P(capId()).n) + '</b> (' + TEMPER_KO[temper(P(capId()))] + ') <button class="chip sc" data-act="cap">바꾸기</button></p><p class="fine">😄 ' + hi + '명 · 😠 ' + lo + '명' + (S.promise && Object.keys(S.promise).length ? ' · 선발 약속: ' + Object.keys(S.promise).map(function (id) { return h(P(id).n); }).join(', ') : '') + '</p>';
    bad.forEach(function (p) {
      var md = mood(p.id), done = S.talked && S.talked[p.id]; if (S.req && S.req[p.id]) md = [md[0], '📢 이적 요청', 'low'];
      s += '<div class="gripe"><p><b>' + md[0] + ' ' + h(p.n) + '</b> <span class="st ' + md[2] + '">' + md[1] + ' · ' + (S.miss && S.miss[p.id] ? S.miss[p.id] + '경기째 못 뜀' : '기분이 가라앉음') + '</span></p><p class="q">' + GRIPE[temper(p)] + '</p>'
        + (done ? '<p class="fine">이번 주에는 이미 이야기했습니다.</p>' : '<div class="opts">' + [['promise', '다음 경기 선발 약속'], ['fight', '경쟁에서 이겨라'], ['sorry', '사정을 설명한다']].map(function (o) { return '<button class="opt" data-act="chat" data-id="' + p.id + '" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>') + '</div>';
    });
    return s + '</div>';
  }
  /* ───── 주장 · 궁합 · 유스 · 재계약 ───── */
  function hsh(id, k) { var v = k || 7, i, t = String(id); for (i = 0; i < t.length; i++) v = (v * 31 + t.charCodeAt(i)) % 9973; return v; }
  function capCands() { return squad().filter(function (p) { return p.p !== 'GK' || true; }).sort(function (a, b) { return (b.o + MK.age(b) * .6) - (a.o + MK.age(a) * .6); }).slice(0, 6); }
  function capId() { if (!S.cap || S.squad.indexOf(S.cap) < 0) S.cap = capCands()[0].id; return S.cap; }
  function capNext() { var c = capCands().map(function (p) { return p.id; }), old = capId(), i = c.indexOf(old); S.cap = c[(i + 1) % c.length]; morAdd(old, -6); morAdd(S.cap, 5); save(); toast('주장 완장을 ' + P(S.cap).n + '에게 넘겼습니다 · ' + P(old).n + ' 😐 서운해합니다'); }
  var TEMPER_KO = { fiery: '승부사', pro: '프로', shy: '여린 편' };
  function pal(id, k) { var q = S.squad.filter(function (x) { return x !== id; }).sort(); return q.length ? q[hsh(id, k) % q.length] : null; }
  function chem() {
    var good = [], bad = [], seen = {};
    S.xi.forEach(function (id) {
      var f = pal(id, 11), r = pal(id, 53);
      if (f && S.xi.indexOf(f) >= 0 && !seen[[id, f].sort().join()]) { seen[[id, f].sort().join()] = 1; good.push([id, f]); }
      if (r && r !== f && S.xi.indexOf(r) >= 0 && !seen[[id, r].sort().join()]) { seen[[id, r].sort().join()] = 1; bad.push([id, r]); }
    });
    return { good: good, bad: bad, net: good.length - bad.length };
  }
  function chemLine() { var c = chem(), f = function (a) { return a.map(function (x) { return h(tag(P(x[0]).n)) + '–' + h(tag(P(x[1]).n)); }).join(', '); }; return '<p class="fine">궁합' + (c.good.length ? ' 👍 ' + f(c.good) : '') + (c.bad.length ? ' 👎 ' + f(c.bad) : '') + (!c.good.length && !c.bad.length ? ' — 특별한 조합 없음' : '') + ' · 주장 ' + h(P(capId()).n) + (S.xi.indexOf(capId()) < 0 ? '(벤치)' : '') + '</p>'; }
  function bigMatch(nm) { if (nm.cup && nm.label.indexOf('16강') < 0) return true; if (S.mode === 'kr') return !!nm.ko; var pw = power(nm.opp), n = 0; T().opps.forEach(function (o) { if (power(o) > pw) n++; }); return n < 4; }
  var YNAMES = ['J. Harwood', 'T. Okafor', 'L. Bennett', 'R. Achebe', 'D. Whitlock', 'K. Mensah', 'S. Aldridge', 'M. Farrow', 'E. Kovac', 'N. Sinclair'];
  function offers() {
    if (S.mode !== 'mu' || S.end) return;
    var rd = S.mu.rd; if (!S.asked) S.asked = {};
    if ((rd === 12 || rd === 26) && !S.asked['y' + rd]) { S.asked['y' + rd] = 1; var pos = pickOne(['CB', 'FB', 'DM', 'CM', 'AM', 'W', 'ST']); S.youth = { id: 'y' + rd + '_' + Math.floor(rng() * 999), n: pickOne(YNAMES), p: pos, g: 17 + Math.floor(rng() * 2), o: 63 + Math.floor(rng() * 8), v: 25, club: 'Academy' }; }
    if ((rd === 10 || rd === 20 || rd === 30) && !S.asked['c' + rd]) { S.asked['c' + rd] = 1; var c = squad().filter(function (p) { return !S.asked['p' + p.id]; }).sort(function (a, b) { return b.o - a.o; }).slice(0, 8), pp = c.length ? pickOne(c) : null; if (pp) { S.asked['p' + pp.id] = 1; S.deal = { id: pp.id, cost: Math.max(15, Math.round(MK.value(pp) * .05 / 5) * 5) }; } }
  }
  function offerBox() {
    var s = '';
    if (S.youth) { var y = S.youth; s += '<div class="box"><h3>유스 승격 제안</h3><p class="q">아카데미 코치: “' + h(y.n) + ' (' + y.p + ' · ' + y.g + '살 · 능력 ' + y.o + ')을 1군에 올려 보시겠습니까? 개인 기량 훈련으로 클 수 있는 선수입니다.”</p><div class="opts n2"><button class="opt" data-act="youth" data-v="1">1군에 올린다</button><button class="opt" data-act="youth" data-v="0">아직 이르다</button></div></div>'; }
    if (S.deal && S.squad.indexOf(S.deal.id) >= 0) { var d = S.deal, pp = P(d.id); s += '<div class="box"><h3>재계약 요구</h3><p class="q">' + h(pp.n) + ': “제 활약에 맞는 대우를 원합니다.” (인상 비용 ' + MK.money(d.cost) + ' · 예산 ' + MK.money(S.mu.cash) + ')</p><div class="opts"><button class="opt" data-act="deal" data-v="pay"' + (S.mu.cash < d.cost ? ' disabled' : '') + '>올려 준다</button><button class="opt" data-act="deal" data-v="play">출전 보장 약속</button><button class="opt" data-act="deal" data-v="no">거절한다</button></div><p class="fine">답하지 않고 경기를 치르면 무시한 것으로 받아들입니다.</p></div>'; }
    return s;
  }
  function dealAnswer(v) {
    var d = S.deal, pp = P(d.id); if (!S.promise) S.promise = {};
    if (v === 'pay') { S.mu.cash -= d.cost; morAdd(d.id, 12); toast(pp.n + ' 😄 “감사합니다. 더 뛰겠습니다.”'); }
    else if (v === 'play') { S.promise[d.id] = 1; morAdd(d.id, 4); toast(pp.n + ' 🙂 “약속, 지켜 주십시오.” — 다음 경기에 선발로 써야 합니다'); }
    else { morAdd(d.id, -18); toast(pp.n + ' 😠 “그렇다면 저도 생각해 보겠습니다.”'); }
    S.deal = null; save();
  }
  function youthAnswer(v) {
    var y = S.youth; S.youth = null;
    if (v === '1') { S.extra.push(y); S.squad.push(y.id); S.st[y.id] = 100; morAdd(y.id, 15); toast(y.n + ' 😄 1군에 합류했습니다'); } else toast('아카데미에 남겨 두었습니다');
    save();
  }
  /* ───── 컵 대회 · 다음 시즌 ───── */
  var CUP_AT = [9, 17, 25, 31], CUP_NM = ['컵 16강', '컵 8강', '컵 4강', '컵 결승'];
  function cupNow() {
    if (S.mode !== 'mu' || S.end) return null; var u = S.mu; if (!u.cup) u.cup = { stage: 0, alive: true };
    var c = u.cup; if (!c.alive || c.stage >= 4 || u.rd < CUP_AT[c.stage] || u.rd >= u.fx.length) return null;
    if (c.opp == null) { var t = T(), idx = t.opps.map(function (o, i) { return i; }).sort(function (a, b) { return power(t.opps[b]) - power(t.opps[a]); }).slice(0, [16, 10, 6, 4][c.stage]); c.opp = pickOne(idx); }
    return { opp: T().opps[c.opp], home: null, label: CUP_NM[c.stage], ko: true, cup: true };
  }
  function nextSeason() {
    var u = S.mu, pos = myPos(), i, rows = [];
    trustAdd(pos <= goalPos() ? 15 : pos <= goalPos() + 3 ? 0 : -10);
    for (i = 0; i < 20; i++) rows.push(MG.row(i));
    S.season = (S.season || 1) + 1; S.mu = { fx: MG.fixtures(20, rng), t: rows, rd: 0, cash: u.cash + 500 + (20 - pos) * 40 + (u.cupWon ? 200 : 0), mkt: null };
    S.out = {}; S.why = {}; S.yc = {}; S.log = []; S.end = null; S.m = null; S.goal = null; S.goals = {}; S.rt = {}; S.asked = {}; S.deal = null; S.youth = null; S.wk = null; S.promise = {}; S.miss = {};
    S.squad.forEach(function (id) { S.st[id] = 100; S.mor[id] = Math.round((mor(id) + 70) / 2); });
    fixXI(true); S.scr = 'hub'; save(); render();
  }
  /* ───── 구단 신뢰 · 기자회견 · 불만의 번짐 ───── */
  function trust() { if (S.trust == null) S.trust = 60; return S.trust; }
  function trustAdd(v) { S.trust = Math.max(0, Math.min(100, Math.round(trust() + v))); }
  function myPower() { var a = squad().map(function (p) { return p.o; }).sort(function (x, y) { return y - x; }).slice(0, 11), t = 0; a.forEach(function (v) { t += v; }); return t / a.length; }
  function goalPos() { if (S.goal == null) { var me = myPower(), n = 0; T().opps.forEach(function (o) { if (power(o) > me) n++; }); S.goal = Math.max(1, Math.min(17, n + 2)); } return S.goal; }
  function myPos() { var pos = 0; MG.sorted(S.mu.t).forEach(function (x, i) { if (x.i === 0) pos = i + 1; }); return pos; }
  function boardAfter(m, win, lose) {
    var d = win ? 3 : lose ? -3 : 0, gap = power(m.opp) - myPower(), w = S.wk || {};
    if (win && gap > 2) d += 2; if (lose && gap < -2) d -= 2;
    if (w.bold) d += win ? 2 : lose ? -2 : 0;
    if (m.cup) d += win ? 2 : 0;
    if (S.mode === 'mu' && S.mu.rd >= 5 && !m.cup) { var pos = myPos(); d += pos <= goalPos() ? 1 : pos > goalPos() + 3 ? -1 : 0; }
    trustAdd(d);
    if (d <= -5) m.note.push(['no', '구단: 결과에 크게 실망했습니다 · 신뢰 ' + trust()]); else if (d >= 5) m.note.push(['ok', '구단: 결과에 만족합니다 · 신뢰 ' + trust()]);
    if (trust() <= 5 && S.log.length >= 10 && !S.end) { finish('시즌 중 경질'); S.end.sacked = true; }
  }
  function boardBox() {
    var v = trust(), s = '<div class="box"><h3>구단</h3><p class="fine">' + (S.mode === 'mu' ? '시즌 목표: 리그 ' + goalPos() + '위 이내 · 지금 ' + (S.mu.rd ? myPos() + '위' : '—') : '목표: 토너먼트 진출') + '</p>';
    return s + '<div class="tbar"><i style="width:' + v + '%" class="' + (v < 25 ? 'low' : v < 45 ? 'mid' : '') + '"></i></div><p class="fine">구단 신뢰 ' + v + (v < 25 ? ' · 경질 위기입니다' : v < 45 ? ' · 불안해하고 있습니다' : v > 80 ? ' · 전폭적으로 지지합니다' : '') + '</p></div>';
  }
  var PRESS = {
    view: ['“이번 경기, 어떻게 보십니까?”', [['bold', '자신 있습니다'], ['humble', '쉽지 않은 상대입니다'], ['quiet', '말을 아끼겠습니다']]],
    bench: ['“{n}의 출전 시간이 줄었는데, 이유가 있습니까?”', [['back', '여전히 중요한 선수입니다'], ['compete', '경쟁에서 이겨야 합니다'], ['quiet', '노코멘트']]],
    loss: ['“지난 패배, 원인이 무엇입니까?”', [['mine', '제 책임입니다'], ['players', '선수들이 부족했습니다'], ['luck', '운이 따르지 않았습니다']]]
  };
  function pressQ() {
    var w = wk(); if (w.q) return w.q;
    var last = S.log[S.log.length - 1], bad = squad().filter(function (p) { return !S.out[p.id] && mor(p.id) < 45; }).sort(function (a, b) { return mor(a.id) - mor(b.id); })[0];
    w.q = last && last.gf < last.ga && rng() < .6 ? { k: 'loss' } : bad && rng() < .7 ? { k: 'bench', id: bad.id } : { k: 'view' };
    return w.q;
  }
  function pressAnswer(v) {
    var w = wk(), q = pressQ(), say = '';
    if (q.k === 'view') { if (v === 'bold') { S.squad.forEach(function (id) { morAdd(id, 2); }); w.bold = 1; say = '선수들이 자신감을 얻었습니다. 대신 지면 타격이 큽니다.'; } else if (v === 'humble') { trustAdd(1); say = '구단이 신중한 태도를 좋게 봤습니다.'; } else say = '기자들이 아쉬워했습니다.'; }
    else if (q.k === 'bench') { var pp = P(q.id), tp = temper(pp); if (v === 'back') { morAdd(q.id, 8); say = pp.n + ' 🙂 기사를 보고 마음이 풀렸습니다.'; } else if (v === 'compete') { var d = tp === 'fiery' ? 5 : tp === 'pro' ? 2 : -6; morAdd(q.id, d); say = pp.n + (d > 0 ? ' 🙂 자극을 받았습니다.' : ' 😠 공개적으로 한 말에 상처받았습니다.'); } else { morAdd(q.id, -2); say = pp.n + ' 😐 감독이 감싸 주지 않아 서운해합니다.'; } }
    else { if (v === 'mine') { S.squad.forEach(function (id) { morAdd(id, 2); }); trustAdd(-1); say = '선수들이 감독을 믿게 됐습니다.'; } else if (v === 'players') { S.squad.forEach(function (id) { morAdd(id, temper(P(id)) === 'fiery' ? 1 : -3); }); say = '라커룸 분위기가 차가워졌습니다.'; } else { trustAdd(-2); say = '구단이 변명으로 받아들였습니다.'; } }
    w.pc = v; save(); toast(say);
  }
  function pressBox() {
    var w = wk(), q = pressQ(), d = PRESS[q.k], s = '<div class="box"><h3>경기 전 기자회견</h3><p class="q">' + d[0].replace('{n}', q.id ? h(P(q.id).n) : '') + '</p>';
    if (w.pc) { var a = ''; d[1].forEach(function (o) { if (o[0] === w.pc) a = o[1]; }); return s + '<p class="fine">답: “' + a + '”</p></div>'; }
    return s + '<div class="opts">' + d[1].map(function (o) { return '<button class="opt" data-act="press" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div></div>';
  }
  function unrest(m) {
    if (!S.sulk) S.sulk = {}; if (!S.req) S.req = {};
    S.squad.forEach(function (id) {
      var v = mor(id);
      if (v < 28 && !S.out[id]) { S.sulk[id] = (S.sulk[id] || 0) + 1; if (S.sulk[id] >= 2 && !S.req[id]) { S.req[id] = 1; trustAdd(-2); m.note.push(['no', '📢 ' + P(id).n + ' 이적을 요청했습니다']); } }
      else { S.sulk[id] = 0; if (S.req[id] && v >= 50) { delete S.req[id]; m.note.push(['ok', P(id).n + ' 이적 요청을 거뒀습니다']); } }
    });
    var rq = Object.keys(S.req).filter(function (id) { return S.squad.indexOf(id) >= 0; });
    Object.keys(S.req).forEach(function (id) { if (S.squad.indexOf(id) < 0) delete S.req[id]; });
    if (rq.length) {
      rq.forEach(function () { for (var i = 0; i < 2; i++) morAdd(pickOne(S.squad), -3); });
      m.note.push(['no', '라커룸이 뒤숭숭합니다 — 이적을 요청한 선수의 불만이 번지고 있습니다']);
      if (rng() < .35) { trustAdd(-3); m.note.push(['no', '📰 ' + P(pickOne(rq)).n + ' 언론에 불만을 털어놓았습니다 · 구단 신뢰 하락']); }
    }
  }
  /* ───── 경기 중 지시 · 선수 평점 · 카드 ───── */
  var SHOUT = [['press', '압박해!'], ['calm', '침착하게'], ['focus', '집중!']];
  function shoutRow() { var m = S.m, n = 3 - (m.shoutN || 0); return '<span class="fine">터치라인 지시 ' + n + '회 남음</span>' + SHOUT.map(function (o) { return '<button class="chip' + (m.shout && m.shout.k === o[0] && m.min < m.shout.until ? ' on' : '') + '" data-act="shout" data-v="' + o[0] + '"' + (n <= 0 || m.done ? ' disabled' : '') + '>' + o[1] + '</button>'; }).join(''); }
  function recalc() { var m = S.m, left = 15 - m.min % 15; if (m.min % 15 && m.min < 90) { m.q = []; seg(left); } }
  function shout(k) {
    var m = S.m; if (!m || m.done || (m.shoutN || 0) >= 3) return;
    m.shoutN = (m.shoutN || 0) + 1; m.shout = { k: k, until: m.min + 12 }; recalc(); save();
    var el = document.getElementById('sh'); if (el) el.innerHTML = shoutRow();
    toast(k === 'press' ? '선수들이 라인을 올립니다 — 기회도 위험도 커집니다' : k === 'calm' ? '템포를 늦추고 지킵니다' : '선수들이 집중합니다');
  }
  function isDef(pp) { return ['GK', 'CB', 'FB', 'DM'].indexOf(pp.p) >= 0; }
  function playerRatings(m, win, lose) {
    var g = {}, avg = myPower(), out = []; m.ev.forEach(function (e) { if (e.us && e.who) g[e.who] = (g[e.who] || 0) + 1; });
    if (!S.rt) S.rt = {}; if (!S.goals) S.goals = {};
    Object.keys(m.played).forEach(function (id) {
      var pp = P(id), mins = m.played[id], v;
      if (mins < 20) return;
      v = 6.4 + (win ? .35 : lose ? -.3 : 0) + (g[id] || 0) * 1.0 + (isDef(pp) ? (m.ga === 0 ? .5 : -.2 * m.ga) : (m.gf >= 2 ? .2 : m.gf === 0 ? -.2 : 0)) + (pp.o - avg) * .03 + (mor(id) - 70) * .004 + (rng() - .5) * .9;
      if ((m.sent || []).indexOf(id) >= 0) v -= 1.5;
      v = Math.round(Math.max(4.5, Math.min(9.8, v)) * 10) / 10;
      out.push({ id: id, n: pp.n, v: v, g: g[id] || 0 });
      var r = S.rt[id] || (S.rt[id] = { s: 0, n: 0 }); r.s += v; r.n++; if (g[id]) S.goals[id] = (S.goals[id] || 0) + g[id];
      if (v >= 8) morAdd(id, 3); else if (v < 5.6) morAdd(id, -2);
    });
    out.sort(function (a, b) { return b.v - a.v; }); return out;
  }
  function cardsAfter(m) {
    if (!S.yc) S.yc = {};
    (m.ban || []).forEach(function (id) { if (S.squad.indexOf(id) < 0) return; S.out[id] = Math.max(S.out[id] || 0, 1); if (!S.why[id] || S.out[id] === 1) S.why[id] = '퇴장 징계'; m.note.push(['no', '🟥 ' + P(id).n + ' 다음 경기 출전 정지']); });
    Object.keys(m.ycs || {}).forEach(function (id) { if (S.squad.indexOf(id) < 0 || (m.ban || []).indexOf(id) >= 0) return; S.yc[id] = (S.yc[id] || 0) + m.ycs[id]; if (S.yc[id] >= 5) { S.yc[id] = 0; if (!S.out[id]) { S.out[id] = 1; S.why[id] = '경고 누적'; m.note.push(['no', '🟨 ' + P(id).n + ' 경고 누적으로 다음 경기 출전 정지']); } } });
  }
  /* ───── 상대 정찰: 경기마다 여섯 가지 중 셋만 알아볼 수 있다 ───── */
  var SCOUT_N = 3;
  function scLeft() { return SCOUT_N - Object.keys(wk().sc || {}).filter(function (k) { return !/^_/.test(k); }).length; }
  function known(k) { var w = wk(); return !!(w.sc && (w.sc[k] || w.sc['_' + k])) || !!(S.m && S.m.done); }
  function scRow(lab, cls, k, text, can) { return '<p><i' + (cls ? ' class="' + cls + '"' : '') + '>' + lab + '</i>' + (known(k) ? text : can && scLeft() > 0 ? '<button class="chip sc" data-act="scout" data-v="' + k + '">? 정찰하기</button>' : '<span class="fine">? 알 수 없음</span>') + '</p>'; }
  function adapt(m) {
    var o = {}, k; for (k in m.opp) o[k] = m.opp[k];
    if (m.gf > m.ga && rng() < .65) { if (o.pr !== 'H') { o.pr = 'H'; m.adapt = '상대가 전방 압박으로 바꿨습니다'; } else { o.att += 2; o.def -= 2; m.adapt = '상대가 수비수를 빼고 공격 숫자를 늘렸습니다'; } }
    else if (m.gf < m.ga && rng() < .65) { o.b = 'L'; o.pr = 'L'; m.adapt = '상대가 내려앉아 지키기 시작했습니다'; }
    else return;
    m.opp = o; var w = wk(); if (!w.sc) w.sc = {}; w.sc._pr = 1;
  }
  function xiObjs() { var slots = MG.FORMS[F()]; return S.xi.map(function (id, i) { return { p: P(id), role: slots[i][0], k: S.roles[i], st: stEff(id, S.st[id]) }; }); }
  function attrLine(p) { var a = MG.stats(p); return '<span class="attrs">' + MG.ATTR.map(function (x) { return '<i' + (a[x[0]] >= 82 ? ' class="hi"' : a[x[0]] < 60 ? ' class="lo"' : '') + '>' + x[1] + ' ' + a[x[0]] + '</i>'; }).join('') + '</span>'; }

  function nextMatch() {
    var t = T(), cn = cupNow(); if (cn) { cn.big = bigMatch(cn); return cn; }
    var nm0 = nextLeague(); nm0.big = bigMatch(nm0); return nm0;
  }
  function nextLeague() {
    var t = T();
    if (S.mode === 'kr') {
      var k = S.kr;
      if (k.stage === 'group') { var oi = GMD[k.md][0][1]; return { opp: t.opps[k.g[oi - 1]], home: null, label: '조별리그 ' + (k.md + 1) + '차전', ko: false, ti: oi }; }
      return { opp: t.opps[k.ko], home: null, label: STAGE[k.stage], ko: true };
    }
    var m = null; S.mu.fx[S.mu.rd].forEach(function (x) { if (x[0] === 0 || x[1] === 0) m = x; });
    var home = m[0] === 0, ti = home ? m[1] : m[0];
    /* 상대의 실제 부상 결장자: 그 라운드까지 못 돌아온 선수만큼 전력이 깎인다 */
    var o0 = t.opps[ti - 1], o1 = o0, miss = (o0.inj || []).filter(function (x) { return x.g > S.mu.rd; });
    if (miss.length) { o1 = {}; for (var kk in o0) o1[kk] = o0[kk]; var da = 0, df = 0; miss.forEach(function (x) { da += x.a; df += x.f; }); o1.att = Math.round(o0.att - Math.min(3.5, da)); o1.def = Math.round(o0.def - Math.min(3.5, df)); o1.miss = miss; }
    return { opp: o1, home: home, label: (S.mu.rd + 1) + '라운드 · ' + (home ? '홈' : '원정'), ko: false, ti: ti };
  }
  function drawKo(stage) {
    var t = T(), pots = { r16: [3, 2], qf: [2], sf: [1], f: [1] }[stage], a = [], b = [];
    t.opps.forEach(function (o, i) { if (S.kr.faced.indexOf(i) >= 0) return; b.push(i); if (pots.indexOf(o.pot) >= 0) a.push(i); });
    var i = pickOne(a.length ? a : b); S.kr.faced.push(i); return i;
  }

  /* ───── 경기 ───── */
  function roleList() { return MG.FORMS[F()].map(function (sl, i) { return { role: sl[0], k: MG.roleOk(sl[0], S.roles[i]) }; }); }
  /* 경기 중 선발 — 뛴 시간만큼 체력이 빠진 값으로 */
  function liveXI() {
    var m = S.m, slots = MG.FORMS[F()], c = MG.cost(S.tac) * fitK();
    return S.xi.map(function (id, i) { return { p: P(id), role: slots[i][0], k: S.roles[i], st: stEff(id, Math.max(20, S.st[id] - c * (m.played[id] || 0) / 90)) }; });
  }
  /* 경기 통계: [우리, 상대] */
  function newSt() { return { sot: [0, 0], ck: [0, 0], fl: [0, 0], yc: [0, 0], off: [0, 0] }; }
  var PT = window.MGPitch;
  /* 골이 아닌 장면들(슛 · 파울 · 경고 · 오프사이드)을 그 구간에 뿌린다. 결과에는 영향이 없다 */
  function minors(x, len, pl) {
    var m = S.m, out = [], xi = liveXI(), att = xi.filter(function (o) { return ['ST', 'W', 'AM', 'CM'].indexOf(o.role) >= 0; });
    function at() { return m.min + 1 + Math.floor(rng() * len); }
    function res() { var r = rng(); return r < .34 ? 'save' : r < .72 ? 'wide' : r < .95 ? 'block' : 'post'; }
    [true, false].forEach(function (us) {
      var goals = x.ev.filter(function (e) { return e.us === us; }).length, n = Math.max(0, (us ? x.sh : x.shA) - goals), i, e, ks;
      for (i = 0; i < n; i++) {
        ks = us ? [pl.t.fin, pl.t.fin, 'shot', 'counter', 'ck:' + pl.t.ck, 'press'] : [m.opp.at === 'W' ? 'cross' : 'through', 'shot', 'counter', 'ck:far', 'cross'];
        e = { m: at(), us: us, t: 'shot', res: res(), k: ks[Math.floor(rng() * ks.length)] };
        if (us && att.length) e.who = att[Math.floor(rng() * att.length)].p.id;
        out.push(e);
      }
      var f = Math.round(rng() * 3.4); for (i = 0; i < f; i++) out.push({ m: at(), us: us, t: rng() < .13 ? 'yc' : 'foul', who: us ? xi[1 + Math.floor(rng() * 10)].p.id : null });
      if (rng() < .3) out.push({ m: at(), us: us, t: 'off' });
      if (rng() < .006 * len) out.push({ m: at(), us: us, t: 'rc', who: us ? xi[1 + Math.floor(rng() * 10)].p.id : null });
    });
    return out;
  }
  var SHOT_US = { save: '{s}의 슛, 골키퍼가 막았습니다', wide: '{s}의 슛이 빗나갔습니다', block: '{s}의 슛이 수비에 막혔습니다', post: '{s}의 슛이 골대를 맞았습니다' };
  var SHOT_OP = { save: '상대 슛, {g} 선방', wide: '상대 슛이 빗나갔습니다', block: '상대 슛을 몸으로 막았습니다', post: '상대 슛이 골대를 맞았습니다' };
  function minor(e) {
    var m = S.m, st = m.st || (m.st = newSt()), i = e.us ? 0 : 1, who = e.who && P(e.who) ? P(e.who).n : '';
    if (e.t === 'shot') {
      if (e.us) m.sh++; else m.shA++;
      if (e.res === 'save') st.sot[i]++;
      if ((e.res === 'save' && rng() < .3) || (e.res === 'block' && rng() < .45)) st.ck[i]++;
      e.text = e.us ? SHOT_US[e.res].replace('{s}', who || '우리') : SHOT_OP[e.res].replace('{g}', P(S.xi[0]).n);
      if ((e.res === 'save' || e.res === 'post') && !(e.us && manual() && !fast() && PT)) show(e);
    } else if (e.t === 'foul') st.fl[i]++;
    else if (e.t === 'yc') { st.fl[i]++; st.yc[i]++; e.text = (e.us ? who : '상대') + ' 경고'; show(e);
      if (e.us && e.who) { if (!m.ycs) m.ycs = {}; m.ycs[e.who] = (m.ycs[e.who] || 0) + 1; if (m.ycs[e.who] === 2) { e.t = 'rc'; e.text = '🟥 ' + who + ' 경고 두 장으로 퇴장'; sendOff(e); } } }
    else if (e.t === 'rc') { st.fl[i]++; e.text = '🟥 ' + (e.us ? who + ' 퇴장 — 열 명으로 싸웁니다' : '상대 선수 퇴장'); show(e); sendOff(e); }
    else if (e.t === 'off') st.off[i]++;
    if (!fast() && PT && e.t === 'shot' && (e.res === 'save' || e.res === 'post' || rng() < .3)) { if (e.us && manual()) { e.play = true; e.label = who; e.done = function (r) { playDone(e, r); }; } PT.event(e); }   /* 화면으로는 유효 슛 · 골대, 그리고 빗나간 슛 · 블록의 일부 */
  }
  /* 직접 플레이: 우리 기회는 조작한 결과가 그대로 기록된다 */
  function sendOff(e) { var m = S.m; if (e.us) { if ((m.sent || (m.sent = [])).indexOf(e.who) >= 0) return; m.sent.push(e.who); (m.ban || (m.ban = [])).push(e.who); m.red = (m.red || 0) + 1; morAdd(e.who, -4); } else m.redOp = (m.redOp || 0) + 1; recalc(); if (!fast()) toast(e.text); }
  function manual() { return false; }   /* 조작 없음: 감독만 한다(사용자 결정) */
  function playDone(e, r) {
    var m = S.m; if (!m || m.done) return; var st = m.st, who = e.who && P(e.who) ? P(e.who).n : '우리';
    if (e.t) { if (e.res === 'save') st.sot[0]--; }   /* 미리 적어 둔 결과를 걷는다 */
    else m.sh++;
    if (r === 'goal') { m.gf++; st.sot[0]++; var g = { m: e.m, us: true, who: e.who, k: e.k }; m.ev.push(g); var tl = document.getElementById('tl'); if (tl) tl.insertAdjacentHTML('afterbegin', evLi(g)); }
    else { if (r === 'save') st.sot[0]++; var x = { m: e.m, us: true, t: 'shot', res: r, who: e.who }; x.text = r === 'lost' ? who + '의 공격이 끊겼습니다' : SHOT_US[r].replace('{s}', who); if (r !== 'wide') show(x); }
    save(); paintLive(r === 'goal');
  }
  function show(e) { var m = S.m; (m.mv || (m.mv = [])).push(e); var tl = document.getElementById('tl'); if (tl) tl.insertAdjacentHTML('afterbegin', evLi(e)); }
  function kick() {
    fixXI(false);
    var nm = nextMatch();
    if (S.deal) { morAdd(S.deal.id, -8); S.deal = null; }
    S.m = { label: nm.label, opp: nm.opp, ko: nm.ko, home: nm.home, ti: nm.ti, cup: !!nm.cup, big: !!nm.big, min: 0, simTo: -1, q: [], ev: [], gf: 0, ga: 0, sh: 0, shA: 0, xg: 0, xgA: 0, poss: 50,
      mood: 'same', subs: 0, off: [], played: {}, pause: false, wait: 0, mv: [], st: newSt(), pk: null, done: false, r: null, pl: null };
    S.scr = 'live'; save(); render();
  }
  /* 지금 선발 · 전술 · 역할 · 분위기로 앞으로 len 분을 셈한다 */
  function seg(len) {
    var m = S.m, xi = liveXI(), r = MG.ratings(xi), pl = MG.plan(r, m.opp, S.tac, m.home, roleList());
    var na = Math.min(2, tn('att')), nd = Math.min(2, tn('def')), ns = Math.min(2, tn('sp')); pl.lf *= 1 + .03 * na; pl.la *= 1 - .03 * nd; pl.sf *= 1 + .09 * ns; pl.sa *= 1 - .06 * ns;
    if (m.talk && m.min >= 45) { pl.lf *= 1 + m.talk.eff; pl.la *= 1 - m.talk.eff * .8; }
    if (m.shout && m.min < m.shout.until) { var sk = m.shout.k, am = 0; S.xi.forEach(function (id) { am += mor(id); }); am /= 11; if (sk === 'press') { pl.lf *= 1.12; pl.la *= 1.06; } else if (sk === 'calm') { pl.lf *= .94; pl.la *= .88; } else if (am >= 55) { pl.lf *= 1.05; pl.la *= .93; } else { pl.lf *= .97; pl.la *= 1.04; } }
    var cn2 = Math.max(-4, Math.min(4, chem().net)); pl.lf *= 1 + .012 * cn2; pl.la *= 1 - .012 * cn2;
    if (m.big) { var bs = 0; S.xi.forEach(function (id) { var tp = temper(P(id)); bs += tp === 'fiery' ? 1 : tp === 'pro' ? .5 : -1; }); if (S.xi.indexOf(capId()) >= 0) bs += 1; bs = Math.max(-.05, Math.min(.05, bs * .006)); pl.lf *= 1 + bs; pl.la *= 1 - bs; }
    if (m.red) { pl.lf *= Math.pow(.72, m.red); pl.la *= Math.pow(1.3, m.red); } if (m.redOp) { pl.lf *= Math.pow(1.25, m.redOp); pl.la *= Math.pow(.75, m.redOp); }
    var tired = r.stam < 66, x = MG.playSeg(pl, xi, m.min, len, m.mood, tired, rng);
    m.r = r; m.pl = pl; if (tired) m.tired = true;
    m.q = x.ev.concat(minors(x, len, pl)).sort(function (a, b) { return a.m - b.m; }); m.xg += x.xg; m.xgA += x.xgA;
    m.poss = Math.round((m.poss * m.min + pl.poss * len) / (m.min + len));
  }
  function tick() {
    var m = S && S.m; if (!m || m.done || m.pause || S.scr !== 'live') return;
    if (!m.st) m.st = newSt(); if (!m.mv) m.mv = [];
    if (!fast() && PT && PT.busy()) return;   /* 장면이 끝날 때까지 시계를 세운다 */
    if (m.min >= 90) { endMatch(); return; }
    if (m.min % 15 === 0 && m.simTo !== m.min) { seg(15); m.simTo = m.min; }
    m.min++;
    S.xi.forEach(function (id) { m.played[id] = (m.played[id] || 0) + 1; });
    var hit = false;
    while (m.q.length && m.q[0].m <= m.min) {
      var e = m.q.shift();
      if (e.t) { minor(e); continue; }
      if (e.us && manual() && !fast() && PT) { e.play = true; e.label = e.who && P(e.who) ? P(e.who).n : ''; (function (e1) { e1.done = function (r) { playDone(e1, r); }; })(e); PT.event(e); continue; }
      m.ev.push(e); if (e.us) { m.gf++; m.sh++; m.st.sot[0]++; } else { m.ga++; m.shA++; m.st.sot[1]++; } hit = true;
      var tl = document.getElementById('tl'); if (tl) tl.insertAdjacentHTML('afterbegin', evLi(e));
      if (!fast() && PT) { e.label = e.us && e.who && P(e.who) ? P(e.who).n : ''; PT.event(e); }
    }
    paintLive(hit);
    if (m.min === 45 && !m.ht) { m.ht = true; m.pause = true; adapt(m); save(); panel(); }
    else if (m.min >= 90 && (fast() || !PT || !PT.busy())) endMatch();
  }
  function fast() { return quiet || window.__mgFast; }
  function endMatch() {
    var m = S.m;
    if (m.ko && m.gf === m.ga) m.pk = MG.shootout(m.r, m.opp, rng);
    finalize(); save(); clearInterval(timer); timer = null; paintLive(false); if (PT) PT.finish();
    var el = document.getElementById('after');
    if (el) el.innerHTML = '<footer class="dock"><button class="btn" data-act="go" data-scr="result">결과 보기</button></footer>';
    var c = document.getElementById('ctl'); if (c) c.hidden = true;
  }
  /* 멈춘 사이 지시를 바꿨으면 남은 구간을 새 지시로 다시 셈한다 */
  function resume() {
    var m = S.m; m.pause = false;
    if (m.dirty) { m.dirty = false; var left = 15 - m.min % 15; if (m.min % 15) { m.q = []; seg(left); } }
    save(); var el = document.getElementById('after'); if (el) el.innerHTML = ''; paintLive(false);
  }
  /* 부상 하나: [부위, 결장 경기 수]. 가벼운 것이 대부분이고 큰 부상은 드물다 */
  function hurt(light) {
    var x = rng(), pick = function (a) { return a[Math.floor(rng() * a.length)]; }, n = function (lo, hi) { return lo + Math.floor(rng() * (hi - lo + 1)); };
    if (x < .5 || (light && x < .75)) return [pick(['타박', '근육', '발목']), n(1, 2)];
    if (x < .82 || light) return [pick(['햄스트링', '발목', '사타구니', '종아리']), n(3, 6)];
    if (x < .96) return [pick(['햄스트링', '무릎', '허벅지', '발']), n(7, 14)];
    return [pick(['십자인대', '아킬레스건']), n(22, 34)];
  }
  function finalize() {
    var m = S.m, gf = m.gf, ga = m.ga, t = T(), cost = MG.cost(S.tac) * fitK();
    var win = gf > ga || (m.pk && m.pk[0] > m.pk[1]);
    m.win = win; m.rating = MG.rating(gf, ga, m.r, m.opp, m.pl); m.hurt = [];
    S.log.push({ opp: m.opp.n, gf: gf, ga: ga, pk: m.pk, rating: m.rating, label: m.label, win: win });
    Object.keys(S.out).forEach(function (id) { if (--S.out[id] <= 0) { delete S.out[id]; delete S.why[id]; if (S.st[id] != null) S.st[id] = Math.min(S.st[id], 85); } });   /* 돌아온 선수는 아직 완전한 몸이 아니다 */
    Object.keys(m.played).forEach(function (id) {
      /* 부상: 90분에 약 3.5%. 지쳤거나(체력 70 아래) 31살 이상이거나 강한 압박을 쓰면 더 자주 */
      var pp = P(id), risk = .035 * m.played[id] / 90 * (S.st[id] < 70 ? 1 + (70 - S.st[id]) / 22 : 1) * (MK.age(pp) >= 31 ? 1.35 : 1) * (S.tac.press === 'high' ? 1.2 : 1);
      if (!S.out[id] && rng() < risk) { var inj = hurt(); S.out[id] = inj[1]; S.why[id] = inj[0]; m.hurt.push(pp.n + ' · ' + inj[0] + ' · ' + inj[1] + '경기'); }
      S.st[id] = Math.max(25, Math.round(S.st[id] - cost * m.played[id] / 90));
    });
    var rec = REC[S.mode];
    S.squad.forEach(function (id) { S.st[id] = Math.min(100, S.st[id] + rec); });
    moodAfter(m, win, !win && gf < ga); m.pr = playerRatings(m, win, !win && gf < ga); unrest(m); cardsAfter(m);
    m.grew = [];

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
    } else if (m.cup) {
      var cu = S.mu.cup; cu.opp = null;
      if (win) { if (++cu.stage >= 4) { S.mu.cupWon = true; trustAdd(10); m.note.push(['ok', '🏆 컵 대회 우승!']); } } else { cu.alive = false; m.note.push(['no', '컵 대회 탈락']); }
    } else {
      var u = S.mu;
      u.fx[u.rd].forEach(function (x) {
        if (x[0] === 0) MG.addResult(u.t, 0, x[1], gf, ga);
        else if (x[1] === 0) MG.addResult(u.t, x[0], 0, ga, gf);
        else { var r2 = MG.simOther(t.opps[x[0] - 1], t.opps[x[1] - 1], true, rng); MG.addResult(u.t, x[0], x[1], r2[0], r2[1]); }
      });
      if (++u.rd === u.fx.length) {
        var pos = 0; MG.sorted(u.t).forEach(function (x, i) { if (x.i === 0) pos = i + 1; });
        finish((pos === 1 ? '리그 우승' : '리그 ' + pos + '위') + (u.cupWon ? ' · 컵 우승' : ''));
      }
    }
    boardAfter(m, win, !win && gf < ga); S.wk = null;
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
    var sv = load(), s = '<section class="hero"><p class="eyebrow">PROCESS GAME</p><h1>내가<br><em>감독</em>이라면</h1><p class="lead">선발과 역할, 전술을 정하고 경기 중에도 멈춰서 지시합니다.</p></section>';
    if (sv && !sv.end) s += '<button class="card resume" data-act="resume"><span class="tag">이어서 하기</span><b>' + h(D[sv.mode].name) + '</b><small>' + sv.log.length + '경기 진행</small></button>';
    s += '<button class="card team" data-act="new" data-mode="kr"><i class="kit kr"></i><b>South Korea</b><small>26명을 뽑아 조별리그 3경기와 토너먼트를 치릅니다. 지면 끝.</small><span class="tag">대회 · 최대 7경기</span></button>';
    s += '<button class="card team" data-act="new" data-mode="mu"><i class="kit mu"></i><b>Man Utd</b><small>리그 38경기를 이어 갑니다. 체력을 나눠 써야 시즌을 버팁니다.</small><span class="tag">시즌 · 38경기</span></button>';
    s += '<p class="fine">진행은 이 기기에 저장됩니다. 팬이 만든 시뮬레이션이며 구단 · 협회 · 대회와 공식 제휴가 없습니다. 선수 능력치는 재미를 위한 임의의 값입니다.</p>';
    s += '<a class="out" href="../index.html">PROCESS 홈으로</a>';
    return s;
  }

  function vPick() {
    var t = T(), n = S.squad.length, gk = 0, s = bar('소집 명단', t.pick + '명을 뽑습니다 · 처음 값은 최근 실제 소집');
    S.squad.forEach(function (id) { if (P(id).p === 'GK') gk++; });
    s += '<div class="list">';
    LINES.forEach(function (L) {
      s += '<h3>' + L[1] + '</h3>';
      t.squad.forEach(function (p) {
        if (MG.LINE[p.p] !== L[0]) return;
        var on = S.squad.indexOf(p.id) >= 0;
        s += '<button class="prow' + (on ? ' on' : '') + '" data-act="toggle" data-id="' + p.id + '" aria-pressed="' + on + '"><span class="pos">' + p.p + '</span><b>' + h(p.n) + '</b><span class="num">' + p.o + '</span><span class="chk">' + (on ? '소집' : '') + '</span>' + attrLine(p) + '</button>';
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
      + scRow('약점', 'g', 'weak', MG.WEAK[o.weak], full === 1) + scRow('강점', 'r', 'strong', MG.STRONG[o.strong], full === 1);
    if (full) s += scRow('수비', '', 'b', MG.SCOUT.b[o.b], full === 1) + scRow('압박', '', 'pr', MG.SCOUT.pr[o.pr], full === 1) + scRow('공격', '', 'at', MG.SCOUT.at[o.at], full === 1) + scRow('코너킥 수비', '', 'sp', MG.SCOUT.sp[o.sp], full === 1);
    if (full === 1) s += '<p class="fine">정찰 ' + scLeft() + '회 남음 — 여섯 가지 중 셋만 알아볼 수 있습니다.</p>';
    if (o.miss) s += '<p><i>결장</i>' + o.miss.slice(0, 6).map(function (x) { return h(x.n) + '(' + x.w + ')'; }).join(', ') + (o.miss.length > 6 ? ' 외 ' + (o.miss.length - 6) + '명' : '') + '</p>';
    return s + '</div>';
  }
  /* 경기 전 나흘 훈련 계획. 부하(LOAD)가 쌓이거나 경기 전날 고강도, 쉬는 날 없는 계획은 훈련 부상을 부른다 */
  var TRAIN = [['off', '휴식'], ['rest', '회복'], ['att', '공격 전술'], ['def', '수비 전술'], ['sp', '세트피스'], ['grow', '개인 기량'], ['fit', '체력(고강도)']];
  var LOAD = { off: 0, rest: 1, att: 2, def: 2, sp: 1, grow: 2, fit: 3 }, STD = { off: 5, rest: 3, att: -1.5, def: -1.5, sp: 0, grow: -1.5, fit: -4 }, DAYS = ['D-4', 'D-3', 'D-2', 'D-1'];
  function plan4() { var w = wk(); if (!w.plan) w.plan = [null, null, null, null]; return w.plan; }
  function tn(k) { var w = wk(); return w.train && w.plan ? w.plan.filter(function (x) { return x === k; }).length : 0; }
  function fitK() { return 1 - .1 * Math.min(2, tn('fit')); }
  function trName(k) { var n = ''; TRAIN.forEach(function (t) { if (t[0] === k) n = t[1]; }); return n; }
  function runTraining() {
    var w = wk(), pl = plan4(), L = 0, dst = 0, i, rep = { warn: [], hurt: [], lazy: [], sharp: [], grew: [] };
    pl.forEach(function (k) { L += LOAD[k]; dst += STD[k]; });
    var fitIds = S.squad.filter(function (id) { return !S.out[id]; }), avg = 0; fitIds.forEach(function (id) { avg += S.st[id]; }); avg /= Math.max(1, fitIds.length);
    var risk = .03 + .035 * Math.max(0, L - 7);
    if (L > 7) rep.warn.push('훈련량이 많았습니다');
    if (pl[3] === 'fit') { risk += .1; rep.warn.push('경기 전날 고강도 훈련을 했습니다'); }
    for (i = 1; i < 4; i++) if (pl[i] === 'fit' && pl[i - 1] === 'fit') { risk += .07; rep.warn.push('고강도 훈련을 이틀 연속 했습니다'); break; }
    if (pl.indexOf('off') < 0 && pl.indexOf('rest') < 0) { risk += .05; rep.warn.push('쉬는 날이 하루도 없었습니다'); }
    if (avg < 75 && L >= 8) { risk += .06; rep.warn.push('지친 선수단에 무리한 훈련이었습니다'); }
    fitIds.forEach(function (id) { S.st[id] = Math.max(25, Math.min(100, Math.round(S.st[id] + dst))); });
    for (i = 0; i < 2; i++) if (fitIds.length > 14 && rng() < risk - i * .12) {
      var cand = fitIds.filter(function (id) { return !S.out[id]; }).sort(function (a, b) { return S.st[a] - S.st[b]; }), tid = cand[Math.floor(rng() * rng() * cand.length)], inj = hurt(risk < .15);   /* 지친 선수가 더 잘 다친다 */
      S.out[tid] = inj[1]; S.why[tid] = inj[0]; rep.hurt.push(P(tid).n + ' · ' + inj[0] + ' · ' + inj[1] + '경기');
    }
    var ng = tn0(pl, 'grow'); if (ng) squad().filter(function (p) { return MK.age(p) <= 23 && p.o < 90 && !S.out[p.id]; }).forEach(function (p) { if (rng() < .05 * ng) { S.dev[p.id] = (S.dev[p.id] || 0) + 1; delete PC[p.id]; rep.grew.push(p.n); } });
    /* 훈련 태도: 기분이 나쁜 선수일수록 대충 한다 */
    S.lazy = {}; S.sharp = {};
    if (pl.some(function (k) { return k !== 'off'; })) fitIds.forEach(function (id) {
      if (S.out[id]) return; var pp = P(id), e = 62 + (mor(id) - 70) * .5 + (temper(pp) === 'pro' ? 10 : 0) + (rng() - .5) * 56 - (L >= 9 ? 8 : 0);
      if (e < 38) { S.lazy[id] = 1; rep.lazy.push(pp.n); } else if (e > 90) { S.sharp[id] = 1; rep.sharp.push(pp.n); }
    });
    w.rep = rep; w.train = true; w.L = L;
    S.xi = S.xi.filter(function (id) { return true; }); fixXI(false);
  }
  function tn0(pl, k) { return pl.filter(function (x) { return x === k; }).length; }
  function trainBox() {
    var w = wk(), pl = plan4(), s = '<div class="box"><h3>경기 전 훈련 계획</h3>';
    if (!w.train) {
      DAYS.forEach(function (d, i) { s += '<div class="tday"><b>' + d + '</b><div class="chips">' + TRAIN.map(function (t) { return '<button class="chip' + (pl[i] === t[0] ? ' on' : '') + '" data-act="plan" data-d="' + i + '" data-v="' + t[0] + '" aria-pressed="' + (pl[i] === t[0]) + '">' + t[1] + '</button>'; }).join('') + '</div></div>'; });
      var left = pl.filter(function (x) { return !x; }).length;
      return s + '<p class="fine">나흘을 모두 정해야 합니다. 고강도를 몰아 하거나 경기 전날 무리하면 훈련 중 부상이 납니다.</p><button class="btn" data-act="trainrun"' + (left ? ' aria-disabled="true" style="opacity:.45"' : '') + '>' + (left ? left + '일 남음' : '훈련 진행') + '</button></div>';
    }
    var r = w.rep || { warn: [], hurt: [], lazy: [], sharp: [], grew: [] };
    s += '<p class="fine">' + pl.map(function (k, i) { return DAYS[i] + ' ' + trName(k); }).join(' · ') + '</p><h3>훈련 보고</h3>';
    r.warn.forEach(function (x) { s += '<p class="no">⚠ ' + x + '</p>'; });
    r.hurt.forEach(function (x) { s += '<p class="no">훈련 중 부상: ' + h(x) + ' 결장</p>'; });
    if (r.lazy.length) s += '<p class="no">😒 훈련 불성실: ' + h(r.lazy.join(', ')) + ' — 이번 경기 몸이 무겁습니다. 선발에서 빼도 불만을 갖지 않습니다.</p>';
    if (r.sharp.length) s += '<p class="ok">🔥 훈련 최고: ' + h(r.sharp.join(', ')) + '</p>';
    if (r.grew.length) s += '<p class="ok">성장: ' + h(r.grew.join(', ')) + ' · 능력치 +1</p>';
    if (!r.warn.length && !r.hurt.length && !r.lazy.length) s += '<p class="ok">큰 문제 없이 마쳤습니다.</p>';
    return s + '</div>';
  }
  var TRAIN_SAY_OLD = { rest: '체력이 더 빨리 돌아옵니다.', att: '다음 경기 득점 기회가 조금 늘어납니다.', def: '다음 경기 실점 위험이 조금 줄어듭니다.', sp: '다음 경기 세트피스 공격과 수비가 좋아집니다.', grow: '23살 이하 선수가 가끔 성장합니다. 대신 체력이 덜 돌아옵니다.' };

  /* ───── 이적 시장 (맨유 시즌: 개막 전 · 19라운드 뒤) ───── */
  function mktOpen() { return S.mode === 'mu' && !S.end && (S.mu.rd === 0 || S.mu.rd === 19); }
  function mkt() {
    var u = S.mu;
    if (!u.mkt || u.mkt.rd !== u.rd) u.mkt = { rd: u.rd, t: MK.scout(squad(), T().opps.map(function (o) { return o.n; }), rng, ++S.seq, null, T().pool, seen()), offers: {}, more: 0 };
    return u.mkt;
  }
  /* 이미 데려왔거나 지금 목록에 있는 선수는 다시 추천하지 않는다 */
  function seen() { var o = {}; S.extra.forEach(function (p) { o[p.id] = 1; }); if (S.mu.mkt) S.mu.mkt.t.forEach(function (t) { o[t.p.id] = 1; }); return o; }
  function vMarket() {
    var k = mkt(), tab = S.mtab || 'buy', s = bar('이적 시장', '예산 ' + MK.money(S.mu.cash) + ' · 선수단 ' + S.squad.length + '명');
    s += '<div class="tabs two" role="tablist"><button role="tab" class="tab' + (tab === 'buy' ? ' on' : '') + '" data-act="mtab" data-t="buy">스카우트 추천</button><button role="tab" class="tab' + (tab === 'sell' ? ' on' : '') + '" data-act="mtab" data-t="sell">선수 팔기</button></div>';
    if (tab === 'buy') {
      var nd = MK.needs(squad()).slice(0, 3);
      s += '<div class="box"><h3>스카우트 보고</h3><p class="fine">' + nd.map(function (x) { return MG.ROLE_KO[x.role] + (x.n < MK.WANT[x.role] ? '(' + x.n + '명뿐)' : '(주전 ' + x.lv + ')'); }).join(', ') + ' 보강을 권합니다. 능력치는 추정 범위이고, 데려와 봐야 정확히 압니다.</p></div><div class="list">';
      k.t.forEach(function (t, i) {
        var st = t.st === 'in' ? '영입 완료' : t.st === 'no' ? '협상 결렬' : t.st === 'ref' ? '선수가 거절' : '';
        s += '<button class="prow tg' + (st ? ' done' : '') + '" data-act="target" data-i="' + i + '"' + (st ? ' disabled' : '') + '><span class="pos">' + t.p.p + '</span><b>' + h(t.p.n) + '</b><span class="num">' + (t.st === 'in' ? t.p.o : t.est[0] + '~' + t.est[1]) + '</span><span class="st' + (!st && t.ask > S.mu.cash ? ' low' : '') + '">' + (st || MK.money(t.ask)) + '</span><span class="attrs"><i>' + t.p.g + '살</i><i>' + h(t.club) + '</i><i>' + t.say + '</i>' + (t.p.inj ? '<i class="bad">부상 중 · ' + t.p.iw + ' ' + t.p.inj + '경기</i>' : '') + '</span></button>';
      });
      s += '</div><div class="box"><h3>더 찾아보기 · 10억</h3><div class="chips">' + Object.keys(MK.WANT).map(function (r) { return '<button class="chip" data-act="more" data-r="' + r + '"' + (S.mu.cash < 10 ? ' disabled' : '') + '>' + r + '</button>'; }).join('') + '</div><p class="fine">포지션을 고르면 스카우트가 후보 셋을 더 찾아옵니다.</p></div>';
    } else {
      s += '<p class="fine">제안가는 이번 이적 시장 동안 그대로입니다. 선수단은 18명 아래로, 골키퍼는 2명 아래로 줄일 수 없습니다.</p><div class="list">';
      squad().slice().sort(function (a, b) { return b.o - a.o; }).forEach(function (p) {
        if (k.offers[p.id] == null) k.offers[p.id] = MK.sellOffer(p, rng);
        s += '<button class="prow tg" data-act="sellask" data-id="' + p.id + '"><span class="pos">' + p.p + '</span><b>' + h(p.n) + '</b><span class="num">' + p.o + '</span><span class="st">' + MK.money(k.offers[p.id]) + '</span><span class="attrs"><i>' + MK.age(p) + '살</i>' + (S.xi.indexOf(p.id) >= 0 ? '<i class="hi">선발</i>' : '') + '</span></button>';
      });
      s += '</div>';
    }
    save();
    return s + '<footer class="dock"><button class="btn" data-act="go" data-scr="hub">돌아가기</button></footer>';
  }
  function dealSheet(html) { return '<div class="shade" data-act="close"></div><div class="sheet deal" role="dialog">' + html + '</div>'; }
  function targetSheet(i) {
    var t = mkt().t[i], cash = S.mu.cash, low = Math.round(t.ask * .9 / 5) * 5;
    return dealSheet('<h3>' + h(t.p.n) + '<button class="x" data-act="close" aria-label="닫기">✕</button></h3><p class="fine">' + MG.ROLE_KO[t.p.p] + ' · ' + t.p.g + '살 · ' + h(t.club) + ' · 추정 능력 ' + t.est[0] + '~' + t.est[1] + '</p><p>' + t.say + '</p>' + (t.p.inj ? '<p class="no">지금 부상 중입니다(' + t.p.iw + '). 데려와도 ' + t.p.inj + '경기는 뛰지 못합니다.</p>' : '')
      + '<p class="price">요구액 <b>' + MK.money(t.ask) + '</b><span>예산 ' + MK.money(cash) + '</span></p>'
      + (t.ask > cash ? '<p class="no">예산이 모자랍니다. 선수를 팔아 돈을 만들거나 깎아서 제안해 보세요.</p>' : '')
      + '<div class="pair"><button class="btn ghost" data-act="bid" data-i="' + i + '" data-v="' + low + '"' + (low > cash ? ' disabled' : '') + '>' + MK.money(low) + '에 제안</button><button class="btn" data-act="bid" data-i="' + i + '" data-v="' + t.ask + '"' + (t.ask > cash ? ' disabled' : '') + '>요구액에 영입</button></div><p class="fine">깎아서 제안하면 거절당할 수 있고, 거절당하면 이번 시장에서는 다시 협상할 수 없습니다.</p>');
  }
  function sellSheet(id) {
    var p = P(id), offer = mkt().offers[id], gk = squad().filter(function (x) { return x.p === 'GK'; }).length;
    var block = S.squad.length <= 18 ? '선수단이 18명이라 더 팔 수 없습니다.' : p.p === 'GK' && gk <= 2 ? '골키퍼가 2명뿐이라 팔 수 없습니다.' : '';
    return dealSheet('<h3>' + h(p.n) + '<button class="x" data-act="close" aria-label="닫기">✕</button></h3><p class="fine">' + MG.ROLE_KO[p.p] + ' · ' + MK.age(p) + '살 · 능력 ' + p.o + '</p>' + attrLine(p)
      + '<p class="price">제안가 <b>' + MK.money(offer) + '</b></p>' + (block ? '<p class="no">' + block + '</p>' : '')
      + '<button class="btn" data-act="sell" data-id="' + id + '"' + (block ? ' disabled' : '') + '>' + MK.money(offer) + '에 팔기</button><p class="fine">팔면 되돌릴 수 없습니다.</p>');
  }
  function toast(text) { var o = document.getElementById('toast'); if (o) o.remove(); app.insertAdjacentHTML('beforeend', '<div class="toast" id="toast" role="status">' + h(text) + '</div>'); setTimeout(function () { var x = document.getElementById('toast'); if (x) x.remove(); }, 3200); }

  function vHub() {
    var t = T(), nm = nextMatch(), s = bar(t.name, S.mode === 'mu' ? (S.season > 1 ? S.season + '번째 시즌 · ' : '') + (S.mu.rd) + ' / 38 경기' : STAGE[S.kr.stage]);
    s += oppCard(nm, 1);
    if (mktOpen()) s += '<button class="card mkt" data-act="go" data-scr="market"><span class="tag">이적 시장 열림</span><b>예산 ' + MK.money(S.mu.cash) + '</b><small>스카우트 추천을 보고 영입하거나 선수를 팝니다. 다음 경기를 치르면 닫힙니다.</small></button>';
    offers(); if (nm.big) s += '<p class="bigm">🔥 빅매치 — 큰 경기에 강한 선수(승부사)와 약한 선수(여린 편)가 갈립니다</p>';
    s += boardBox();
    s += offerBox();
    s += trainBox();
    if (wk().train) s += pressBox();
    s += moodBox();
    var tired = squad().filter(function (p) { return S.st[p.id] < 70 || S.out[p.id]; }).sort(function (a, b) { return S.st[a.id] - S.st[b.id]; }).slice(0, 6);
    if (tired.length) {
      s += '<div class="box"><h3>몸 상태</h3><div class="chips">';
      tired.forEach(function (p) { s += '<span class="chip ' + (S.out[p.id] ? 'low' : stCls(S.st[p.id])) + '">' + h(p.n) + ' ' + (S.out[p.id] ? (S.why[p.id] || '부상') + ' ' + S.out[p.id] + '경기' : S.st[p.id]) + '</span>'; });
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
    return s + '<footer class="dock"><button class="btn" data-act="go" data-scr="lineup"' + (wk().train && wk().pc ? '' : ' aria-disabled="true" style="opacity:.45"') + '>' + (!wk().train ? '먼저 훈련을 진행하세요' : !wk().pc ? '기자회견에 답해 주세요' : '선발 짜기') + '</button></footer>';
  }

  /* 운동장 위 이름표: 길면 줄인다(Heung-Min Son → Heung-Min, M. Fernández-Pardo → Fernández-Pardo) */
  function tag(n) { if (n.length <= 12) return n; var t = n.split(' '); if (t.length < 2) return n; return /^.\.$/.test(t[0]) ? t.slice(1).join(' ') : t.slice(0, -1).join(' '); }
  function pitch(tap) {
    var slots = MG.FORMS[F()], s = '<div class="pitch"><span class="circle"></span>';
    S.xi.forEach(function (id, i) {
      var p = P(id), f = MG.fit(p, slots[i][0]), st = S.st[id];
      s += '<' + (tap ? 'button data-act="slot" data-i="' + i + '"' : 'div') + ' class="pl' + (slots[i][0] === 'GK' ? ' gk' : '') + (f < .9 ? ' off' : '') + ' ' + stCls(st) + '" style="left:' + slots[i][1] + '%;top:' + slots[i][2] + '%"><i>' + slots[i][0] + '</i><u>' + h(tag(p.n)) + '</u>' + (S.roles[i] && S.roles[i] !== MG.ROLES[slots[i][0]][0][0] ? '<small>' + MG.roleName(slots[i][0], S.roles[i]) + '</small>' : '') + '</' + (tap ? 'button' : 'div') + '>';
    });
    return s + '</div>';
  }
  function vLineup() {
    fixXI(false);
    var nm = nextMatch(), r = MG.ratings(xiObjs()), s = bar('선발 11명', nm.label + ' · ' + nm.opp.n);
    s += '<div class="chips forms">' + Object.keys(MG.FORMS).filter(function (f) { return f !== '*'; }).map(function (f) { return '<button class="chip' + (f === S.form ? ' on' : '') + '" data-act="form" data-f="' + f + '">' + f + '</button>'; }).join('') + '</div>';
    s += pitch(true) + '<p class="draghint">선수를 끌어 자리를 옮깁니다. 다른 선수 위에 놓으면 서로 바뀝니다.' + (S.pos ? ' 포메이션을 누르면 원래 자리로 돌아갑니다.' : '') + '</p>';
    s += '<div class="meter"><span>공격 <b>' + Math.round(r.att) + '</b></span><span>수비 <b>' + Math.round(r.def) + '</b></span><span>체력 <b>' + Math.round(r.stam) + '</b></span><span>상대 <b>' + power(nm.opp) + '</b></span></div>';
    s += chemLine();
    s += '<p class="fine">자리를 누르면 선수와 역할을 바꿉니다. 점선은 제 포지션이 아닌 선수, 주황 · 빨강은 지친 선수입니다.</p>';
    return s + '<footer class="dock two"><button class="btn ghost" data-act="auto">자동 선발</button><button class="btn" data-act="go" data-scr="tactics">전술 고르기</button></footer>';
  }
  function sheet(i) {
    var role = MG.FORMS[F()][i][0], cur = S.xi[i], live = S.m && !S.m.done, rk = MG.roleOk(role, S.roles[i]);
    var list = squad().filter(function (p) { return !live || p.id === cur || (S.xi.indexOf(p.id) < 0 && S.m.off.indexOf(p.id) < 0); })
      .sort(function (a, b) { return MG.eff(b, role, S.st[b.id], rk) - MG.eff(a, role, S.st[a.id], rk); });
    var s = '<div class="shade" data-act="close"></div><div class="sheet" role="dialog" aria-label="선수 고르기"><h3>' + MG.ROLE_KO[role] + (live ? ' · 교체' : '') + '<button class="x" data-act="close" aria-label="닫기">✕</button></h3>';
    s += '<div class="roles"><span>역할</span>' + MG.ROLES[role].map(function (o) { return '<button class="chip' + (o[0] === rk ? ' on' : '') + '" data-act="role" data-i="' + i + '" data-v="' + o[0] + '" aria-pressed="' + (o[0] === rk) + '">' + o[1] + '</button>'; }).join('') + '</div><p class="fine">숫자는 이 자리 · 이 역할에서의 점수입니다. 역할을 바꾸면 달라집니다.</p><div class="list">';
    list.forEach(function (p) {
      var inXI = S.xi.indexOf(p.id) >= 0, out = S.out[p.id] > 0, f = MG.fit(p, role), sc = Math.round(MG.slotVal(p, role, rk) * f);
      s += '<button class="prow' + (p.id === cur ? ' on' : '') + '" data-act="' + (live ? 'subin' : 'put') + '" data-i="' + i + '" data-id="' + p.id + '"' + (out || (live && p.id === cur) ? ' disabled' : '') + '><span class="pos' + (f < .9 ? ' off' : '') + '">' + p.p + '</span><b>' + h(p.n) + '</b><span class="num' + (sc > p.o + 1 ? ' up' : sc < p.o - 3 ? ' dn' : '') + '">' + sc + '</span><span class="st ' + stCls(S.st[p.id]) + '">' + (out ? (S.why[p.id] || '부상') + ' ' + S.out[p.id] + '경기' : '체력 ' + S.st[p.id] + ' · ' + mood(p.id)[0] + ' ' + mood(p.id)[1] + ' · ' + TEMPER_KO[temper(p)] + (p.id === S.cap ? ' · Ⓒ' : '') + (S.lazy && S.lazy[p.id] ? ' · 😒 훈련 불성실' : S.sharp && S.sharp[p.id] ? ' · 🔥 훈련 최고' : '')) + '</span><span class="chk">' + (p.id === cur ? '지금' : inXI ? '선발' : '') + '</span>' + attrLine(p) + '</button>';
    });
    return s + '</div></div>';
  }
  function subSheet() {
    var slots = MG.FORMS[F()], xi = liveXI();
    var s = '<div class="shade" data-act="close"></div><div class="sheet" role="dialog" aria-label="교체"><h3>누구를 바꿀까요<button class="x" data-act="close" aria-label="닫기">✕</button></h3><div class="list">';
    xi.forEach(function (x, i) { var st = Math.round(x.st); s += '<button class="prow" data-act="slot" data-i="' + i + '"><span class="pos">' + slots[i][0] + '</span><b>' + h(x.p.n) + '</b><span class="num">' + x.p.o + '</span><span class="st ' + stCls(st) + '">체력 ' + st + '</span><span class="chk"></span></button>'; });
    return s + '</div></div>';
  }

  function vTactics() {
    var half = S.m && !S.m.done, nm = half ? { opp: S.m.opp, label: S.m.label } : nextMatch(), tab = S.tab || 'att';
    var s = bar(half ? '경기 중 전술' : '전술', nm.label + ' · ' + nm.opp.n);
    s += '<details class="scout"' + (S.scoutOpen ? ' open' : '') + '><summary><b>' + h(nm.opp.n) + ' 분석</b><span>' + (known('weak') ? MG.WEAK[nm.opp.weak] : '정찰한 내용 보기') + '</span></summary>' + oppCard(nm, true) + '</details>';
    s += '<div class="presets"><span>한 번에</span>' + MG.PRESETS.map(function (p, i) { return '<button class="chip" data-act="preset" data-i="' + i + '">' + p[0] + '</button>'; }).join('') + '</div>';
    s += '<div class="tabs" role="tablist">' + MG.TABS.map(function (t) { return '<button role="tab" aria-selected="' + (t[0] === tab) + '" class="tab' + (t[0] === tab && (half || wk().tabs[t[0]]) ? ' on' : '') + '" data-act="tab" data-t="' + t[0] + '">' + t[1] + (!half && wk().tabs[t[0]] ? ' ✓' : '') + '</button>'; }).join('') + '</div>';
    s += '<div class="bdwrap">' + BD.tactic({ form: F(), tac: S.tac, opp: nm.opp, tab: tab, roles: roleList() }) + '<p>' + BD.HINT[tab] + '</p></div>';
    MG.TAC[tab].forEach(function (q) {
      s += '<div class="q"><h3>' + q.q + '</h3><div class="opts n' + q.o.length + '">' + q.o.map(function (o) { return '<button class="opt' + (S.tac[q.k] === o[0] ? ' on' : '') + '" data-act="tac" data-k="' + q.k + '" data-v="' + o[0] + '" aria-pressed="' + (S.tac[q.k] === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div></div>';
    });
    s += '<div class="sum">' + MG.TABS.map(function (t) { return '<p><b>' + t[1] + '</b>' + MG.TAC[t[0]].map(function (q) { var l = ''; q.o.forEach(function (o) { if (o[0] === S.tac[q.k]) l = o[1]; }); return l; }).join(' · ') + '</p>'; }).join('') + '</div>';
    s += '<p class="fine">앞에서 압박하거나 즉시 압박을 쓰면 체력이 더 빨리 떨어집니다. 전술은 다음 경기에도 그대로 남습니다.</p>';
    if (half) return s + '<footer class="dock"><button class="btn" data-act="go" data-scr="live">경기로 돌아가기</button></footer>';
    return s + '<footer class="dock two"><button class="btn ghost" data-act="go" data-scr="lineup">선발 다시</button><button class="btn" data-act="kick"' + (tabsLeft() ? ' aria-disabled="true" style="opacity:.45"' : '') + '>' + (tabsLeft() ? '탭 ' + (4 - tabsLeft()) + '/4 확인' : '경기 시작') + '</button></footer>';
  }

  function evLi(e) { return '<li class="' + (e.us ? 'us' : 'them') + (e.t ? ' min' : '') + '"><b>' + e.m + '′</b><span>' + h(e.text) + (e.sp ? '<i class="spt">세트피스</i>' : '') + '</span></li>'; }
  var MOOD = [['hold', '지키기'], ['same', '균형'], ['attack', '공격적으로']];
  function vLive() {
    var m = S.m;
    return bar(m.label, T().name + ' · ' + m.opp.n) + '<div class="score"><span id="sf">0</span><i>:</i><span id="sa">0</span><p id="clock"></p></div><p class="stat" id="stat"></p>'
      + '<div class="bdwrap live" id="lb"></div><p class="draghint" style="text-align:center;margin:0">주요 장면만 실제 속도로 보여 줍니다. 화면을 누르면 장면을 넘깁니다.</p><div class="ctl" id="ctl"><span class="spd" role="group" aria-label="경기 속도">' + [1, 2, 4].map(function (v) { return '<button class="chip' + ((S.spd || 1) === v ? ' on' : '') + '" data-act="spd" data-v="' + v + '">' + v + '배</button>'; }).join('') + '</span><button class="btn ghost" data-act="pause">멈추고 지시하기</button></div><div class="shouts" id="sh">' + shoutRow() + '</div><div id="after"></div>'
      + '<ul class="tl" id="tl">' + m.ev.concat(m.mv || []).sort(function (a, b) { return b.m - a.m; }).map(evLi).join('') + '</ul>';
  }
  function paintLive(hit) {
    var m = S.m, g = function (id) { return document.getElementById(id); };
    if (!g('sf')) return;
    g('sf').textContent = m.gf; g('sa').textContent = m.ga;
    g('clock').textContent = m.done ? (m.pk ? '승부차기 ' + m.pk[0] + ' : ' + m.pk[1] : '경기 종료') : m.pause && m.min === 45 ? '하프타임' : m.min + '′' + (m.pause ? ' · 멈춤' : '');
    var st = m.st || newSt();
    g('stat').textContent = '슛 ' + m.sh + '(' + st.sot[0] + ') : ' + m.shA + '(' + st.sot[1] + ') · 점유율 ' + m.poss + '% · 코너킥 ' + st.ck[0] + ' : ' + st.ck[1] + ' · 교체 ' + m.subs + '/5';
    if (PT) {
      var tc = S.tac, op = m.opp;
      PT.flow({ poss: clamp01((m.pl ? m.pl.poss : 50) / 100 + (m.mood === 'attack' ? .04 : m.mood === 'hold' ? -.05 : 0)),
        us: { block: tc.press, line: (tc.line === 'high' ? -4 : tc.line === 'deep' ? 4 : 0) + (m.mood === 'attack' ? -3 : m.mood === 'hold' ? 4 : 0), cp: tc.lose === 'cp', counter: tc.win === 'counter', long: tc.build === 'long', lane: tc.lane, roles: roleList().map(function (r) { return r.k; }) },
        op: { block: op.pr === 'H' ? 'high' : op.b === 'L' ? 'low' : 'mid', line: op.b === 'H' ? -4 : op.b === 'L' ? 4 : 0, cp: op.pr === 'H', counter: op.strong === 'fastCounter', long: op.strong === 'aerial', lane: op.at === 'W' ? 'wide' : 'center', roles: [] } });
      PT.pause(m.pause);
    }
  }
  /* 하프타임 팀 토크: 같은 말도 상황(이기는 중 · 지는 중 · 기대치)과 선수 성격에 따라 다르게 먹힌다 */
  var TALK = [['praise', '잘하고 있다'], ['calm', '침착하게 하자'], ['push', '더 할 수 있다'], ['angry', '이게 뭐냐']];
  var TALK_BASE = { praise: [-2, 0, 2], calm: [0, 1, 1], push: [1, 2, 0], angry: [2, 0, -3] };
  function temper(pp) { var hsh = 0, i, id = String(pp.id); for (i = 0; i < id.length; i++) hsh = (hsh * 31 + id.charCodeAt(i)) % 97; return MK.age(pp) <= 21 && hsh % 3 ? 'shy' : hsh % 3 === 0 ? 'fiery' : hsh % 3 === 1 ? 'pro' : 'shy'; }
  function talk(k) {
    var m = S.m, d = m.gf - m.ga, gap = m.r ? m.r.avg - (m.opp.att + m.opp.def) / 2 : 0, exp = gap > 2 ? 1 : gap < -2 ? -1 : 0, perf = d - exp * .6, band = perf > .4 ? 2 : perf < -.4 ? 0 : 1, sum = 0;
    var capIn = S.xi.indexOf(capId()) >= 0, capT = temper(P(capId())), capSad = mor(capId()) < 45;
    var list = S.xi.map(function (id) {
      var pp = P(id), tp = temper(pp), v = TALK_BASE[k][band];
      if (band === 2 && d >= 2) v = k === 'praise' ? -1 : k === 'push' ? 1 : v;   /* 크게 앞설 때 칭찬은 방심을 부른다 */
      if (tp === 'fiery') v += k === 'angry' ? 1 : k === 'calm' ? -1 : 0; else if (tp === 'shy') v += k === 'angry' ? -2 : k === 'praise' ? 1 : 0; else v += k === 'push' ? 1 : 0;
      if (capIn) v += capT === 'pro' && (k === 'calm' || k === 'push') ? 1 : capT === 'fiery' && k === 'angry' ? 1 : 0; if (capIn && capSad) v -= 1;
      v += Math.round((rng() - .5) * 2); sum += v; morAdd(id, v * 3);
      return { n: pp.n, v: v, t: v >= 2 ? '😄 의욕이 넘칩니다' : v === 1 ? '고개를 끄덕입니다' : v === 0 ? '덤덤합니다' : k === 'angry' ? '위축됐습니다' : k === 'praise' ? '느슨해졌습니다' : '시큰둥합니다' };
    });
    var eff = Math.max(-.1, Math.min(.1, sum / list.length / 2 * .08));
    list.sort(function (a, b) { return Math.abs(b.v) - Math.abs(a.v); });
    m.talk = { k: k, eff: eff, list: list.slice(0, 4) }; m.dirty = true; save();
  }
  function talkBox() {
    var m = S.m; if (m.min !== 45) return '';
    if (!m.talk) return '<h3>팀 토크</h3><div class="opts n2">' + TALK.map(function (o) { return '<button class="opt" data-act="talk" data-v="' + o[0] + '">“' + o[1] + '”</button>'; }).join('') + '</div>';
    var e = m.talk.eff, nm = ''; TALK.forEach(function (o) { if (o[0] === m.talk.k) nm = o[1]; });
    return '<h3>팀 토크 · “' + nm + '”</h3><p class="talkres ' + (e > .015 ? 'ok' : e < -.015 ? 'no' : '') + '">' + (e > .04 ? '선수들이 크게 반응했습니다.' : e > .015 ? '분위기가 조금 올라왔습니다.' : e < -.04 ? '라커룸 분위기가 가라앉았습니다.' : e < -.015 ? '몇몇이 좋지 않게 받아들였습니다.' : '별다른 반응이 없습니다.') + '</p><ul class="talkl">' + m.talk.list.map(function (x) { return '<li><b>' + h(x.n) + '</b><span class="' + (x.v > 0 ? 'ok' : x.v < 0 ? 'no' : '') + '">' + x.t + '</span></li>'; }).join('') + '</ul>';
  }
  function panel() {
    var m = S.m, el = document.getElementById('after'); if (!el) return;
    el.innerHTML = '<div class="box half"><h3>' + (m.min === 45 ? '하프타임' : m.min + '분') + ' · 지시</h3>' + (m.adapt && m.min >= 45 ? '<p class="no">👀 ' + m.adapt + '</p>' : '') + '<div class="opts">' + MOOD.map(function (o) { return '<button class="opt' + (m.mood === o[0] ? ' on' : '') + '" data-act="mood" data-v="' + o[0] + '" aria-pressed="' + (m.mood === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div>'
      + talkBox() + '<div class="pair"><button class="btn ghost" data-act="go" data-scr="tactics">전술 바꾸기</button><button class="btn ghost" data-act="subopen"' + (m.subs >= 5 ? ' disabled' : '') + '>교체 ' + m.subs + '/5</button></div>'
      + '<button class="btn" data-act="resume2">경기 계속</button></div>';
    paintLive(false);
  }
  function clamp01(v) { return Math.max(.25, Math.min(.75, v)); }
  function oppForm(o) { return MG.FORMS[o.b === 'L' ? '4-4-2' : o.at === 'W' ? '4-3-3' : '4-2-3-1']; }
  function startLive() {
    var m = S.m;
    if (PT && !fast() && !m.done) { PT.mount(document.getElementById('lb'), { us: MG.FORMS[F()], op: oppForm(m.opp), names: S.xi.map(function (id) { return tag(P(id).n); }), colUs: T().color, start: m.min >= 45 ? 1 : 0 }); PT.speed(S.spd || 1); }
    else if (PT) PT.stop();
    paintLive(false); if (m.pause) panel();
    clearInterval(timer); timer = setInterval(tick, fast() ? 4 : Math.round(380 / (S.spd || 1)));
  }

  var GRADE = { ok: '통했습니다', so: '무난했습니다', no: '막혔습니다' };
  function vResult() {
    var m = S.m, res = m.gf > m.ga || (m.pk && m.win) ? ['승리', 'w'] : m.gf < m.ga || m.pk ? ['패배', 'l'] : ['무승부', 'd'];
    var s = bar(m.label, '경기 종료') + '<div class="final"><span class="res ' + res[1] + '">' + res[0] + '</span><div class="score big"><span>' + m.gf + '</span><i>:</i><span>' + m.ga + '</span></div><p>' + h(T().name) + ' · ' + h(m.opp.n) + (m.pk ? ' · 승부차기 ' + m.pk[0] + ':' + m.pk[1] : '') + '</p></div>';
    var ev = m.ev;
    var st = m.st || newSt();
    s += '<p class="stat">슛 ' + m.sh + '(' + st.sot[0] + ') : ' + m.shA + '(' + st.sot[1] + ') · 점유율 ' + m.poss + '% · 기대 득점 ' + m.xg.toFixed(1) + ' : ' + m.xgA.toFixed(1) + '</p>'
      + '<p class="stat">코너킥 ' + st.ck[0] + ' : ' + st.ck[1] + ' · 파울 ' + st.fl[0] + ' : ' + st.fl[1] + ' · 경고 ' + st.yc[0] + ' : ' + st.yc[1] + ' · 오프사이드 ' + st.off[0] + ' : ' + st.off[1] + '</p>';
    if (ev.length) s += '<ul class="tl">' + ev.map(evLi).join('') + '</ul>';
    s += '<div class="box note"><h3>감독 평점 <b>' + m.rating.toFixed(1) + '</b></h3>';
    MG.TABS.forEach(function (t) {
      var p = m.pl.ph[t[0]], g = MG.grade(p.v), seen = {};
      s += '<div class="phase ' + g + '"><h4>' + t[1] + '<em>' + GRADE[g] + '</em></h4>';
      p.say.forEach(function (x) { if (seen[x.t]) return; seen[x.t] = 1; s += '<p class="' + (x.ok ? 'ok' : 'no') + '">' + x.t + '</p>'; });
      s += '</div>';
    });
    if (m.pr && m.pr.length) s += '<h3>선수 평점</h3><div class="chips">' + m.pr.map(function (x, i) { return '<span class="chip ' + (x.v >= 7.5 ? 'hi' : x.v < 6 ? 'low' : '') + '">' + (i === 0 ? '⭐ ' : '') + h(x.n) + ' <b>' + x.v.toFixed(1) + '</b>' + (x.g ? ' ⚽' + (x.g > 1 ? x.g : '') : '') + '</span>'; }).join('') + '</div>';
    if (m.tired) s += '<p class="no">후반에 체력이 떨어졌습니다. 덜 지친 선수를 쓰거나 압박을 낮춰 보세요.</p>';
    if (m.grew && m.grew.length) s += '<p class="ok">성장: ' + h(m.grew.join(', ')) + ' · 능력치 +1</p>';
    (m.note || []).forEach(function (x) { s += '<p class="' + x[0] + '">' + h(x[1]) + '</p>'; });
    if (m.hurt.length) m.hurt.forEach(function (x) { s += '<p class="no">부상: ' + h(x) + ' 결장</p>'; });
    s += '</div>';
    return s + '<footer class="dock"><button class="btn" data-act="next">' + (S.end ? '최종 성적 보기' : '다음 경기') + '</button></footer>';
  }

  function vEnd() {
    var e = S.end, t = T(), s = bar(t.name, '최종 성적');
    s += '<div class="endcard"><p class="eyebrow">내가 ' + h(t.name) + ' 감독이라면</p><h2>' + h(e.title) + '</h2><p class="rec">' + e.n + '경기 ' + e.rec + (e.pts != null ? ' · 승점 ' + e.pts : '') + '</p><p class="rt">감독 평점 <b>' + e.rating.toFixed(1) + '</b></p></div>';
    var aw = '', gs = Object.keys(S.goals || {}).sort(function (a, b) { return S.goals[b] - S.goals[a]; })[0], rs = Object.keys(S.rt || {}).filter(function (id) { return S.rt[id].n >= 5; }).sort(function (a, b) { return S.rt[b].s / S.rt[b].n - S.rt[a].s / S.rt[a].n; })[0];
    if (gs && base(gs)) aw += '<p>⚽ 팀 내 득점왕 <b>' + h(P(gs).n) + '</b> ' + S.goals[gs] + '골</p>';
    if (rs && base(rs)) aw += '<p>⭐ 올해의 선수 <b>' + h(P(rs).n) + '</b> 평균 평점 ' + (S.rt[rs].s / S.rt[rs].n).toFixed(2) + '</p>';
    if (aw) s += '<div class="box"><h3>시상</h3>' + aw + '<p class="fine">구단 신뢰 ' + trust() + '</p></div>';
    if (S.mode === 'mu' && !e.sacked) s += '<button class="btn" data-act="season" style="margin:0 0 12px">다음 시즌 이어서 하기</button>';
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
    app.innerHTML = { home: vHome, pick: vPick, hub: vHub, market: vMarket, lineup: vLineup, tactics: vTactics, live: vLive, result: vResult, end: vEnd }[scr]();
    window.scrollTo(0, 0);
    if (scr === 'live') startLive();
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
    else if (a === 'go') { if (b.getAttribute('data-scr') === 'lineup' && S.scr === 'hub' && !(S.m && !S.m.done) && !(wk().train && wk().pc)) { toast(wk().train ? '기자회견 질문에 답해 주세요' : '경기 전 훈련 계획을 먼저 진행해 주세요'); return; } S.scr = b.getAttribute('data-scr'); save(); render(); }
    else if (a === 'form') { S.form = b.getAttribute('data-f'); S.pos = null; S.roles = []; fixXI(true); save(); render(); }
    else if (a === 'auto') { fixXI(true); save(); render(); }
    else if (a === 'slot') { closeSheet(); app.insertAdjacentHTML('beforeend', sheet(+b.getAttribute('data-i'))); }
    else if (a === 'role') { i = +b.getAttribute('data-i'); S.roles[i] = b.getAttribute('data-v'); if (S.m && !S.m.done) S.m.dirty = true; save(); closeSheet(); if (S.scr !== 'live') render(); app.insertAdjacentHTML('beforeend', sheet(i)); }
    else if (a === 'subopen') { app.insertAdjacentHTML('beforeend', subSheet()); }
    else if (a === 'subin') { i = +b.getAttribute('data-i'); S.m.off.push(S.xi[i]); S.xi[i] = id; S.m.subs++; S.m.dirty = true; save(); closeSheet(); render(); }
    else if (a === 'pause') { S.m.pause = true; save(); panel(); }
    else if (a === 'spd') { S.spd = +b.getAttribute('data-v'); save(); [].forEach.call(b.parentNode.children, function (c) { c.classList.toggle('on', c === b); }); if (PT) PT.speed(S.spd); if (timer) { clearInterval(timer); timer = setInterval(tick, fast() ? 4 : Math.round(380 / S.spd)); } }
    else if (a === 'resume2') resume();
    else if (a === 'close') { closeSheet(); }
    else if (a === 'put') { i = +b.getAttribute('data-i'); var j = S.xi.indexOf(id); if (j >= 0) S.xi[j] = S.xi[i]; S.xi[i] = id; save(); render(); }
    else if (a === 'tac') { S.tac[b.getAttribute('data-k')] = b.getAttribute('data-v'); if (S.m && !S.m.done) S.m.dirty = true; save(); var y2 = window.scrollY; render(); window.scrollTo(0, y2); }
    else if (a === 'tab') { S.tab = b.getAttribute('data-t'); if (!(S.m && !S.m.done)) wk().tabs[S.tab] = 1; save(); var y3 = window.scrollY; render(); window.scrollTo(0, y3); }
    else if (a === 'preset') { var pz = MG.PRESETS[+b.getAttribute('data-i')][1]; for (var kk in pz) S.tac[kk] = pz[kk]; if (S.m && !S.m.done) S.m.dirty = true; save(); var y4 = window.scrollY; render(); window.scrollTo(0, y4); }
    else if (a === 'kick') { if (tabsLeft()) { toast('공격 · 수비 · 전환 · 세트피스 탭을 모두 눌러 확인해 주세요'); return; } kick(); }
    else if (a === 'cap') { capNext(); var y10 = window.scrollY; render(); window.scrollTo(0, y10); }
    else if (a === 'deal') { dealAnswer(b.getAttribute('data-v')); render(); }
    else if (a === 'youth') { youthAnswer(b.getAttribute('data-v')); render(); }
    else if (a === 'season') nextSeason();
    else if (a === 'press') { if (!wk().pc) pressAnswer(b.getAttribute('data-v')); var y7 = window.scrollY; render(); window.scrollTo(0, y7); }
    else if (a === 'shout') shout(b.getAttribute('data-v'));
    else if (a === 'scout') { var w9 = wk(); if (!w9.sc) w9.sc = {}; if (scLeft() > 0) { w9.sc[b.getAttribute('data-v')] = 1; save(); var y8 = window.scrollY; render(); window.scrollTo(0, y8); } }
    else if (a === 'chat') { chat(b.getAttribute('data-id'), b.getAttribute('data-v')); render(); }
    else if (a === 'talk') { if (!S.m.talk) talk(b.getAttribute('data-v')); panel(); }
    else if (a === 'mood') { S.m.mood = b.getAttribute('data-v'); S.m.dirty = true; save(); panel(); }
    else if (a === 'next') { S.scr = S.end ? 'end' : 'hub'; S.m = null; save(); render(); }
    else if (a === 'share') share();
    else if (a === 'plan') { if (!wk().train) { plan4()[+b.getAttribute('data-d')] = b.getAttribute('data-v'); save(); var y5 = window.scrollY; render(); window.scrollTo(0, y5); } }
    else if (a === 'trainrun') { if (wk().train) return; if (plan4().some(function (x) { return !x; })) { toast('나흘 훈련을 모두 정해 주세요'); return; } runTraining(); save(); var y6 = window.scrollY; render(); window.scrollTo(0, y6); }
    else if (a === 'mtab') { S.mtab = b.getAttribute('data-t'); render(); }
    else if (a === 'target') app.insertAdjacentHTML('beforeend', targetSheet(+b.getAttribute('data-i')));
    else if (a === 'sellask') app.insertAdjacentHTML('beforeend', sellSheet(id));
    else if (a === 'more') { S.mu.cash -= 10; var k2 = mkt(); k2.t = MK.scout(squad(), T().opps.map(function (o) { return o.n; }), rng, ++S.seq, b.getAttribute('data-r'), T().pool, seen()).concat(k2.t); save(); render(); toast('스카우트가 후보 셋을 더 찾아왔습니다'); }
    else if (a === 'bid') {
      var t2 = mkt().t[+b.getAttribute('data-i')], off = +b.getAttribute('data-v'), msg;
      if (off > S.mu.cash) return;
      if (!MK.bid(t2.ask, off, rng)) { t2.st = 'no'; msg = '제안이 거절됐습니다. ' + t2.p.n + ' 협상은 끝났습니다.'; }
      else if (t2.p.o >= 85 && rng() < .2) { t2.st = 'ref'; msg = '선수가 이적을 원하지 않습니다 · ' + t2.p.n; }
      else { t2.st = 'in'; S.mu.cash -= off; S.extra.push(t2.p); S.squad.push(t2.p.id); S.st[t2.p.id] = 100; if (t2.p.inj > S.mu.rd) { S.out[t2.p.id] = t2.p.inj - S.mu.rd; S.why[t2.p.id] = t2.p.iw; } msg = t2.p.n + ' 영입 · ' + MK.money(off) + ' · 실제 능력 ' + t2.p.o; }
      save(); closeSheet(); render(); toast(msg);
    }
    else if (a === 'sell') {
      var sp = P(id), pay = mkt().offers[id]; S.squad.splice(S.squad.indexOf(id), 1); S.mu.cash += pay; delete mkt().offers[id];
      fixXI(false); save(); closeSheet(); render(); toast(sp.n + ' 판매 · ' + MK.money(pay));
    }
  });
  /* 선발 화면: 선수를 끌어 자리를 옮긴다. 다른 선수 위에 놓으면 둘이 바뀐다. 골키퍼 자리는 그대로 */
  var dg = null, dgAt = 0;
  app.addEventListener('pointerdown', function (e) {
    if (!S || S.scr !== 'lineup' || !e.target.closest) return;
    var b = e.target.closest('.pitch .pl[data-act="slot"]'); if (!b) return;
    dg = { b: b, i: +b.getAttribute('data-i'), x: e.clientX, y: e.clientY, on: false, id: e.pointerId };
  });
  app.addEventListener('pointermove', function (e) {
    if (!dg || e.pointerId !== dg.id) return;
    if (!dg.on) { if (Math.abs(e.clientX - dg.x) + Math.abs(e.clientY - dg.y) < 10) return; dg.on = true; dg.b.classList.add('drag'); try { dg.b.setPointerCapture(dg.id); } catch (er) { dg.cap = 0; } }
    var r = dg.b.parentNode.getBoundingClientRect(), gk = dg.i === 0;
    dg.px = Math.max(7, Math.min(93, (e.clientX - r.left) / r.width * 100)); dg.py = gk ? 91 : Math.max(7, Math.min(83, (e.clientY - r.top) / r.height * 100));
    dg.b.style.left = dg.px + '%'; dg.b.style.top = dg.py + '%'; e.preventDefault();
  });
  function drop(e) {
    if (!dg || e.pointerId !== dg.id) return; var d = dg; dg = null; if (!d.on) return;
    dgAt = Date.now();
    var slots = MG.FORMS[F()].map(function (x) { return x.slice(); }), hit = -1, best = 9, t;
    slots.forEach(function (sl, j) { if (j === d.i) return; var q = Math.hypot(sl[1] - d.px, (sl[2] - d.py) * 1.2); if (q < best) { best = q; hit = j; } });
    if (e.type === 'pointercancel' || d.px == null) { render(); return; }
    if (hit >= 0) { t = S.xi[hit]; S.xi[hit] = S.xi[d.i]; S.xi[d.i] = t; }
    else if (d.i > 0) { var role = roleAt(d.px, d.py); if (role !== slots[d.i][0]) S.roles[d.i] = null; slots[d.i] = [role, Math.round(d.px), Math.round(d.py)]; S.pos = slots; }
    save(); render();
  }
  app.addEventListener('pointerup', drop); app.addEventListener('pointercancel', drop);
  app.addEventListener('click', function (e) { if (Date.now() - dgAt < 120) { e.stopPropagation(); e.preventDefault(); } }, true);
  app.addEventListener('toggle', function (e) { if (S && e.target.classList && e.target.classList.contains('scout')) S.scoutOpen = e.target.open; }, true);
  app.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.getAttribute && e.target.getAttribute('role') === 'button' && e.target.closest('svg')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); } });
  function closeSheet() { var q = app.querySelectorAll('.shade,.sheet'); for (var i = 0; i < q.length; i++) q[i].remove(); }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSheet(); });

  window.__mg = { state: function () { return S; } };
  render();
})();
