/* 내가 감독이라면 — 명단 · 상대 자료.
   시즌이 바뀌면 이 파일만 고친다. 능력치(o)와 상대 전력(att · def)은 운영자가 정한 초안이다.
   p = 주 포지션, a = 둘째 포지션. GK · CB · FB · DM · CM · AM · W · ST
   상대의 weak · strong 은 engine.js 의 전술 상성 열쇠다.
   b 수비 블록(H 높게 · M 중간 · L 낮게) · pr 압박(H · M · L) · at 공격 방향(W 측면 · C 중앙) · sp 코너킥 수비의 약한 곳(near · far · short) */
(function (root, f) { if (typeof module === 'object' && module.exports) module.exports = f(); else root.MGDATA = f(); })(this, function () {
  function P(id, n, p, o, a, g) { var x = { id: id, n: n, p: p, o: o }; if (a) x.a = a; if (g) x.g = g; return x; }

  var KR = {
    key: 'kr', name: '대한민국', short: '한국', color: '#d11a2d', pick: 26,
    note: '후보 40명 · 2026-10-29 소집 기준',
    squad: [
      P('k1', '조현우', 'GK', 78, null, 35), P('k2', '김승규', 'GK', 77, null, 36), P('k3', '송범근', 'GK', 75, null, 29),
      P('k4', '구성윤', 'GK', 72, null, 32), P('k5', '김민재', 'CB', 86, null, 30), P('k6', '이한범', 'CB', 78, null, 24),
      P('k7', '조유민', 'CB', 76, null, 30), P('k8', '김태현', 'CB', 75, 'FB', 26), P('k9', '김지수', 'CB', 74, null, 21),
      P('k10', '이기혁', 'CB', 73, 'FB', 26), P('k11', '조위제', 'CB', 72, null, 25), P('k12', '신민하', 'CB', 71, null, 21),
      P('k13', '설영우', 'FB', 80, null, 27), P('k14', '이태석', 'FB', 76, null, 24), P('k15', '이명재', 'FB', 74, null, 33),
      P('k16', '최준', 'FB', 74, null, 27), P('k17', '김문환', 'FB', 74, null, 31), P('k18', '조현택', 'FB', 72, null, 25),
      P('k19', '김태현(전북 현대)', 'FB', 72, 'CB', 29), P('k20', '백승호', 'DM', 78, 'CM', 29), P('k21', '박진섭', 'DM', 76, 'CB', 31),
      P('k22', '김봉수', 'DM', 73, null, 26), P('k23', '황인범', 'CM', 83, null, 30), P('k24', '카스트로프', 'CM', 78, 'FB', 23),
      P('k25', '김진규', 'CM', 75, 'AM', 29), P('k26', '박태준', 'CM', 71, null, 27), P('k27', '손정범', 'CM', 68, null, 19),
      P('k28', '이강인', 'AM', 85, 'W', 25), P('k29', '이재성', 'AM', 81, 'CM', 34), P('k30', '이동경', 'AM', 76, 'W', 29),
      P('k31', '배준호', 'AM', 76, 'W', 23), P('k32', '황희찬', 'W', 80, 'ST', 30), P('k33', '정우영', 'W', 77, 'AM', 27),
      P('k34', '엄지성', 'W', 76, null, 24), P('k35', '양현준', 'W', 76, 'FB', 24), P('k36', '송민규', 'W', 75, null, 27),
      P('k37', '손흥민', 'ST', 85, 'W', 34), P('k38', '오현규', 'ST', 79, null, 25), P('k39', '조규성', 'ST', 77, null, 28),
      P('k40', '오세훈', 'ST', 74, null, 27)
    ],
    group: ['아랍에미리트', '베트남', '예멘'],
    call: ['k1', 'k2', 'k3', 'k5', 'k6', 'k9', 'k12', 'k13', 'k15', 'k16', 'k18', 'k21', 'k22', 'k23', 'k26', 'k27', 'k28', 'k29', 'k30', 'k32', 'k33', 'k34', 'k36', 'k37', 'k38', 'k40'],
    /* pot 1 = 우승 후보, 2 = 강팀, 3 = 중간, 4 = 약체 */
    opps: [
      { n: '일본', att: 85, def: 83, pot: 1, weak: 'weakAir', strong: 'possession', b: 'H', pr: 'H', at: 'C', sp: 'near' },
      { n: '이란', att: 81, def: 81, pot: 1, weak: 'slowBack', strong: 'aerial', b: 'M', pr: 'M', at: 'W', sp: 'far' },
      { n: '호주', att: 78, def: 80, pot: 1, weak: 'weakPressure', strong: 'aerial', b: 'M', pr: 'H', at: 'W', sp: 'short' },
      { n: '우즈베키스탄', att: 78, def: 77, pot: 2, weak: 'slowBack', strong: 'pressResist', b: 'M', pr: 'M', at: 'C', sp: 'far' },
      { n: '사우디아라비아', att: 77, def: 76, pot: 2, weak: 'weakWide', strong: 'fastCounter', b: 'M', pr: 'L', at: 'W', sp: 'near' },
      { n: '카타르', att: 77, def: 73, pot: 2, weak: 'weakAir', strong: 'fastCounter', b: 'L', pr: 'L', at: 'C', sp: 'far' },
      { n: '요르단', att: 75, def: 75, pot: 2, weak: 'weakPressure', strong: 'fastCounter', b: 'L', pr: 'M', at: 'W', sp: 'short' },
      { n: '이라크', att: 74, def: 75, pot: 2, weak: 'weakWide', strong: 'aerial', b: 'L', pr: 'M', at: 'W', sp: 'near' },
      { n: '아랍에미리트', att: 74, def: 73, pot: 2, weak: 'slowBack', strong: 'possession', b: 'M', pr: 'M', at: 'C', sp: 'short' },
      { n: '오만', att: 70, def: 71, pot: 3, weak: 'weakAir', strong: 'fastCounter', b: 'L', pr: 'L', at: 'W', sp: 'far' },
      { n: '바레인', att: 69, def: 71, pot: 3, weak: 'narrow', strong: 'aerial', b: 'L', pr: 'L', at: 'C', sp: 'near' },
      { n: '중국', att: 69, def: 70, pot: 3, weak: 'weakPressure', strong: 'aerial', b: 'L', pr: 'M', at: 'W', sp: 'far' },
      { n: '시리아', att: 68, def: 70, pot: 3, weak: 'narrow', strong: 'fastCounter', b: 'L', pr: 'L', at: 'W', sp: 'short' },
      { n: '태국', att: 69, def: 67, pot: 3, weak: 'weakAir', strong: 'possession', b: 'M', pr: 'M', at: 'C', sp: 'near' },
      { n: '인도네시아', att: 68, def: 67, pot: 3, weak: 'slowBack', strong: 'fastCounter', b: 'M', pr: 'H', at: 'W', sp: 'far' },
      { n: '베트남', att: 67, def: 67, pot: 4, weak: 'weakAir', strong: 'possession', b: 'M', pr: 'M', at: 'C', sp: 'short' },
      { n: '팔레스타인', att: 65, def: 68, pot: 4, weak: 'narrow', strong: 'aerial', b: 'L', pr: 'L', at: 'W', sp: 'near' },
      { n: '키르기스스탄', att: 65, def: 66, pot: 4, weak: 'weakPressure', strong: 'aerial', b: 'L', pr: 'M', at: 'W', sp: 'far' },
      { n: '말레이시아', att: 65, def: 64, pot: 4, weak: 'weakWide', strong: 'fastCounter', b: 'M', pr: 'L', at: 'W', sp: 'short' },
      { n: '예멘', att: 62, def: 63, pot: 4, weak: 'weakAir', strong: 'fastCounter', b: 'L', pr: 'L', at: 'W', sp: 'far' },
      { n: '인도', att: 63, def: 64, pot: 4, weak: 'weakPressure', strong: 'aerial', b: 'L', pr: 'L', at: 'C', sp: 'near' }
    ]
  };

  var MU = {
    key: 'mu', name: '맨유', short: '맨유', color: '#c8102e',
    note: '2026-09-01 (Wikipedia club article squad list; season article stats to 2026-11-28) 기준 선수단',
    squad: [
      P('m1', '라멘스', 'GK', 81, null, 24), P('m2', '달로', 'GK', 72, null, 36), P('m3', '히튼', 'GK', 66, null, 40),
      P('m4', '더멋 미', 'GK', 62, null, 24), P('m5', '더 리흐트', 'CB', 83, null, 27), P('m6', '마르티네스', 'CB', 83, null, 28),
      P('m7', '매과이어', 'CB', 80, null, 33), P('m8', '요로', 'CB', 80, null, 21), P('m9', '헤븐', 'CB', 75, null, 20),
      P('m10', '달로트', 'FB', 80, null, 27), P('m11', '마즈라위', 'FB', 80, 'CB', 29), P('m12', '도르구', 'FB', 79, 'W', 22),
      P('m13', '쇼', 'FB', 79, 'CB', 31), P('m14', '아마스', 'FB', 68, null, 19), P('m15', '발레바', 'DM', 82, 'CM', 22),
      P('m16', '우가르테', 'DM', 77, null, 25), P('m17', '틸레만스', 'CM', 82, null, 29), P('m18', '마이누', 'CM', 81, null, 21),
      P('m19', '산투스', 'CM', 80, 'DM', 22), P('m20', '잭 플레처', 'CM', 66, null, 19), P('m21', '타일러 플레처', 'CM', 65, null, 19),
      P('m22', '브루누 페르난드스', 'AM', 87, 'CM', 32), P('m23', '쿠냐', 'AM', 84, 'ST', 27), P('m24', '마운트', 'AM', 78, 'CM', 27),
      P('m25', '음뵈모', 'W', 85, 'ST', 27), P('m26', '아마드', 'W', 82, 'FB', 24), P('m27', '래시퍼드', 'W', 82, 'ST', 29),
      P('m28', '레이시', 'W', 68, null, 19), P('m29', '셰슈코', 'ST', 82, null, 23), P('m30', '지르크제이', 'ST', 77, 'AM', 25)
    ],
    opps: [
      { n: '아스널', att: 89, def: 90, weak: 'slowBack', strong: 'aerial', b: 'H', pr: 'H', at: 'W', sp: 'far' },
      { n: '리버풀', att: 90, def: 86, weak: 'weakAir', strong: 'fastCounter', b: 'H', pr: 'H', at: 'W', sp: 'near' },
      { n: '맨시티', att: 89, def: 86, weak: 'slowBack', strong: 'possession', b: 'H', pr: 'H', at: 'C', sp: 'short' },
      { n: '첼시', att: 86, def: 83, weak: 'weakPressure', strong: 'pressResist', b: 'H', pr: 'H', at: 'C', sp: 'far' },
      { n: '뉴캐슬', att: 83, def: 83, weak: 'narrow', strong: 'fastCounter', b: 'M', pr: 'H', at: 'W', sp: 'short' },
      { n: '애스턴 빌라', att: 83, def: 82, weak: 'slowBack', strong: 'possession', b: 'H', pr: 'M', at: 'C', sp: 'near' },
      { n: '토트넘', att: 82, def: 80, weak: 'slowBack', strong: 'fastCounter', b: 'H', pr: 'H', at: 'W', sp: 'far' },
      { n: '브라이턴', att: 80, def: 78, weak: 'weakAir', strong: 'pressResist', b: 'H', pr: 'H', at: 'C', sp: 'near' },
      { n: '크리스털 팰리스', att: 79, def: 80, weak: 'narrow', strong: 'fastCounter', b: 'L', pr: 'M', at: 'W', sp: 'far' },
      { n: '본머스', att: 80, def: 77, weak: 'weakAir', strong: 'fastCounter', b: 'M', pr: 'H', at: 'W', sp: 'short' },
      { n: '노팅엄 포리스트', att: 79, def: 80, weak: 'weakPressure', strong: 'fastCounter', b: 'L', pr: 'L', at: 'W', sp: 'near' },
      { n: '브렌트퍼드', att: 78, def: 76, weak: 'weakWide', strong: 'aerial', b: 'M', pr: 'M', at: 'W', sp: 'far' },
      { n: '풀럼', att: 77, def: 77, weak: 'slowBack', strong: 'possession', b: 'M', pr: 'M', at: 'C', sp: 'short' },
      { n: '에버턴', att: 76, def: 79, weak: 'narrow', strong: 'aerial', b: 'L', pr: 'L', at: 'W', sp: 'near' },
      { n: '웨스트햄', att: 76, def: 74, weak: 'weakPressure', strong: 'aerial', b: 'L', pr: 'M', at: 'W', sp: 'far' },
      { n: '선덜랜드', att: 74, def: 75, weak: 'weakWide', strong: 'aerial', b: 'L', pr: 'M', at: 'W', sp: 'short' },
      { n: '리즈', att: 74, def: 74, weak: 'weakAir', strong: 'fastCounter', b: 'M', pr: 'H', at: 'W', sp: 'near' },
      { n: '울버햄프턴', att: 74, def: 73, weak: 'weakPressure', strong: 'fastCounter', b: 'L', pr: 'L', at: 'C', sp: 'far' },
      { n: '번리', att: 71, def: 73, weak: 'weakWide', strong: 'aerial', b: 'L', pr: 'L', at: 'W', sp: 'short' }
    ]
  };

  /* 포지션 틀에서 벗어나는 만큼만 적는다(spd 속도 · sho 슛 · pas 패스 · def 수비 · sta 체력 · air 공중). 이름으로 찾는다. 나머지는 engine.js 가 채운다 */
  var X = {
    '손흥민': { spd: 3, sho: 5 },
    '이강인': { pas: 6, sho: 2, spd: -2 },
    '김민재': { spd: 6, def: 3 },
    '황희찬': { spd: 5, sta: 3 },
    '조규성': { air: 8, spd: -3 },
    '오현규': { spd: 3, sho: 2 },
    '황인범': { pas: 4, sta: 4 },
    '이재성': { sta: 6, def: 6 },
    '설영우': { pas: 3 },
    '오세훈': { air: 8, spd: -5 },
    '양현준': { spd: 5 },
    '엄지성': { spd: 4 },
    '배준호': { pas: 2, spd: 2 },
    '브루누 페르난드스': { pas: 5, sho: 4, spd: -3 },
    '음뵈모': { sho: 4, spd: 3 },
    '쿠냐': { sho: 3, pas: 2 },
    '아마드': { spd: 5, pas: 2 },
    '셰슈코': { air: 6, spd: 5, pas: -4 },
    '지르크제이': { pas: 8, spd: -6 },
    '매과이어': { air: 8, spd: -10 },
    '마르티네스': { pas: 8, air: -8 },
    '더 리흐트': { air: 4, def: 2 },
    '요로': { spd: 8 },
    '우가르테': { def: 5, pas: -4 },
    '마이누': { pas: 5 },
    '도르구': { spd: 6, sta: 4 },
    '달로트': { sta: 4 },
    '마즈라위': { pas: 4 },
    '쇼': { pas: 5, spd: -3 },
    '마운트': { sta: 5, sho: 2 },
    '래시퍼드': { spd: 6, sho: 3, def: -4 },
    '발레바': { sta: 5, def: 3, spd: 3 },
    '틸레만스': { pas: 6, sho: 3, spd: -5 }
  };
  [KR, MU].forEach(function (t) { (t.squad.concat(t.pool || [])).forEach(function (p) { if (X[p.n]) p.x = X[p.n]; }); });

  return { kr: KR, mu: MU };
});
