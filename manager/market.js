/* 내가 감독이라면 — 이적 시장(화면 없음 · 셈만).
   스카우트가 약한 포지션을 찾아 후보를 추천한다. 후보는 data.js 의 pool(다른 구단 선수)에서 고르고, 모자라면 지어낸 선수로 채운다.
   돈은 «억» 단위. 선수에 v(풋몹 이적 가치 · 억)가 있으면 그 값이 몸값이다. */
(function (root, f) { if (typeof module === 'object' && module.exports) module.exports = f(require('./engine.js')); else root.MGMarket = f(root.MG); })(this, function (MG) {
  var FIRST = ['루카', '마테오', '다니', '요나스', '페드로', '엔조', '카이', '노아', '리암', '티아고', '세쿠', '이브라', '율리안', '마르코', '안드레', '빅토르', '오스카', '레온', '주앙', '사무'];
  var LAST = ['실바', '모레노', '바르가', '한센', '코바치', '디알로', '페레이라', '뮐러', '로시', '산토스', '베르그', '나바로', '카마라', '요르겐', '두아르테', '라인', '오르테가', '음벰바', '페트로프', '클라인'];
  var WANT = { GK: 2, CB: 4, FB: 4, DM: 2, CM: 3, AM: 2, W: 4, ST: 3 };
  var KEY_ATTR = { GK: ['def', 'air'], CB: ['def', 'air', 'spd', 'pas'], FB: ['spd', 'sta', 'pas'], DM: ['def', 'pas', 'sta'], CM: ['pas', 'sta', 'sho'], AM: ['pas', 'sho', 'spd'], W: ['spd', 'sho', 'pas'], ST: ['sho', 'spd', 'air'] };
  var ATTR_KO = {}; MG.ATTR.forEach(function (a) { ATTR_KO[a[0]] = a[1]; });

  function age(p) { if (p.g) return p.g; var h = 0, i; for (i = 0; i < p.id.length; i++) h = (h * 33 + p.id.charCodeAt(i)) % 9973; return 19 + h % 15; }
  function round5(v) { return Math.max(5, Math.round(v / 5) * 5); }
  function value(p) { if (p.v) return round5(p.v * (p.o0 ? Math.exp((p.o - p.o0) / 6.2) : 1)); var a = age(p), f = a <= 22 ? 1.25 : a <= 26 ? 1.1 : a <= 29 ? 1 : a <= 31 ? .75 : .5; return round5(8 * Math.exp((p.o - 60) / 6.2) * f); }
  function money(n) { return n.toLocaleString('ko-KR') + '억'; }

  /* 포지션마다: 몇 명인가 · 주전 수준 · 보강이 얼마나 급한가 */
  function needs(players) {
    var out = [], sum = 0;
    Object.keys(WANT).forEach(function (role) {
      var a = players.filter(function (p) { return p.p === role; }).sort(function (x, y) { return y.o - x.o; });
      var st = a[WANT[role] >= 4 ? 1 : 0], lv = st ? st.o : 62;
      out.push({ role: role, n: a.length, lv: lv, score: (WANT[role] - a.length) * 4 }); sum += lv;
    });
    out.forEach(function (o) { o.score += sum / out.length - o.lv; });
    return out.sort(function (a, b) { return b.score - a.score; });
  }
  function pick(a, rng) { return a[Math.floor(rng() * a.length)]; }

  /* 후보 한 명. up 이면 주전을 밀어낼 선수, 아니면 싼 백업 */
  function target(role, lv, up, clubs, rng, id) {
    var o = Math.round(Math.max(66, Math.min(91, up ? lv + 1 + rng() * 6 : lv - 4 + rng() * 4)));
    var k = pick(KEY_ATTR[role], rng), x = {}; x[k] = 4 + Math.floor(rng() * 4);
    var p = { id: id, n: pick(FIRST, rng) + ' ' + pick(LAST, rng), p: role, o: o, g: 19 + Math.floor(rng() * 13), x: x };
    var err = 1 + Math.floor(rng() * 3), lo = o - Math.floor(rng() * (err * 2 + 1));
    return { p: p, club: pick(clubs, rng), est: [lo, lo + err * 2], ask: round5(value(p) * (1 + rng() * .35)),
      say: (up ? '주전감' : '백업') + ' · ' + ATTR_KO[k] + (x[k] >= 6 ? ' 능력이 아주 좋습니다' : ' 능력이 좋습니다') };
  }
  /* 실제 선수 목록(pool)에서 고른 후보. 능력은 추정 범위로만 보인다 */
  function real(p, lv, rng) {
    var c = {}, k0; for (k0 in p) if (k0 !== 's') c[k0] = p[k0];
    var st = MG.stats(c), keys = KEY_ATTR[p.p], best = keys[0]; keys.forEach(function (k) { if (st[k] > st[best]) best = k; });
    var err = 1 + Math.floor(rng() * 3), lo = p.o - Math.floor(rng() * (err * 2 + 1));
    return { p: p, club: p.club, est: [lo, lo + err * 2], ask: round5(value(p) * (1.05 + rng() * .35)), say: (p.o > lv ? '주전감' : '백업') + ' · ' + ATTR_KO[best] + ' 능력이 좋습니다' };
  }
  function fromPool(pool, role, lv, up, rng, skip) {
    function is(p) { return (p.p === role || (role === 'CM' && p.a === 'CM')) && !skip[p.id]; }   /* 중앙 미드필더는 둘째 포지션이 CM 인 선수도 */
    var c = pool.filter(function (p) { return is(p) && (up ? p.o > lv && p.o <= lv + 8 : p.o <= lv && p.o >= lv - 7); });
    if (!c.length) c = pool.filter(is);
    if (!c.length) return null;
    var p = pick(c, rng); skip[p.id] = 1; return real(p, lv, rng);
  }
  /* 급한 포지션 셋에 두 명씩(주전감 하나 · 백업 하나). role 을 주면 그 포지션만 셋.
     pool(실제 선수 목록)이 있으면 거기서 고르고, 모자라면 지어낸 선수로 채운다. skip = 이미 나왔거나 데려온 선수 id */
  function scout(players, clubs, rng, seq, role, pool, skip) {
    var nd = needs(players), out = [], i = 0; pool = pool || []; skip = skip || {};
    function one(r, lv, up) { out.push(fromPool(pool, r, lv, up, rng, skip) || target(r, lv, up, clubs, rng, 't' + seq + '_' + i)); i++; }
    if (role) { var lv = 70; nd.forEach(function (x) { if (x.role === role) lv = x.lv; }); one(role, lv, true); one(role, lv, true); one(role, lv, false); return out; }
    nd.slice(0, 3).forEach(function (x) { one(x.role, x.lv, true); one(x.role, x.lv, false); });
    return out;
  }
  function sellOffer(p, rng) { return round5(value(p) * (.75 + rng() * .3)); }
  /* 제시가의 85% 아래는 거절, 그 사이는 가까울수록 잘 받아 준다 */
  function bid(ask, offer, rng) { var r = offer / ask; if (r >= 1) return true; if (r < .85) return false; return rng() < (r - .85) / .15 * .8 + .1; }

  return { WANT: WANT, age: age, value: value, money: money, needs: needs, scout: scout, sellOffer: sellOffer, bid: bid };
});
