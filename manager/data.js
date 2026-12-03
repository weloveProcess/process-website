/* 내가 감독이라면 — 명단 · 상대 자료.
   시즌이 바뀌면 이 파일만 고친다. 능력치(o)와 상대 전력(att · def)은 운영자가 정한 초안이다.
   p = 주 포지션, a = 둘째 포지션. GK · CB · FB · DM · CM · AM · W · ST
   상대의 weak · strong 은 engine.js 의 전술 상성 열쇠다.
   b 수비 블록(H 높게 · M 중간 · L 낮게) · pr 압박(H · M · L) · at 공격 방향(W 측면 · C 중앙) · sp 코너킥 수비의 약한 곳(near · far · short) */
(function (root, f) { if (typeof module === 'object' && module.exports) module.exports = f(); else root.MGDATA = f(); })(this, function () {
  function P(id, n, p, o, a) { var x = { id: id, n: n, p: p, o: o }; if (a) x.a = a; return x; }

  var KR = {
    key: 'kr', name: '대한민국', short: '한국', color: '#d11a2d', pick: 26,
    note: '후보 34명 · 초안',
    squad: [
      P('k1', '조현우', 'GK', 79), P('k2', '김승규', 'GK', 77), P('k3', '송범근', 'GK', 74),
      P('k4', '김민재', 'CB', 86), P('k5', '조유민', 'CB', 76), P('k6', '이한범', 'CB', 75), P('k7', '김주성', 'CB', 75),
      P('k8', '권경원', 'CB', 73), P('k9', '박진섭', 'CB', 73, 'DM'), P('k10', '김태현', 'CB', 72),
      P('k11', '설영우', 'FB', 78), P('k12', '이태석', 'FB', 75), P('k13', '김문환', 'FB', 74), P('k14', '이명재', 'FB', 74),
      P('k15', '황인범', 'CM', 81, 'DM'), P('k16', '박용우', 'DM', 75), P('k17', '백승호', 'CM', 76, 'DM'),
      P('k18', '카스트로프', 'CM', 76, 'DM'), P('k19', '김진규', 'CM', 74), P('k20', '원두재', 'DM', 73),
      P('k21', '이재성', 'AM', 80, 'W'), P('k22', '배준호', 'AM', 76, 'W'), P('k23', '이동경', 'AM', 76, 'W'),
      P('k24', '이강인', 'W', 85, 'AM'), P('k25', '손흥민', 'W', 85, 'ST'), P('k26', '황희찬', 'W', 79, 'ST'),
      P('k27', '양현준', 'W', 75), P('k28', '엄지성', 'W', 74), P('k29', '문선민', 'W', 72), P('k30', '정상빈', 'W', 72),
      P('k31', '오현규', 'ST', 77), P('k32', '조규성', 'ST', 76), P('k33', '오세훈', 'ST', 73), P('k34', '주민규', 'ST', 73)
    ],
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
      { n: '인도', att: 63, def: 64, pot: 4, weak: 'weakPressure', strong: 'aerial', b: 'L', pr: 'L', at: 'C', sp: 'near' }
    ]
  };

  var MU = {
    key: 'mu', name: '맨유', short: '맨유', color: '#c8102e',
    note: '2025-26 시즌 기준 초안',
    squad: [
      P('m1', '라멘스', 'GK', 79), P('m2', '바이은드르', 'GK', 74), P('m3', '히튼', 'GK', 68),
      P('m4', '더 리흐트', 'CB', 82), P('m5', '마르티네스', 'CB', 82), P('m6', '매과이어', 'CB', 79), P('m7', '요로', 'CB', 79),
      P('m8', '헤븐', 'CB', 73), P('m9', '쇼', 'CB', 77, 'FB'),
      P('m10', '달로트', 'FB', 79), P('m11', '마즈라위', 'FB', 80, 'CB'), P('m12', '도르구', 'FB', 77, 'W'), P('m13', '말라시아', 'FB', 72),
      P('m14', '카세미루', 'DM', 80), P('m15', '우가르테', 'DM', 78), P('m16', '마이누', 'CM', 79, 'DM'), P('m17', '콜리어', 'CM', 68),
      P('m18', '브루누 페르난드스', 'AM', 86, 'CM'), P('m19', '마운트', 'AM', 78, 'CM'),
      P('m20', '음뵈모', 'W', 84, 'ST'), P('m21', '쿠냐', 'W', 83, 'AM'), P('m22', '아마드', 'W', 81, 'FB'),
      P('m23', '셰슈코', 'ST', 81), P('m24', '지르크제이', 'ST', 77, 'AM'), P('m25', '치도 오비', 'ST', 68)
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

  /* 포지션 틀에서 벗어나는 만큼만 적는다(spd 속도 · sho 슛 · pas 패스 · def 수비 · sta 체력 · air 공중). 나머지는 engine.js 가 채운다 */
  var X = {
    k25: { spd: 4, sho: 5 },
    k24: { pas: 6, sho: 2, spd: -2 },
    k4: { spd: 6, def: 3 },
    k26: { spd: 5, sta: 3 },
    k32: { air: 8, spd: -3 },
    k31: { spd: 3, sho: 2 },
    k15: { pas: 4, sta: 4 },
    k21: { sta: 6, def: 6 },
    k11: { pas: 3 },
    k33: { air: 8, spd: -5 },
    k34: { sho: 5, spd: -6 },
    k27: { spd: 5 },
    k28: { spd: 4 },
    k22: { pas: 2, spd: 2 },
    m18: { pas: 5, sho: 4, spd: -3 },
    m20: { sho: 4, spd: 3 },
    m21: { sho: 3, pas: 2 },
    m22: { spd: 5, pas: 2 },
    m23: { air: 6, spd: 5, pas: -4 },
    m24: { pas: 8, spd: -6 },
    m6: { air: 8, spd: -10 },
    m5: { pas: 8, air: -8 },
    m4: { air: 4, def: 2 },
    m7: { spd: 8 },
    m14: { def: 5, air: 5, spd: -8 },
    m15: { def: 5, pas: -4 },
    m16: { pas: 5 },
    m12: { spd: 6, sta: 4 },
    m10: { sta: 4 },
    m11: { pas: 4 },
    m9: { pas: 5, spd: -3 },
    m19: { sta: 5, sho: 2 }
  };
  [KR, MU].forEach(function (t) { t.squad.forEach(function (p) { if (X[p.id]) p.x = X[p.id]; }); });

  return { kr: KR, mu: MU };
});
