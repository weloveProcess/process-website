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
  /* ── 세부 능력치 ── 포지션 틀(TPL) + 선수마다의 작은 차이 + data.js 의 x(손으로 준 차이) */
  var ATTR = [['spd', '속도'], ['sho', '슛'], ['pas', '패스'], ['def', '수비'], ['sta', '체력'], ['air', '공중']];
  var TPL = {
    GK: { spd: -25, sho: -40, pas: -12, def: 0, sta: -10, air: -2 }, CB: { spd: -6, sho: -25, pas: -8, def: 5, sta: 0, air: 5 },
    FB: { spd: 4, sho: -15, pas: -2, def: 1, sta: 4, air: -6 }, DM: { spd: -4, sho: -10, pas: 2, def: 4, sta: 3, air: 1 },
    CM: { spd: -2, sho: -4, pas: 4, def: -3, sta: 3, air: -4 }, AM: { spd: 0, sho: 2, pas: 5, def: -18, sta: -2, air: -8 },
    W: { spd: 6, sho: 1, pas: 0, def: -20, sta: 0, air: -10 }, ST: { spd: 2, sho: 5, pas: -6, def: -25, sta: -2, air: 3 }
  };
  /* 역할마다 보는 능력치와 비중(합 1) */
  var RW = {
    'GK:std': { def: .6, air: .2, pas: .2 }, 'GK:sweep': { def: .5, pas: .3, spd: .1, air: .1 },
    'CB:std': { def: .45, air: .25, spd: .15, pas: .15 }, 'CB:ball': { def: .4, pas: .3, air: .15, spd: .15 },
    'FB:def': { def: .35, spd: .25, sta: .2, pas: .2 }, 'FB:over': { spd: .3, sta: .3, pas: .25, def: .15 }, 'FB:inv': { pas: .4, def: .25, sta: .2, spd: .15 },
    'DM:anchor': { def: .45, sta: .2, pas: .2, air: .15 }, 'DM:reg': { pas: .45, def: .3, sta: .15, spd: .1 },
    'CM:b2b': { sta: .35, pas: .25, def: .2, sho: .2 }, 'CM:play': { pas: .5, spd: .2, sta: .15, sho: .15 }, 'CM:hold': { def: .4, pas: .3, sta: .3 },
    'AM:play': { pas: .5, spd: .3, sho: .2 }, 'AM:shadow': { sho: .4, spd: .3, pas: .3 },
    'W:wide': { spd: .45, pas: .3, sho: .25 }, 'W:in': { sho: .4, spd: .35, pas: .25 },
    'ST:run': { spd: .4, sho: .5, pas: .1 }, 'ST:target': { air: .4, sho: .45, sta: .15 }, 'ST:drop': { pas: .4, sho: .4, spd: .2 }
  };
  function stats(p) {
    if (p.s) return p.s;
    var t = TPL[p.p], s = {}, h = 7, i;
    for (i = 0; i < p.id.length; i++) h = (h * 31 + p.id.charCodeAt(i)) % 100003;
    ATTR.forEach(function (a, j) {
      var r = ((h * (j + 3) * 9301 + 49297) % 233280) / 233280;
      s[a[0]] = Math.max(20, Math.min(99, Math.round(p.o + t[a[0]] + r * 6 - 3 + ((p.x && p.x[a[0]]) || 0))));
    });
    p.s = s; return s;
  }
  /* 그 자리 · 그 역할에서의 점수 — 포지션 틀 그대로인 선수는 제 능력치(o)와 같다 */
  function slotVal(p, role, k) {
    var w = RW[role + ':' + roleOk(role, k)], s = stats(p), t = TPL[role], v = 0, key;
    for (key in w) v += w[key] * (s[key] - t[key]);
    return v;
  }
  function eff(p, role, st, k) { return slotVal(p, role, k) * fit(p, role) * (.8 + .2 * (st == null ? 100 : st) / 100); }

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
    var g = { GK: [], DF: [], MF: [], FW: [] }, wide = [], air = [], all = [], stam = [], taker = 0, cbSpd = [], pace = [];
    xi.forEach(function (x) {
      var e = eff(x.p, x.role, x.st, x.k), a = stats(x.p);
      g[LINE[x.role]].push(e); all.push(e); stam.push(x.st == null ? 100 : x.st);
      if (x.role === 'W' || x.role === 'FB') wide.push(e);
      if (x.role === 'ST' || x.role === 'CB') air.push(a.air - 4);
      if (x.role === 'CB') cbSpd.push(a.spd);
      if (LINE[x.role] === 'FW') pace.push(a.spd);
      if (LINE[x.role] === 'MF' || x.role === 'W') taker = Math.max(taker, (a.sho + a.pas) / 2);
    });
    var gk = avg(g.GK), df = avg(g.DF), mf = avg(g.MF), fw = avg(g.FW);
    return {
      att: .5 * fw + .35 * mf + .15 * df,
      def: .28 * gk + .42 * df + .22 * mf + .08 * fw,
      mid: mf, fw: fw, wide: avg(wide) || mf, air: avg(air) || fw, avg: avg(all), stam: avg(stam), gk: gk, taker: taker || 75, cbSpd: avg(cbSpd) || 70, pace: avg(pace) || 75
    };
  }

  var WEAK = {
    slowBack: '수비 뒤 공간이 느립니다', weakWide: '측면 수비가 약합니다', weakPressure: '압박을 받으면 실수가 잦습니다',
    weakAir: '공중볼에 약합니다', narrow: '가운데로 몰려 측면이 빕니다'
  };
  var STRONG = {
    pressResist: '압박을 잘 벗겨 냅니다', fastCounter: '역습이 빠릅니다', aerial: '세트피스와 공중볼이 강합니다', possession: '공을 오래 지킵니다'
  };
  /* 상대 분석 한 줄씩: b 수비 블록 · pr 압박 · at 공격 방향 · sp 코너킥 수비의 약한 곳 */
  var SCOUT = {
    b: { H: '수비 라인을 높게 올립니다', M: '중간 높이에서 블록을 섭니다', L: '깊게 내려앉습니다' },
    pr: { H: '앞에서 강하게 압박합니다', M: '중간에서 기다립니다', L: '거의 압박하지 않습니다' },
    at: { W: '측면으로 공격합니다', C: '중앙으로 공격합니다' },
    sp: { near: '가까운 포스트가 약합니다', far: '먼 포스트가 약합니다', short: '짧은 코너킥에 잘 속습니다' }
  };
  var TABS = [['att', '공격'], ['def', '수비'], ['tr', '전환'], ['sp', '세트피스']];
  var TAC = {
    att: [
      { k: 'build', q: '빌드업', o: [['short', '짧게 풀기'], ['mixed', '섞어서'], ['long', '길게']] },
      { k: 'lane', q: '공격 방향', o: [['wide', '측면'], ['half', '하프스페이스'], ['center', '중앙']] },
      { k: 'fin', q: '마무리', o: [['cross', '크로스'], ['through', '침투 패스'], ['shot', '중거리 슛']] }
    ],
    def: [
      { k: 'press', q: '압박 높이', o: [['high', '앞에서'], ['mid', '중간에서'], ['low', '내려서']] },
      { k: 'line', q: '수비 라인', o: [['high', '높게'], ['mid', '중간'], ['deep', '낮게']] },
      { k: 'force', q: '몰아가는 방향', o: [['in', '안으로'], ['out', '바깥으로']] }
    ],
    tr: [
      { k: 'lose', q: '공을 잃은 순간', o: [['cp', '즉시 압박'], ['drop', '내려서 자리'], ['foul', '파울로 끊기']] },
      { k: 'win', q: '공을 되찾은 순간', o: [['counter', '바로 역습'], ['mixed', '상황 따라'], ['keep', '공 지키기']] },
      { k: 'rest', q: '공격할 때 뒤에 남길 인원', o: [['2', '2명'], ['3', '3명'], ['4', '4명']] }
    ],
    sp: [
      { k: 'ck', q: '공격 코너킥', o: [['near', '가까운 포스트'], ['far', '먼 포스트'], ['short', '짧게']] },
      { k: 'dck', q: '수비 코너킥', o: [['zone', '지역 수비'], ['mix', '섞어서'], ['man', '대인 수비']] },
      { k: 'fk', q: '프리킥', o: [['direct', '직접 슛'], ['cross', '올리기'], ['routine', '약속 플레이']] }
    ]
  };
  var DEFAULT = { build: 'mixed', lane: 'wide', fin: 'cross', press: 'mid', line: 'mid', force: 'out', lose: 'drop', win: 'mixed', rest: '3', ck: 'far', dck: 'mix', fk: 'cross' };
  /* 한 번에 바꾸는 묶음 — 세트피스는 건드리지 않는다 */
  var PRESETS = [
    ['점유', { build: 'short', lane: 'half', fin: 'through', press: 'high', line: 'high', force: 'in', lose: 'cp', win: 'keep', rest: '3' }],
    ['압박', { build: 'mixed', lane: 'center', fin: 'shot', press: 'high', line: 'high', force: 'out', lose: 'cp', win: 'counter', rest: '2' }],
    ['역습', { build: 'mixed', lane: 'wide', fin: 'through', press: 'low', line: 'deep', force: 'in', lose: 'drop', win: 'counter', rest: '3' }],
    ['선수비', { build: 'long', lane: 'wide', fin: 'cross', press: 'low', line: 'deep', force: 'out', lose: 'drop', win: 'keep', rest: '4' }]
  ];
  function fill(t) { var o = {}, k; for (k in DEFAULT) o[k] = t && t[k] != null && valid(k, t[k]) ? t[k] : DEFAULT[k]; return o; }
  function valid(k, v) { var ok = false; TABS.forEach(function (tb) { TAC[tb[0]].forEach(function (q) { if (q.k === k) q.o.forEach(function (o) { if (o[0] === v) ok = true; }); }); }); return ok; }
  /* 자리마다 고르는 역할 — 첫째가 기본 */
  var ROLES = {
    GK: [['std', '기본'], ['sweep', '스위퍼 키퍼']],
    CB: [['std', '기본'], ['ball', '빌드업형']],
    FB: [['def', '수비형'], ['over', '오버래핑'], ['inv', '인버티드']],
    DM: [['anchor', '앵커'], ['reg', '딥 플레이메이커']],
    CM: [['b2b', '박스 투 박스'], ['play', '플레이메이커'], ['hold', '수비 가담']],
    AM: [['play', '플레이메이커'], ['shadow', '섀도 스트라이커']],
    W: [['wide', '측면 돌파'], ['in', '안으로 파고들기']],
    ST: [['run', '침투'], ['target', '타깃'], ['drop', '내려오는']]
  };
  function roleName(role, k) { var n = ''; ROLES[role].forEach(function (o) { if (o[0] === k) n = o[1]; }); return n || ROLES[role][0][1]; }
  function roleOk(role, k) { return ROLES[role].some(function (o) { return o[0] === k; }) ? k : ROLES[role][0][0]; }
  var BASE = .98, BASE_S = .27, DIV = 15;
  function cost(t) { return 20 + (t.press === 'high' ? 8 : t.press === 'mid' ? 4 : 0) + (t.lose === 'cp' ? 3 : 0); }

  /* 기대 득점 · 실점(열린 플레이 lf · la, 세트피스 sf · sa)과 국면마다의 «왜».
     home: true 홈 · false 원정 · null 중립 */
  var TAC_F = .83, TAC_A = 1.17, TAC_UP = 1.25, TAC_DN = 1.7;
  function plan(r, opp, tac, home, roles) {
    var t = fill(tac);
    var lf = BASE * .87 * Math.exp((r.att - opp.def) / DIV), la = BASE * 1.16 * Math.exp((opp.att - r.def) / DIV);
    var sf = BASE_S * (1 + (r.air - 76) / 70), sa = BASE_S * (1 + (opp.att - 76) / 70);
    var ph = { att: { v: 0, say: [] }, def: { v: 0, say: [] }, tr: { v: 0, say: [] }, sp: { v: 0, say: [] } };
    var goalO = [], concO = [], goalS = [], concS = [];
    function mark(p, e, say) { ph[p].v += Math.log(e); if (say) ph[p].say.push({ ok: e >= 1, t: say }); }
    function F(p, m, say, goal) { lf *= m; mark(p, m, say); if (goal && m > 1) goalO.push(goal); }      /* 우리 득점 쪽 */
    function A(p, m, say, goal) { la *= m; mark(p, 1 / m, say); if (goal && m > 1) concO.push(goal); }   /* 실점 쪽 — 1 보다 작으면 좋다 */
    function SF(m, say, goal) { sf *= m; mark('sp', m, say); if (goal && m > 1) goalS.push(goal); }
    function SA(p, m, say, goal) { sa *= m; mark(p, 1 / m, say); if (goal && m > 1) concS.push(goal); }
    if (home === true) { lf *= 1.08; la *= .93; } else if (home === false) { lf *= .95; la *= 1.06; }
    var w = opp.weak, s = opp.strong, b = opp.b || 'M', pr = opp.pr || 'M', at = opp.at || 'W', spw = opp.sp || 'far';
    var lf0 = lf, la0 = la;

    /* ── 공격 ── */
    if (t.build === 'short') {
      if (pr === 'H') {
        if (r.mid - r.avg >= 1) F('att', 1.06, '미드필더들이 상대 압박을 풀어냈습니다', '압박을 벗겨 낸 뒤 {s} 득점');
        else { F('att', .9, '상대의 높은 압박에 짧은 빌드업이 끊겼습니다'); A('att', 1.1, null, '빌드업 실수로 실점'); }
      } else if (pr === 'L') F('att', 1.05, '압박이 없어 편하게 풀어 나갔습니다');
    } else if (t.build === 'long') {
      F('att', 1 + (r.air - r.avg) / 110);
      if (pr === 'H') F('att', 1.1, '긴 공으로 상대 압박을 넘겼습니다', '긴 패스 한 번에 압박을 넘겨 {s} 득점');
      else if (pr === 'L') F('att', .92, '기다리는 상대에게 긴 공은 통하지 않았습니다');
    }
    if (t.lane === 'wide') {
      F('att', 1 + (r.wide - r.avg) / 110);
      if (w === 'weakWide') F('att', 1.18, '측면 공격이 약한 풀백을 흔들었습니다', '측면을 허물고 {s} 득점');
      if (w === 'narrow') F('att', 1.14, '가운데로 몰린 상대의 측면이 비었습니다', '빈 측면에서 올린 공을 {s} 마무리');
    } else {
      F('att', 1 + ((t.lane === 'half' ? r.mid : r.fw) - r.avg) / 110);
      if (w === 'narrow') F('att', t.lane === 'half' ? .93 : .88, '가운데가 막혀 안쪽 공격이 끊겼습니다');
      else if (t.lane === 'half' && b === 'M') F('att', 1.06, '하프스페이스에서 블록 사이를 찾았습니다', '하프스페이스로 파고든 {s} 득점');
      else if (t.lane === 'center' && b === 'H') F('att', 1.06, '올라온 수비 사이로 중앙이 열렸습니다', '중앙 돌파, {s} 득점');
    }
    if (t.fin === 'cross') {
      F('att', 1 + (r.air - r.avg) / 110);
      if (t.lane === 'center') F('att', .92, '측면을 쓰지 않아 크로스 질이 떨어졌습니다'); else if (t.lane === 'wide') F('att', 1.04);
      if (w === 'weakAir') F('att', 1.18, '크로스가 공중볼에 약한 수비를 이겼습니다', '크로스를 {s} 머리로');
      if (s === 'aerial') F('att', .9, '공중볼이 강한 수비에 크로스가 막혔습니다');
    } else if (t.fin === 'through') {
      if (t.lane !== 'wide') F('att', 1.04);
      if (w === 'slowBack') F('att', 1.18, '침투 패스가 느린 뒤 공간을 찔렀습니다', '뒤 공간 침투, {s} 마무리');
      if (b === 'H') F('att', 1.1, '올라온 라인 뒤가 열렸습니다', '라인을 깨고 {s} 득점');
      else if (b === 'L') F('att', .9, '내려앉은 수비 뒤에는 공간이 없었습니다');
    } else {
      if (b === 'L') F('att', 1.1, '내려앉은 수비 앞에서 중거리 슛이 통했습니다', '{s}의 중거리 슛이 꽂힙니다'); else F('att', .96);
    }

    /* ── 선수 역할 ── roles = [{role, k}] */
    var n = {}; (roles || []).forEach(function (x) { var key = x.role + ':' + roleOk(x.role, x.k); n[key] = (n[key] || 0) + 1; });
    function N(k) { return n[k] || 0; }
    var inside = t.lane !== 'wide', i;
    for (i = 0; i < N('FB:over'); i++) { F('att', t.lane === 'wide' ? 1.05 : 1.02, i ? null : (t.lane === 'wide' ? '오버래핑 풀백이 측면 숫자를 늘렸습니다' : null)); A('tr', 1.04); }
    if (N('FB:over') >= 2 && t.rest === '2') A('tr', 1.1, '양쪽 풀백이 모두 올라가 뒤가 비었습니다', '풀백 뒤 공간으로 실점');
    for (i = 0; i < N('FB:inv'); i++) { if (inside) F('att', 1.04, i ? null : '인버티드 풀백이 가운데 숫자를 늘렸습니다'); A('tr', .97); }
    for (i = 0; i < N('FB:def'); i++) { F('att', .985); A('def', .97); }
    if (N('W:in')) {
      if (inside) F('att', 1 + .04 * N('W:in'), '윙어가 안으로 들어와 슛 기회를 만들었습니다', '안으로 파고든 {s} 득점');
      else if (N('FB:over')) F('att', 1.05, '윙어가 비운 측면을 풀백이 채웠습니다');
      else F('att', .95, '윙어가 안으로 들어가 측면에 사람이 없었습니다');
    }
    if (N('W:wide') && t.lane === 'wide' && t.fin === 'cross') F('att', 1 + .03 * N('W:wide'));
    if (N('ST:target')) F('att', t.fin === 'cross' || t.build === 'long' ? 1.07 : .97, t.fin === 'cross' || t.build === 'long' ? '타깃 스트라이커가 공중볼을 따냈습니다' : '타깃 스트라이커에게 갈 공이 없었습니다', '타깃 {s}, 머리로 득점');
    if (N('ST:run')) { if (t.fin === 'through' || t.win === 'counter') F('att', b === 'L' ? 1.0 : 1.07, b === 'L' ? null : '침투하는 스트라이커가 뒤 공간을 노렸습니다', '{s}, 뒤로 빠져 들어가 득점'); }
    if (N('ST:drop')) { var link = N('W:in') || N('AM:shadow'); F('att', link && inside ? 1.08 : .97, link && inside ? '내려온 스트라이커가 만든 공간으로 동료가 들어갔습니다' : '스트라이커가 내려와 골문 앞에 사람이 없었습니다', '빈 공간으로 뛰어든 {s} 득점'); }
    if (N('AM:shadow') && t.fin === 'through') F('att', 1.03);
    var makers = N('CM:play') + N('DM:reg') + N('AM:play') + N('CB:ball');
    if (makers && t.build === 'short') F('att', 1 + Math.min(makers, 3) * .025, makers >= 2 ? '플레이메이커들이 빌드업을 이끌었습니다' : null);
    if (N('CB:ball') && pr === 'H' && t.build === 'short') A('att', 1 + .04 * N('CB:ball'), '빌드업형 센터백이 압박에 걸렸습니다', '센터백의 패스가 끊겨 실점');
    for (i = 0; i < N('CM:hold') + N('DM:anchor'); i++) { F('att', .985); A('def', .97); }
    if (N('DM:anchor') && s === 'fastCounter') A('tr', .95, '앵커가 역습 길목을 지켰습니다');
    if (N('GK:sweep')) A('def', t.line === 'high' ? .95 : 1.02, t.line === 'high' ? '스위퍼 키퍼가 라인 뒤를 지웠습니다' : null);

    /* ── 능력치가 가르는 것 ── */
    if (t.line === 'high') { if (r.cbSpd < 70) A('def', 1.09, '느린 센터백이 높은 라인 뒤를 지키지 못했습니다', '센터백이 따라가지 못해 실점'); else if (r.cbSpd >= 78) A('def', .95, '빠른 센터백이 높은 라인을 받쳤습니다'); }
    if (t.win === 'counter') { if (r.pace >= 84) F('tr', 1.07, '빠른 공격수들이 역습을 살렸습니다', '빠른 발로 치고 나간 {s} 득점'); else if (r.pace < 76) F('tr', .95, '역습을 이끌 빠른 선수가 없었습니다'); }

    /* ── 수비 ── */
    if (t.press === 'high') {
      F('def', 1.06); A('def', .96);
      if (w === 'weakPressure') F('def', 1.18, '앞선 압박이 상대 실수를 끌어냈습니다', '앞선 압박으로 공을 뺏어 {s} 득점');
      if (s === 'pressResist') A('def', 1.28, '상대가 압박을 벗겨 내 뒤가 열렸습니다', '압박이 벗겨지며 실점');
      if (s === 'fastCounter') A('def', 1.12, '올라선 수비 뒤로 역습을 맞았습니다', '역습 한 번에 실점');
      if (s === 'possession') F('def', 1.06, '점유하려는 상대를 앞에서 끊었습니다', '높은 위치에서 끊어 {s} 득점');
    } else if (t.press === 'low') {
      F('def', .9); A('def', .88);
      if (s === 'aerial') SA('def', 1.25, '내려서다 세트피스를 많이 내줬습니다', '세트피스에서 헤더 실점');
      if (s === 'fastCounter') A('def', .9, '내려선 수비가 역습 길을 막았습니다');
      if (s === 'possession') F('def', .9, '공을 오래 내줘 공격 기회가 적었습니다');
    } else if (s === 'possession') F('def', .95, '공을 오래 내줘 공격 기회가 적었습니다');
    if (t.press === 'high' && t.line === 'deep') A('def', 1.14, '압박과 수비 라인 사이가 벌어졌습니다', '벌어진 간격으로 실점');
    else if (t.press === 'low' && t.line === 'high') A('def', 1.1, '압박 없이 라인만 높아 뒤를 내줬습니다', '라인 뒤 공간으로 실점');
    else if (t.press === 'high' && t.line === 'high') A('def', .95, '앞뒤 간격이 촘촘했습니다');
    else if (t.press === 'low' && t.line === 'deep') A('def', .96, '낮은 블록이 단단했습니다');
    if (t.line === 'high' && s === 'fastCounter') A('def', 1.14, '높은 라인 뒤로 역습을 맞았습니다', '라인 뒤로 뛰는 역습에 실점');
    if (t.line === 'deep' && s === 'fastCounter') A('def', .93);
    if (t.line === 'deep' && s === 'aerial') SA('def', 1.12, '낮은 라인이 골문 앞 공중볼을 불렀습니다');
    if ((at === 'W') === (t.force === 'in')) A('def', .92, at === 'W' ? '측면 공격을 안으로 몰아 막았습니다' : '중앙 공격을 바깥으로 밀어냈습니다');
    else A('def', 1.1, at === 'W' ? '상대가 좋아하는 측면을 열어 줬습니다' : '상대가 강한 중앙으로 몰아 줬습니다', at === 'W' ? '측면 돌파에 실점' : '중앙이 뚫리며 실점');
    if (t.force === 'out' && s === 'aerial') A('def', 1.05, '바깥으로 몰았지만 크로스를 내줬습니다', '크로스에 헤더 실점');

    /* ── 전환 ── */
    if (t.lose === 'cp') {
      F('tr', 1.04); A('tr', .94);
      if (s === 'pressResist') A('tr', 1.1, '재압박이 벗겨져 넓은 공간을 내줬습니다', '재압박이 풀리며 실점');
      if (s === 'fastCounter') A('tr', .88, '즉시 압박으로 역습의 싹을 잘랐습니다');
    } else if (t.lose === 'drop') {
      if (s === 'fastCounter') A('tr', .94, '빨리 내려서 역습을 늦췄습니다');
      if (s === 'possession') A('tr', 1.05, '물러나는 사이 상대가 편하게 공을 돌렸습니다');
    } else { A('tr', .93, '끊어야 할 때 끊었습니다'); SA('tr', 1.2, '파울로 프리킥을 많이 내줬습니다', '프리킥에서 실점'); }
    if (t.win === 'counter') {
      A('tr', 1.03);
      if (w === 'slowBack') F('tr', 1.18, '빠른 역습이 느린 뒤 공간을 찔렀습니다', '되찾자마자 뒤 공간으로, {s} 마무리');
      if (b === 'H') F('tr', 1.1, '올라온 상대 뒤로 역습이 통했습니다', '역습, {s} 득점');
      else if (b === 'L') F('tr', .94, '내려앉은 상대에게 역습 공간이 없었습니다');
    } else if (t.win === 'keep') {
      F('tr', .96); A('tr', .92);
      if (s === 'possession') A('tr', .95, '공을 지켜 상대의 점유를 끊었습니다');
      if (s === 'fastCounter') A('tr', .94, '공을 지켜 역습 기회를 주지 않았습니다');
    }
    if (t.rest === '2') {
      F('tr', 1.08);
      if (s === 'fastCounter') A('tr', 1.25, '뒤에 둘만 남겨 역습에 당했습니다', '수가 모자란 역습 수비, 실점'); else A('tr', 1.08);
    } else if (t.rest === '4') {
      A('tr', .9);
      if (b === 'L') F('tr', .88, '뒤에 넷을 남겨 공격 숫자가 모자랐습니다'); else F('tr', .93);
    } else if (s === 'fastCounter') A('tr', .97);

    /* ── 세트피스 ── */
    if (t.ck === spw) SF(1.7, '코너킥이 상대의 약한 곳을 노렸습니다', t.ck === 'short' ? '짧은 코너킥에서 {s} 득점' : '코너킥, {s} 헤더 득점');
    else if (t.ck === 'short') SF(.9);
    else if (s === 'aerial') SF(.88, '공중볼이 강한 수비에 코너킥이 걸렸습니다');
    if (s === 'aerial') {
      if (t.dck === 'man') SA('sp', .8, '대인 수비로 강한 헤더를 묶었습니다');
      else if (t.dck === 'zone') SA('sp', 1.18, '지역 수비가 강한 헤더를 놓쳤습니다', '코너킥에서 헤더 실점');
      else SA('sp', .95);
    } else if (t.dck === 'zone') SA('sp', .9, '지역 수비가 코너킥을 잘 걷어 냈습니다');
    else if (t.dck === 'mix') SA('sp', .95);
    if (t.fk === 'direct') { var k = 1 + (r.taker - 80) / 45; SF(k, k >= 1.08 ? '프리킥 키커가 위협적이었습니다' : k <= .95 ? '직접 찰 키커가 마땅치 않았습니다' : null, '프리킥 직접 슛, {s} 득점'); }
    else if (t.fk === 'cross') { SF(1 + (r.air - 76) / 90); if (w === 'weakAir') SF(1.15, '프리킥 크로스가 공중볼 약점을 찔렀습니다', '프리킥을 {s} 머리로'); }
    else if (spw === 'short') SF(1.3, '약속된 세트피스에 상대가 속았습니다', '약속 플레이, {s} 마무리'); else SF(1.03);

    var poss = 50 + (r.mid - (opp.att + opp.def) / 2) * .8 + (t.build === 'short' ? 4 : t.build === 'long' ? -4 : 0) + (t.press === 'high' ? 3 : t.press === 'low' ? -5 : 0) + (t.win === 'keep' ? 3 : 0) + (s === 'possession' ? -5 : 0);
    poss = Math.round(Math.max(30, Math.min(70, poss)));
    /* 전술이 승부를 가른다: 아무 생각 없는 전술은 밑지고, 상대에 맞춘 전술은 크게 번다 */
    var kf = lf / lf0, ka = la / la0;
    lf = lf0 * TAC_F * Math.pow(kf, kf >= 1 ? TAC_UP : TAC_DN); la = la0 * TAC_A * Math.pow(ka, ka <= 1 ? TAC_UP : TAC_DN);
    var score = ph.att.v + ph.def.v + ph.tr.v + ph.sp.v;
    return { t: t, at: at, poss: poss, lf: lf, la: la, sf: sf, sa: sa, ph: ph, score: score, goalO: goalO, concO: concO, goalS: goalS, concS: concS };
  }

  function poisson(l, rng) { var L = Math.exp(-l), k = 0, p = 1; do { k++; p *= rng(); } while (p > L); return k - 1; }
  function pick(a, rng) { return a[Math.floor(rng() * a.length)]; }

  var GOAL_ANY = ['짧은 패스 끝에 {s} 득점', '{s}의 중거리 슛이 꽂힙니다', '{s}, 침착한 마무리', '흘러나온 공을 {s} 밀어 넣습니다'];
  var CONC_ANY = ['수비 실수로 실점', '중거리 슛 실점', '페널티킥 실점', '혼전 끝에 실점'];
  var GOAL_SP = ['코너킥에서 {s} 득점', '프리킥 상황, {s} 마무리'], CONC_SP = ['코너킥에서 실점', '프리킥에서 실점'];
  var SCORE_W = { ST: 6, W: 4.5, AM: 3, CM: 1.5, DM: .7, FB: .5, CB: .5, GK: 0 };
  var SCORE_SP = { ST: 5, CB: 5, DM: 2, CM: 1.5, AM: 1.5, W: 1.5, FB: 1, GK: 0 };

  function scorer(xi, W, rng) {
    var t = 0, i; for (i = 0; i < xi.length; i++) t += W[xi[i].role] * xi[i].p.o;
    var r = rng() * t; for (i = 0; i < xi.length; i++) { r -= W[xi[i].role] * xi[i].p.o; if (r <= 0) return xi[i].p; }
    return xi[xi.length - 1].p;
  }

  /* from 분부터 len 분 동안. mood: 'same' · 'attack' · 'hold'. tired: 체력 저하 */
  function playSeg(pl, xi, from, len, mood, tired, rng) {
    var k = len / 90, lf = pl.lf * k, la = pl.la * k, sf = pl.sf * k, sa = pl.sa * k, ev = [];
    if (mood === 'attack') { lf *= 1.28; la *= 1.22; } else if (mood === 'hold') { lf *= .72; la *= .76; }
    if (tired) la *= 1.18;
    function add(n, us, sp, own, any) {
      for (var i = 0; i < n; i++) {
        var tx = own.length && rng() < .65 ? pick(own, rng) : pick(any, rng), e = { m: from + 1 + Math.floor(rng() * len), us: us, sp: sp };
        if (!us && !sp && tired && rng() < .5) tx = '체력이 떨어진 뒤 공간을 내주며 실점';
        if (us) { var p = scorer(xi, sp ? SCORE_SP : SCORE_W, rng); e.who = p.id; tx = tx.replace('{s}', p.n); }
        /* 작전판에서 재생할 공 길 */
        if (us) e.k = sp ? (/프리킥|약속/.test(tx) ? 'fk' : 'ck:' + pl.t.ck) : /압박|끊어/.test(tx) ? 'press' : /역습|되찾|긴 패스/.test(tx) ? 'counter' : /중거리/.test(tx) ? 'shot' : pl.t.fin === 'cross' && pl.t.lane === 'center' ? 'shot' : pl.t.fin;
        else e.k = sp ? (/프리킥/.test(tx) ? 'fk' : 'ck:far') : /역습|라인 뒤|뒤 공간|간격/.test(tx) ? 'counter' : /중거리/.test(tx) ? 'shot' : pl.at === 'W' ? 'cross' : 'through';
        e.text = tx; ev.push(e);
      }
    }
    var gO = poisson(lf, rng), gS = poisson(sf, rng), cO = poisson(la, rng), cS = poisson(sa, rng);
    add(gO, true, false, pl.goalO, GOAL_ANY); add(gS, true, true, pl.goalS, GOAL_SP);
    add(cO, false, false, pl.concO, CONC_ANY); add(cS, false, true, pl.concS, CONC_SP);
    ev.sort(function (a, b) { return a.m - b.m; });
    return { gf: gO + gS, ga: cO + cS, ev: ev, sh: gO + gS + poisson((lf + sf) * 4.5, rng), shA: cO + cS + poisson((la + sa) * 4.5, rng), xg: lf + sf, xgA: la + sa };
  }
  function playHalf(pl, xi, half, mood, tired, rng) { return playSeg(pl, xi, half === 1 ? 0 : 45, 45, half === 1 ? 'same' : mood, half === 2 && tired, rng); }

  function shootout(r, opp, rng) {
    var p = .5 + (r.gk - 76) / 120 + (r.att - opp.att) / 300, us = 0, them = 0, n = 0;
    p = Math.max(.35, Math.min(.65, p));
    while (n < 5 || us === them) { if (rng() < .76 + (p - .5) / 3) us++; if (rng() < .76 - (p - .5) / 3) them++; n++; if (n > 12 && us === them) { if (rng() < p) us++; else them++; } }
    return [us, them];
  }

  /* 우리 팀이 끼지 않은 경기 */
  function simOther(a, b, home, rng) {
    var la = 1.32 * Math.exp((a.att - b.def) / DIV), lb = 1.32 * Math.exp((b.att - a.def) / DIV);
    if (home) { la *= 1.08; lb *= .93; }
    return [poisson(la, rng), poisson(lb, rng)];
  }

  function rating(gf, ga, r, opp, pl) {
    var v = 5.7 + (gf - ga) * .65 + ((opp.att + opp.def) / 2 - (r.att + r.def) / 2) / 9 + pl.score * 1.3;
    if (gf > ga) v += .5; else if (gf < ga) v -= .4;
    return Math.round(Math.max(3, Math.min(10, v)) * 10) / 10;
  }
  function grade(v) { return v > .06 ? 'ok' : v < -.06 ? 'no' : 'so'; }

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
    LINE: LINE, ROLE_KO: ROLE_KO, FORMS: FORMS, WEAK: WEAK, STRONG: STRONG, SCOUT: SCOUT, TABS: TABS, TAC: TAC, DEFAULT: DEFAULT, PRESETS: PRESETS,
    fill: fill, cost: cost, grade: grade, ATTR: ATTR, stats: stats, slotVal: slotVal, ROLES: ROLES, roleName: roleName, roleOk: roleOk, playSeg: playSeg,
    fit: fit, eff: eff, autoXI: autoXI, ratings: ratings, plan: plan, playHalf: playHalf, shootout: shootout,
    simOther: simOther, rating: rating, row: row, addResult: addResult, sorted: sorted, fixtures: fixtures, poisson: poisson
  };
});
