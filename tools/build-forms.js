/* 양식 PPT 만들기: node tools/build-forms.js → forms/*.pptx (pptxgenjs 필요) */
const pptxgen = require('pptxgenjs');
const F = 'Pretendard'; // 앱과 같은 글꼴 — 기기에 없으면 파워포인트가 기본 한글 글꼴로 바꾼다
const path = require('path');
const OUT = path.join(__dirname, '..', 'forms');
let pres, HAND = false;
const P = t => HAND ? '' : t; // 빈 양식에는 회색 안내 글을 두지 않는다(이름표 · 줄만) — HAND = 빈 양식을 그리는 동안 참
function deck(title) { pres = new pptxgen(); pres.defineLayout({ name: 'A4L', width: 11.69, height: 8.27 }); pres.layout = 'A4L'; pres.title = title; pres.theme = { headFontFace: F, bodyFontFace: F }; return pres; }
const INK = '111827', MUTED = '6B7280', FAINT = '9CA3AF', LINE = 'E5E7EB', BAND = 'D1D5DB', RED = 'DC2626';
const W = 11.69, MX = 0.45, CW = (W - MX * 2) / 7, TOP = 1.55, BOT = 7.2;
const DAYS = ['월', '화', '수', '목', '금', '토', '일'];
const T = (s, text, o) => s.addText(text, Object.assign({ isTextBox: true, margin: 0, fontFace: F, color: INK, valign: 'top' }, o));
const LV = { lo: ['저강도', 'FFFFFF', MUTED, FAINT, BAND, 0.03], mid: ['중강도', MUTED, 'FFFFFF', MUTED, MUTED, 0.03], hi: ['고강도', INK, 'FFFFFF', INK, INK, 0.06] };

function head(s, eye, big, match, ph) {
  T(s, eye, { x: MX, y: 0.42, w: 6, h: 0.22, fontSize: 10, bold: true, color: MUTED });
  T(s, big, { x: MX, y: 0.66, w: 7, h: 0.5, fontSize: 24, bold: true, color: ph ? FAINT : INK, valign: 'mid' });
  T(s, '이번 주 경기', { x: W - MX - 3.2, y: 0.42, w: 3.2, h: 0.2, fontSize: 9, bold: true, color: RED, align: 'right' });
  T(s, match[0], { x: W - MX - 3.2, y: 0.63, w: 3.2, h: 0.3, fontSize: 14, bold: true, align: 'right', color: ph ? FAINT : INK });
  T(s, match[1], { x: W - MX - 3.2, y: 0.95, w: 3.2, h: 0.22, fontSize: 9.5, color: MUTED, align: 'right' });
  s.addShape(pres.ShapeType.line, { x: MX, y: 1.3, w: W - MX * 2, h: 0, line: { color: INK, width: 1.5 } });
}
function session(s, x, y, h, d, ph) {
  const lv = LV[d.lv] || null, bw = lv ? lv[5] : 0.03;
  s.addShape(pres.ShapeType.rect, { x, y, w: bw, h, fill: { color: lv ? lv[4] : BAND }, line: { color: lv ? lv[4] : BAND, width: 0 } });
  const tx = x + 0.11, tw = CW - 0.3, c = ph ? FAINT : INK;
  T(s, d.time, { x: tx, y, w: 0.7, h: 0.24, fontSize: 12, bold: true, color: c });
  if (lv) s.addText(lv[0], { isTextBox: true, shape: pres.ShapeType.roundRect, rectRadius: 0.09, x: tx + tw - 0.52, y: y + 0.03, w: 0.52, h: 0.19, margin: 0, fontFace: F, fontSize: 7, bold: true, align: 'center', valign: 'mid', color: lv[2], fill: { color: lv[1] }, line: { color: lv[3], width: 0.75 } });
  else if (ph) s.addText('강도', { isTextBox: true, shape: pres.ShapeType.roundRect, rectRadius: 0.09, x: tx + tw - 0.52, y: y + 0.03, w: 0.52, h: 0.19, margin: 0, fontFace: F, fontSize: 7, bold: true, align: 'center', valign: 'mid', color: FAINT, fill: { color: 'FFFFFF' }, line: { color: BAND, width: 0.75, dashType: 'dash' } });
  T(s, d.title, { x: tx, y: y + 0.28, w: tw, h: 0.4, fontSize: 9.5, bold: true, color: c });
  T(s, d.who, { x: tx, y: y + 0.7, w: tw, h: 0.2, fontSize: 8, color: ph ? FAINT : MUTED });
  s.addShape(pres.ShapeType.line, { x: tx, y: y + 0.95, w: tw, h: 0, line: { color: LINE, width: 0.75 } });
  const runs = [];
  d.blocks.forEach((b, i) => {
    runs.push({ text: b[0], options: { fontSize: 8, bold: true, color: c } });
    runs.push({ text: '  ' + b[1], options: { fontSize: 7.5, color: ph ? FAINT : MUTED, breakLine: i < d.blocks.length - 1 } });
  });
  T(s, runs, { x: tx, y: y + 1.03, w: tw, h: h - 1.03, paraSpaceAfter: 3 });
}
function grid(s, cols, ph) {
  for (let i = 0; i <= 7; i++) s.addShape(pres.ShapeType.line, { x: MX + CW * i, y: TOP - 0.05, w: 0, h: BOT - TOP + 0.05, line: { color: LINE, width: 0.75 } });
  cols.forEach((c, i) => {
    const x = MX + CW * i + 0.1, w = CW - 0.2, m = c.kind === 'match';
    if (m) s.addShape(pres.ShapeType.rect, { x: MX + CW * i, y: TOP - 0.05, w: CW, h: 0.04, fill: { color: RED }, line: { color: RED, width: 0 } });
    T(s, [{ text: DAYS[i], options: { fontSize: 15, bold: true, color: m ? RED : INK } }, { text: '  ' + c.date, options: { fontSize: 10, color: ph ? FAINT : MUTED } }], { x, y: TOP + 0.05, w: 0.95, h: 0.3, valign: 'mid' });
    if (m) s.addText('경기', { isTextBox: true, shape: pres.ShapeType.roundRect, rectRadius: 0.09, x: x + w - 0.42, y: TOP + 0.1, w: 0.42, h: 0.2, margin: 0, fontFace: F, fontSize: 7.5, bold: true, align: 'center', valign: 'mid', color: 'FFFFFF', fill: { color: RED }, line: { color: RED, width: 0 } });
    else T(s, c.md, { x: x + w - 0.5, y: TOP + 0.1, w: 0.5, h: 0.2, fontSize: 8, bold: true, color: FAINT, align: 'right', valign: 'mid' });
    const y0 = TOP + 0.55;
    if (m) {
      s.addShape(pres.ShapeType.rect, { x, y: y0, w: 0.025, h: 1.25, fill: { color: RED }, line: { color: RED, width: 0 } });
      T(s, c.m[0], { x: x + 0.11, y: y0, w: w - 0.11, h: 0.2, fontSize: 9, bold: true, color: RED });
      T(s, c.m[1], { x: x + 0.11, y: y0 + 0.24, w: w - 0.11, h: 0.55, fontSize: 13, bold: true });
      T(s, c.m[2], { x: x + 0.11, y: y0 + 0.82, w: w - 0.11, h: 0.4, fontSize: 8, color: MUTED });
    } else if (c.kind === 'off') {
      T(s, c.off || 'OFF · 휴식', { x, y: y0, w, h: 0.25, fontSize: 11, bold: true, color: FAINT });
    } else {
      const sh = 2.45;
      (c.ses || []).forEach((d, k) => session(s, x, y0 + k * (sh + 0.15), sh, d, ph));
    }
  });
  s.addShape(pres.ShapeType.line, { x: MX, y: BOT, w: W - MX * 2, h: 0, line: { color: LINE, width: 0.75 } });
}
function foot(s, memo, ph) {
  T(s, '메모', { x: MX, y: BOT + 0.12, w: 0.5, h: 0.2, fontSize: 8.5, bold: true, color: MUTED });
  T(s, memo, { x: MX + 0.55, y: BOT + 0.12, w: 7.2, h: 0.5, fontSize: 8.5, color: ph ? FAINT : INK });
  T(s, '강도 기준   저강도 RPE 1–5 · 회복   |   중강도 RPE 6–7   |   고강도 RPE 8–10', { x: W - MX - 4.2, y: BOT + 0.12, w: 4.2, h: 0.2, fontSize: 7.5, color: FAINT, align: 'right' });
}

// ── 공용
function head2(s, eye, big, right, ph) {
  T(s, eye, { x: MX, y: 0.42, w: 6, h: 0.22, fontSize: 10, bold: true, color: MUTED });
  T(s, big, { x: MX, y: 0.66, w: 7, h: 0.5, fontSize: 24, bold: true, color: ph ? FAINT : INK, valign: 'mid' });
  T(s, right, { x: W - MX - 4.5, y: 0.86, w: 4.5, h: 0.3, fontSize: 11, bold: true, color: ph ? FAINT : INK, align: 'right', valign: 'mid' });
  s.addShape(pres.ShapeType.line, { x: MX, y: 1.3, w: W - MX * 2, h: 0, line: { color: INK, width: 1.5 } });
}
const pill = (s, text, x, y, w, fg, bg, ln, dash) => s.addText(text, { isTextBox: true, shape: pres.ShapeType.roundRect, rectRadius: 0.09, x, y, w, h: 0.19, margin: 0, fontFace: F, fontSize: 7, bold: true, align: 'center', valign: 'mid', color: fg, fill: { color: bg }, line: Object.assign({ color: ln, width: 0.75 }, dash ? { dashType: 'dash' } : {}) });
const page = () => { const s = pres.addSlide(); s.background = { color: 'FFFFFF' }; return s; };
// 손글씨용(PDF) 줄: 옅은 가로줄
const rules = (s, x, y, w, h, step) => { if (!HAND) return; for (let yy = y + step; yy <= y + h + 0.001; yy += step) s.addShape(pres.ShapeType.line, { x, y: yy, w, h: 0, line: { color: LINE, width: 0.75 } }); };

// ── 주간
function weeklyBlank() {
  const s = page(), b = () => ({ time: '00:00', title: '훈련 주제', who: '00분 · 장소 · 대상', blocks: [['워밍업', '00분'], ['훈련 1', '00분 × 0세트'], ['훈련 2', '00분 × 0세트'], ['게임', '00분']] });
  head(s, HAND ? '주간 일정 · 팀' : '팀 이름 · 주간 일정', P('0월 0일 – 0월 0일'), [P('vs 상대 팀'), P('0월 0일(요일) 00:00 · 경기장')], true);
  grid(s, DAYS.map(() => HAND ? { date: '', md: '', kind: 'empty' } : { date: '0/0', md: 'MD±0', kind: 'train', ses: [b(), b()] }), true);
  DAYS.forEach((d, i) => T(s, '', { x: MX + CW * i + 0.1, y: TOP + 0.55, w: CW - 0.2, h: BOT - TOP - 0.65, fontSize: 9 }));
  foot(s, P('주간 목표 · 전달 사항을 적습니다'), true);
  s.addNotes('쓰는 법: 요일 칸을 눌러 적습니다. 세션 묶음 · 경기 · 휴식 칸 · 강도 알약은 작성 예시 쪽에서 복사해 붙입니다. A4 가로로 인쇄하거나 PDF 로 저장합니다.');
}
function weeklyExample() {
  const s = page();
  head(s, '프로세스FC · 주간 일정 (작성 예시)', '12월 7일 – 12월 13일', ['vs 한강FC', '12월 12일(토) 14:00 · 홈'], false);
  grid(s, [
    { date: '12/7', md: 'MD+2', kind: 'train', ses: [{ time: '16:00', lv: 'lo', title: '회복 (RPE 3)', who: '30분 · 보조구장', blocks: [['조깅·스트레칭', '15분'], ['론도 5v2', '3분 × 4'], ['쿨다운', '5분']] }] },
    { date: '12/8', md: 'MD-4', kind: 'train', ses: [{ time: '16:00', lv: 'hi', title: '압박 · 전환 (RPE 8)', who: '90분 · 주경기장', blocks: [['워밍업', '15분'], ['4v4+3', '4분 × 5'], ['7v7 압박', '8분 × 3'], ['11v11', '20분']] }] },
    { date: '12/9', md: 'MD-3', kind: 'train', ses: [{ time: '10:00', lv: 'lo', title: '비디오 미팅', who: '30분 · 미팅룸', blocks: [['상대 분석', '20분'], ['질의', '10분']] }, { time: '16:00', lv: 'mid', title: '빌드업 (RPE 7)', who: '80분 · 주경기장', blocks: [['워밍업', '15분'], ['포지션 게임', '6분 × 4'], ['8v8+GK', '10분 × 3']] }] },
    { date: '12/10', md: 'MD-2', kind: 'train', ses: [{ time: '16:00', lv: 'mid', title: '수비 조직 (RPE 6)', who: '70분 · 주경기장', blocks: [['워밍업', '15분'], ['미드블록 11v0', '10분'], ['수비 6v8', '6분 × 4'], ['11v11', '15분']] }] },
    { date: '12/11', md: 'MD-1', kind: 'train', ses: [{ time: '15:00', lv: 'lo', title: '세트피스 (RPE 4)', who: '50분 · 주경기장', blocks: [['활성화', '10분'], ['코너킥', '15분'], ['프리킥', '10분'], ['스피드 게임', '5분 × 2']] }] },
    { date: '12/12', kind: 'match', m: ['리그 14:00', 'vs 한강FC', '홈 · 주경기장\n집합 12:00'] },
    { date: '12/13', md: 'MD+1', kind: 'off' },
  ], false);
  foot(s, '이번 주 목표: 전방 압박 뒤 5초 안 전환. 화요일 고강도 뒤 수요일 오전은 미팅으로 부하 조절.', false);
}

// ── 월간
const HT = 1.5, HH = 0.3;
function month(s, rows, cell, ph) {
  const RH = (7.75 - HT - HH) / rows;
  DAYS.forEach((d, i) => T(s, d, { x: MX + CW * i + 0.1, y: HT, w: 1, h: HH - 0.06, fontSize: 9.5, bold: true, color: MUTED, valign: 'mid' }));
  s.addShape(pres.ShapeType.line, { x: MX, y: HT + HH, w: W - MX * 2, h: 0, line: { color: INK, width: 1.25 } });
  for (let i = 0; i <= 7; i++) s.addShape(pres.ShapeType.line, { x: MX + CW * i, y: HT + HH, w: 0, h: RH * rows, line: { color: LINE, width: 0.75 } });
  for (let r = 1; r <= rows; r++) s.addShape(pres.ShapeType.line, { x: MX, y: HT + HH + RH * r, w: W - MX * 2, h: 0, line: { color: LINE, width: 0.75 } });
  for (let r = 0; r < rows; r++) for (let i = 0; i < 7; i++) {
    const c = cell(r, i); if (!c) continue;
    const x = MX + CW * i + 0.1, y = HT + HH + RH * r + 0.08, w = CW - 0.2, m = c.kind === 'match', dim = c.out ? 'D1D5DB' : null;
    if (m) s.addShape(pres.ShapeType.rect, { x: MX + CW * i, y: y - 0.08, w: CW, h: 0.04, fill: { color: RED }, line: { color: RED, width: 0 } });
    T(s, c.d, { x, y, w: 0.5, h: 0.26, fontSize: 13, bold: true, color: dim || (m ? RED : ph ? FAINT : INK), valign: 'mid' });
    if (c.out) continue;
    if (m) pill(s, '경기', x + w - 0.42, y + 0.04, 0.42, 'FFFFFF', RED, RED);
    else if (c.md) T(s, c.md, { x: x + w - 0.6, y: y + 0.03, w: 0.6, h: 0.2, fontSize: 7.5, bold: true, color: FAINT, align: 'right', valign: 'mid' });
    if (c.kind === 'off') { T(s, 'OFF · 휴식', { x, y: y + 0.34, w, h: 0.2, fontSize: 9, bold: true, color: FAINT }); continue; }
    const lv = LV[c.lv];
    if (!m) s.addShape(pres.ShapeType.rect, { x, y: y + 0.34, w: lv ? lv[5] : 0.03, h: RH - 0.5, fill: { color: lv ? lv[4] : BAND }, line: { color: lv ? lv[4] : BAND, width: 0 } });
    T(s, c.t1, { x: x + (m ? 0 : 0.1), y: y + 0.33, w: w - 0.1, h: 0.2, fontSize: 9, bold: true, color: ph ? FAINT : INK });
    if (lv) pill(s, lv[0], x + 0.1, y + 0.56, 0.5, lv[2], lv[1], lv[3]);
    T(s, c.t2, { x: x + (m ? 0 : lv ? 0.66 : 0.1), y: y + 0.55, w: w - (lv ? 0.66 : 0.1), h: 0.2, fontSize: 7.5, color: ph ? FAINT : MUTED, valign: 'mid' });
  }
}
function monthlyBlank() {
  const s = page();
  head2(s, HAND ? '월간 일정 · 팀' : '팀 이름 · 월간 일정', P('0000년 0월'), P('경기 0 · 훈련 00 · 휴식 0'), true);
  month(s, 6, () => HAND ? null : ({ d: '0', md: '', kind: 'train', t1: '00:00 훈련 주제', t2: '00분 · 장소' }), true);
  s.addNotes('쓰는 법: 칸에 글 상자를 넣어 적습니다. 날짜 · 훈련 · 경기 · 휴식 · 강도 알약은 작성 예시 쪽에서 복사합니다.');
}
function monthlyExample() {
  const s = page();
  head2(s, '프로세스FC · 월간 일정 (작성 예시)', '2026년 12월', '경기 4 · 훈련 19 · 휴식 8', false);
  const OPP = ['강변FC', '한강FC', '남산유나이티드', '새벽FC'];
  const PAT = [['16:00 회복', '30분', 'lo', 'MD+2'], ['16:00 압박 · 전환', '90분', 'hi', 'MD-4'], ['16:00 빌드업', '80분', 'mid', 'MD-3'], ['16:00 수비 조직', '70분', 'mid', 'MD-2'], ['15:00 세트피스', '50분', 'lo', 'MD-1']];
  month(s, 5, (r, i) => {
    const n = r * 7 + i, d = n === 0 ? '30' : n <= 31 ? String(n) : String(n - 31);
    if (n === 0 || n > 31) return { d, out: true };
    if (n >= 28) return { d, kind: 'off' };
    if (i === 5) return r < 4 ? { d, kind: 'match', t1: 'vs ' + OPP[r], t2: (r % 2 ? '홈' : '원정') + ' · 14:00' } : { d, kind: 'off' };
    if (i === 6) return { d, kind: 'off' };
    const p = PAT[i]; return { d, kind: 'train', t1: p[0], t2: p[1], lv: p[2], md: p[3] };
  }, false);
}

// ── 운동장 칸: 모눈종이(30×20칸 · 굵은 모눈 선 없음). plain = 모눈만 / 아니면 운동장 선을 조금 진하게
function pitch(s, x, y, w, h, plain) {
  s.addImage({ path: path.join(__dirname, plain ? 'grid-plain.png' : 'grid.png'), x, y, w, h, altText: plain ? '모눈종이' : '모눈종이 운동장' });
}
// 선수 = 앱 작전판의 «원형» 토큰 그림(tools/tokens/t<팀>-<번호>.png · 0 = 번호 없음 · 1 = 골키퍼 색)
const tokImg = (s, x, y, d, team, n) => s.addImage({ path: path.join(__dirname, 'tokens', team ? 't' + team + '-' + n + '.png' : 'coach.png'), x: x - d / 2, y: y - d / 2, w: d, h: d, altText: team ? '팀 ' + team + (n ? ' ' + n + '번' : '') : '코치' });
function tok(s, x, y, color, label) { tokImg(s, x, y, 0.22, color === BLUE ? 1 : color === REDT ? 2 : 3, color === YEL ? 0 : +label + 1); }
const arrow = (s, x1, y1, x2, y2, dash) => s.addShape(pres.ShapeType.line, { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1), flipH: x2 < x1, flipV: y2 < y1, line: { color: INK, width: 1, endArrowType: 'triangle', dashType: dash ? 'dash' : 'solid' } });
const BLUE = '1A2F5C', REDT = 'D12F38', YEL = 'E0A800';
function play(s, x, y, w, h, kind) {
  const Q = (u, v) => [x + w * u, y + h * v];
  const set = { rondo: { b: [[.38, .3], [.62, .3], [.38, .7], [.62, .7]], r: [[.47, .48], [.54, .55]], a: [[.38, .3, .62, .3], [.62, .3, .62, .7, 1]] },
    trans: { b: [[.3, .35], [.3, .65], [.45, .5], [.2, .5]], r: [[.6, .35], [.6, .65], [.72, .5], [.57, .5]], y: [[.4, .2], [.4, .8], [.82, .5]], a: [[.3, .35, .45, .5], [.45, .5, .72, .32, 1]] },
    press: { b: [[.7, .3], [.7, .7], [.6, .5], [.52, .25], [.52, .75], [.45, .5], [.3, .5]], r: [[.9, .5], [.82, .3], [.82, .7], [.72, .5], [.62, .15], [.62, .85], [.5, .12]], a: [[.7, .3, .8, .3], [.6, .5, .7, .5], [.7, .7, .8, .7]] },
    game: { b: [[.06, .5], [.2, .25], [.2, .5], [.2, .75], [.35, .35], [.35, .65], [.42, .5]], r: [[.94, .5], [.8, .25], [.8, .5], [.8, .75], [.65, .35], [.65, .65], [.58, .5]], a: [[.2, .5, .35, .35], [.35, .35, .5, .2, 1]] } }[kind];
  (set.a || []).forEach(a => { const p = Q(a[0], a[1]), q = Q(a[2], a[3]); arrow(s, p[0], p[1], q[0], q[1], a[4]); });
  (set.b || []).forEach((p, i) => { const q = Q(p[0], p[1]); tok(s, q[0], q[1], BLUE, String(i + 1)); });
  (set.r || []).forEach((p, i) => { const q = Q(p[0], p[1]); tok(s, q[0], q[1], REDT, String(i + 1)); });
  (set.y || []).forEach(p => { const q = Q(p[0], p[1]); tok(s, q[0], q[1], YEL, 'N'); });
}

// ── 훈련 2 · 3 · 4개: 카드 n장(4 = 2×2 · 3 = 세 칸 · 2 = 두 칸)
const GT = 1.5, GB = 7.8, GAP = 0.2;
function card(s, k, n, d, ph, plain) {
  const cols = n === 4 ? 2 : n, rows = n === 4 ? 2 : 1;
  const KW = (W - MX * 2 - GAP * (cols - 1)) / cols, KH = (GB - GT - GAP * (rows - 1)) / rows;
  const x = MX + (k % cols) * (KW + GAP), y = GT + Math.floor(k / cols) * (KH + GAP), c = ph ? FAINT : INK, nar = KW < 4;
  s.addShape(pres.ShapeType.rect, { x, y, w: KW, h: KH, fill: { color: 'FFFFFF' }, line: { color: LINE, width: 0.75 } });
  s.addText(String(k + 1), { isTextBox: true, shape: pres.ShapeType.rect, x: x + 0.1, y: y + 0.09, w: 0.26, h: 0.26, margin: 0, fontFace: F, fontSize: 10, bold: true, color: 'FFFFFF', align: 'center', valign: 'mid', fill: { color: INK }, line: { color: INK, width: 0 } });
  T(s, d.name, { x: x + 0.45, y: y + 0.09, w: KW - (nar ? 1.5 : 2.4), h: 0.26, fontSize: 11.5, bold: true, color: c, valign: 'mid' });
  if (!nar && d.tag) pill(s, d.tag, x + KW - 1.85, y + 0.125, 0.75, ph ? FAINT : MUTED, 'FFFFFF', ph ? BAND : FAINT, ph);
  T(s, d.min, { x: x + KW - 1.05, y: y + 0.09, w: 0.95, h: 0.26, fontSize: 10.5, bold: true, color: c, align: 'right', valign: 'mid' });
  if (HAND) s.addShape(pres.ShapeType.line, { x: x + 0.45, y: y + 0.37, w: KW - 0.55, h: 0, line: { color: LINE, width: 0.75 } });
  const top = 0.45, minMemo = n === 4 ? 0.72 : 1.6;
  const pw = Math.min(KW - 0.2, (KH - top - minMemo) * 1.5), phh = pw / 1.5, px = x + (KW - pw) / 2, py = y + top;
  pitch(s, px, py, pw, phh, plain); if (d.play) play(s, px, py, pw, phh, d.play);
  const my = py + phh + 0.1, half = (y + KH - 0.06 - my) / 2, fs = n === 4 ? 8 : 9;
  [['방법', d.how], ['☞ 코칭', d.co]].forEach((m, i) => {
    const yy = my + half * i;
    T(s, [{ text: m[0] + '  ', options: { bold: true, color: INK } }, { text: m[1], options: { color: ph ? FAINT : MUTED } }], { x: x + 0.1, y: yy, w: KW - 0.2, h: half - 0.04, fontSize: fs, valign: n === 4 ? 'mid' : 'top' });
    if (n !== 4) rules(s, x + 0.1, yy + 0.02, KW - 0.2, half - 0.12, 0.3);
  });
}
const CARD_PH = () => ({ name: P('훈련 이름'), tag: HAND ? '' : '주제', min: P('00분 × 0'), how: P('구역 크기 · 인원 · 진행 방법'), co: P('코칭 포인트 한두 가지') });
function sessionBlank(n, plain) {
  const s = page();
  head2(s, HAND ? '훈련 세션 · 날짜 · MD' : '팀 이름 · 0월 0일(요일) 00:00 · MD±0', P('훈련 세션 제목'), HAND ? '총      분 · RPE' : '총 00분 · ' + n + '개 · RPE 0', true);
  for (let k = 0; k < n; k++) card(s, k, n, CARD_PH(), true, plain);
  s.addNotes('쓰는 법: 이름 · 시간 · 방법 · 코칭 자리를 눌러 적습니다. 그림 칸에는 직접 그리거나, 프로세스 스튜디오 작전판에서 내보낸 그림(PNG)을 붙여 넣습니다. 선수 · 장비 · 화살표는 «선수 · 장비 토큰» 쪽에서 복사해 씁니다.');
}
function sessionExample() {
  const s = page();
  head2(s, '프로세스FC · 12월 8일(화) 16:00 · MD-4 (작성 예시)', '압박 · 전환', '총 90분 · 4개 · RPE 8', false);
  [{ name: '론도 4v2', tag: '워밍업', min: '3분 × 4', play: 'rondo', how: '10×10m · 4v2 · 2터치 · 빼앗기면 수비 교대', co: '받기 전 주변 보기 · 몸 방향 열기' },
   { name: '4v4+3 전환 게임', tag: '전환', min: '4분 × 5', play: 'trans', how: '30×25m · 중립 3명 · 빼앗으면 5초 안 반대 구역으로', co: '잃은 순간 가장 가까운 선수가 바로 압박' },
   { name: '7v7 하이프레스', tag: '압박', min: '8분 × 3', play: 'press', how: '하프 코트 · 상대 골킥에서 시작 · 높은 위치에서 뺏으면 2점', co: '첫 압박의 방향 · 뒤 선수는 간격 20m 유지' },
   { name: '11v11 (8v8+GK)', tag: '게임', min: '20분', play: 'game', how: '전체 코트 · 자유 터치 · 전환 뒤 10초 안 슈팅은 2점', co: '오늘 주제가 경기에서 나오는지만 본다' }].forEach((d, k) => card(s, k, 4, d, false, false));
}

// ── 훈련 1개(왼쪽 그림 · 오른쪽 설명)
function one(s, d, ph, plain) {
  const c = ph ? FAINT : INK, m = ph ? FAINT : MUTED, px = MX, py = 1.55, pw = 6.95, phh = pw / 1.5;
  pitch(s, px, py, pw, phh, plain); if (d.play) play(s, px, py, pw, phh, d.play);
  const fy = py + phh + 0.2, fw = pw / 4;
  d.facts.forEach((f, i) => {
    T(s, f[0], { x: px + fw * i, y: fy, w: fw - 0.1, h: 0.2, fontSize: 8.5, bold: true, color: MUTED });
    T(s, f[1], { x: px + fw * i, y: fy + 0.22, w: fw - 0.1, h: 0.3, fontSize: 13, bold: true, color: c });
    if (HAND) s.addShape(pres.ShapeType.line, { x: px + fw * i, y: fy + 0.56, w: fw - 0.25, h: 0, line: { color: LINE, width: 0.75 } });
  });
  T(s, '준비물', { x: px, y: fy + 0.72, w: 0.6, h: 0.22, fontSize: 8.5, bold: true, color: MUTED });
  T(s, d.kit, { x: px + 0.65, y: fy + 0.72, w: pw - 0.65, h: 0.4, fontSize: 9, color: m });
  if (HAND) s.addShape(pres.ShapeType.line, { x: px + 0.65, y: fy + 0.96, w: pw - 0.65, h: 0, line: { color: LINE, width: 0.75 } });
  const rx = px + pw + 0.3, rw = W - MX - rx; let y = 1.55;
  d.secs.forEach(sec => {
    T(s, sec[0], { x: rx, y, w: rw, h: 0.24, fontSize: 10.5, bold: true, color: INK });
    s.addShape(pres.ShapeType.line, { x: rx, y: y + 0.28, w: rw, h: 0, line: { color: LINE, width: 0.75 } });
    if (HAND) rules(s, rx, y + 0.28, rw, sec[2] - 0.5, 0.3);
    else T(s, sec[1].map((t, i) => ({ text: t, options: { bullet: true, breakLine: i < sec[1].length - 1 } })), { x: rx, y: y + 0.36, w: rw, h: sec[2] - 0.45, fontSize: 9.5, color: m, paraSpaceAfter: 4 });
    y += sec[2];
  });
}
function drillBlank(plain) {
  const s = page();
  head2(s, HAND ? '훈련 계획서 · 팀 · 주제' : '팀 이름 · 주제', P('훈련 이름'), HAND ? '날짜 · MD' : '0월 0일 · MD±0', true);
  one(s, { facts: [['시간', P('00분 × 0')], ['인원', P('0v0+0')], ['구역', P('00×00m')], ['강도', P('RPE 0')]], kit: P('공 · 콘 · 조끼 · 미니골'), secs: [['방법', ['준비: 구역과 인원 배치', '진행: 시작 방법과 규칙', '득점 · 교대 방법'], 1.75], ['코칭 포인트', ['공을 가졌을 때', '공을 잃은 순간', '공이 없을 때'], 1.75], ['변형', ['쉽게: 구역을 넓게 · 터치 제한 없이', '어렵게: 구역을 좁게 · 터치 제한'], 1.4], ['메모', ['훈련 뒤 느낀 점을 적습니다'], 1.1]] }, true, plain);
  s.addNotes('쓰는 법: 이름 · 시간 · 방법 · 코칭 자리를 눌러 적습니다. 그림 칸에는 직접 그리거나, 프로세스 스튜디오 작전판에서 내보낸 그림(PNG)을 붙여 넣습니다.');
}
function drillExample() {
  const s = page();
  head2(s, '프로세스FC · 전환 (작성 예시)', '4v4+3 전환 게임', '12월 8일 · MD-4', false);
  one(s, { play: 'trans', facts: [['시간', '4분 × 5'], ['인원', '4v4+3'], ['구역', '30×25m'], ['강도', 'RPE 8']], kit: '공 10 · 콘 8 · 조끼 3색 · 세트 사이 휴식 2분', secs: [['방법', ['두 팀 4명씩, 중립 3명(노랑)은 공 가진 팀 편', '패스 8개를 이으면 1점', '빼앗은 팀은 5초 안에 반대 구역 중립에게 연결하면 2점'], 1.75], ['코칭 포인트', ['잃은 순간: 가장 가까운 선수가 바로 압박, 나머지는 패스 길 차단', '빼앗은 순간: 첫 패스는 앞으로', '중립 선수는 늘 공과 대각선'], 1.75], ['변형', ['쉽게: 구역 35×30m · 중립 터치 자유', '어렵게: 2터치 · 전환 제한 3초'], 1.4], ['메모', ['3세트부터 압박 강도가 떨어짐 — 다음엔 3분 × 6 으로'], 1.1]] }, false, false);
}

// ── 토큰 모음(PPT 에만): 앱 작전판의 «원형» 선수 토큰(팀 색 열 가지) · 장비 열 가지 — 모두 앱 그림 그대로 · 선 · 구역
const EQUIP = [['cone', '콘'], ['marker', '마커'], ['goalH', '골대'], ['minigoal', '미니골'], ['ball', '볼'], ['dummy', '더미'], ['pole', '폴'], ['ladder', '사다리'], ['hurdle', '허들'], ['minihurdle', '미니 허들']];
function paletteSlide() {
  const s = page();
  head2(s, '복사해서 쓰는 모음', '선수 · 장비 토큰', '골라서 복사 → 훈련 양식에 붙여넣기', false);
  const lab = (text, x, y) => T(s, text, { x, y, w: 3, h: 0.24, fontSize: 10.5, bold: true, color: INK });
  // 선수: 팀 1~10 × 1~11번(1번은 골키퍼 색)
  lab('선수', MX, 1.5);
  const D = 0.34, PX = 0.4, RY = 0.42, TX = MX + 0.62, TY = 1.86;
  [['팀 1', 1], ['팀 2', 2], ['중립', 3]].forEach((tm, r) => {
    T(s, tm[0], { x: MX, y: TY + RY * r, w: 0.58, h: D, fontSize: 8.5, bold: true, color: MUTED, valign: 'mid' });
    for (let n = 1; n <= 12; n++) tokImg(s, TX + PX * (n - 1) + D / 2, TY + RY * r + D / 2, D, tm[1], n % 12);
  });
  const oy = TY + RY * 3 + 0.2;
  T(s, '다른 색', { x: MX, y: oy, w: 0.58, h: D, fontSize: 8.5, bold: true, color: MUTED, valign: 'mid' });
  for (let k = 4; k <= 10; k++) tokImg(s, TX + PX * (k - 4) + D / 2, oy + D / 2, D, k, 0);
  const cy = oy + RY;
  T(s, '코치', { x: MX, y: cy, w: 0.58, h: D, fontSize: 8.5, bold: true, color: MUTED, valign: 'mid' });
  [0, 1].forEach(i => tokImg(s, TX + PX * i + D / 2, cy + D / 2, D, 0, 0));
  T(s, '1번은 골키퍼 색 · 맨 오른쪽은 번호 없는 토큰', { x: TX + PX * 2 + 0.1, y: cy, w: 3.4, h: D, fontSize: 8, color: FAINT, valign: 'mid' });
  // 장비
  const EX = 6.3, EW = (W - MX - EX) / 5;
  lab('장비', EX, 1.5);
  EQUIP.forEach((e, i) => {
    const x = EX + EW * (i % 5), y = 1.9 + Math.floor(i / 5) * 1.12, wide = e[0] === 'goalH';
    s.addImage({ path: path.join(__dirname, 'equip', e[0] + '.png'), x: x + (EW - (wide ? 0.78 : 0.6)) / 2, y: y + (wide ? 0.045 : 0), w: wide ? 0.78 : 0.6, h: wide ? 0.51 : 0.6, altText: e[1] });
    T(s, e[1], { x, y: y + 0.66, w: EW, h: 0.2, fontSize: 8.5, bold: true, color: MUTED, align: 'center' });
  });
  // 선: 앱 작전판의 그리기 도구 그대로(패스 · 선수 이동 · 드리블 · 로빙 · 양쪽 화살표 · 직선 · 점선 · 연결선) + 색 셋
  const LY = 4.75, LW = 1.55, LC = [MX, MX + 2.75];
  lab('화살표 · 선', MX, LY - 0.42);
  const ln = (x, y, o) => s.addShape(pres.ShapeType.line, { x, y, w: LW, h: 0, line: Object.assign({ color: INK, width: 1.25 }, o) });
  const geo = (x, y, h, points, o) => s.addShape(pres.ShapeType.custGeom, { x, y: y - h / 2, w: LW, h, points, fill: { color: 'FFFFFF', transparency: 100 }, line: Object.assign({ color: INK, width: 1.25 }, o) });
  const wave = () => { const pts = [{ x: 0, y: 0.08, moveTo: true }], n = 44, len = LW - 0.22; for (let i = 1; i <= n; i++) pts.push({ x: len * i / n, y: 0.08 - 0.055 * Math.sin(i / n * Math.PI * 10) }); pts.push({ x: LW, y: 0.08 }); return pts; };
  const LINES = [
    ['패스', (x, y) => ln(x, y, { endArrowType: 'triangle' })],
    ['선수 이동', (x, y) => ln(x, y, { dashType: 'dash', endArrowType: 'triangle' })],
    ['드리블', (x, y) => geo(x, y, 0.16, wave(), { endArrowType: 'triangle' })],
    ['로빙 패스', (x, y) => geo(x, y - 0.06, 0.3, [{ x: 0, y: 0.3, moveTo: true }, { x: LW, y: 0.3, curve: { type: 'cubic', x1: LW * 0.3, y1: -0.1, x2: LW * 0.7, y2: -0.1 } }], { endArrowType: 'triangle' })],
    ['양쪽 화살표', (x, y) => ln(x, y, { beginArrowType: 'triangle', endArrowType: 'triangle' })],
    ['직선', (x, y) => ln(x, y, {})],
    ['점선', (x, y) => ln(x, y, { dashType: 'dash' })],
    ['연결선', (x, y) => ln(x, y, { width: 0.75, color: MUTED })],
    ['굵은 화살표', (x, y) => ln(x, y, { width: 2.5, endArrowType: 'triangle' })],
    ['빨강', (x, y) => ln(x, y, { color: 'E23B3B', endArrowType: 'triangle' })],
    ['파랑', (x, y) => ln(x, y, { color: '2F6DF0', endArrowType: 'triangle' })],
    ['노랑', (x, y) => ln(x, y, { color: 'E0A800', endArrowType: 'triangle' })],
  ];
  LINES.forEach((a, i) => {
    const x = LC[i < 6 ? 0 : 1], y = LY + (i % 6) * 0.42;
    T(s, a[0], { x, y: y - 0.12, w: 0.85, h: 0.24, fontSize: 8.5, bold: true, color: MUTED, valign: 'mid' });
    a[1](x + 0.9, y);
  });
  // 구역: 구역(채움) · 원형 구역 × 앱의 네 색 + 사각형(점선) · 사각형(실선) · 다각형 · 텍스트 라벨
  const ZY = 4.75, ZW = 1.05, ZH = 0.62, ZG = (W - MX - EX - ZW * 4) / 3, ZC = ['FFD60A', '2F6DF0', 'E23B3B', '16A34A'];
  lab('구역', EX, ZY - 0.42);
  ZC.forEach((c, i) => {
    const x = EX + (ZW + ZG) * i;
    s.addShape(pres.ShapeType.rect, { x, y: ZY - 0.1, w: ZW, h: ZH, fill: { color: c, transparency: 72 }, line: { color: c, width: 1 } });
    s.addShape(pres.ShapeType.ellipse, { x, y: ZY - 0.1 + ZH + 0.16, w: ZW, h: ZH, fill: { color: c, transparency: 72 }, line: { color: c, width: 1 } });
  });
  const y3 = ZY - 0.1 + (ZH + 0.16) * 2, zx = i => EX + (ZW + ZG) * i;
  s.addShape(pres.ShapeType.rect, { x: zx(0), y: y3, w: ZW, h: ZH, fill: { color: 'FFFFFF', transparency: 100 }, line: { color: INK, width: 1, dashType: 'dash' } });
  s.addShape(pres.ShapeType.rect, { x: zx(1), y: y3, w: ZW, h: ZH, fill: { color: 'FFFFFF', transparency: 100 }, line: { color: INK, width: 1 } });
  s.addShape(pres.ShapeType.custGeom, { x: zx(2), y: y3, w: ZW, h: ZH, points: [{ x: 0.12, y: 0.05, moveTo: true }, { x: 0.8, y: 0 }, { x: ZW, y: 0.35 }, { x: 0.7, y: ZH }, { x: 0, y: 0.48 }, { close: true }], fill: { color: '2F6DF0', transparency: 80 }, line: { color: INK, width: 1 } });
  s.addText('텍스트', { isTextBox: true, shape: pres.ShapeType.roundRect, rectRadius: 0.06, x: zx(3) + 0.1, y: y3 + 0.16, w: ZW - 0.2, h: 0.3, margin: 0, fontFace: F, fontSize: 10, bold: true, color: 'FFFFFF', align: 'center', valign: 'mid', fill: { color: INK }, line: { color: INK, width: 0 } });
  ['사각형(점선)', '사각형(실선)', '다각형', '텍스트 라벨'].forEach((n, i) => T(s, n, { x: zx(i), y: y3 + ZH + 0.06, w: ZW, h: 0.2, fontSize: 8, bold: true, color: MUTED, align: 'center' }));
  T(s, '색은 «도형 채우기 · 윤곽선»으로, 길이 · 방향은 끝점을 끌어 바꿉니다.', { x: MX, y: 7.5, w: 6, h: 0.24, fontSize: 8, color: FAINT });
  s.addNotes('이 쪽의 선수 · 장비 · 선 · 구역을 복사해 훈련 양식의 그림 칸에 붙여 씁니다. 장비 그림은 프로세스 스튜디오 작전판의 장비와 같습니다.');
}

/* 양식 모음 PPT — 선 · 칸 · 글자 하나하나가 파워포인트 도형과 글 상자(전부 고칠 수 있다).
   tools/pages-json/*.json = 앱이 실제로 내는 문서를 인쇄 배치 그대로 잰 도형 목록(tools/forms-from-app.mjs 가 앱을 띄워 만든다 · px @96dpi).
   토큰 쪽은 paletteSlide, 내보내기 예시 넷은 앱 문서의 그림(tools/pages/x*.jpg). PDF(forms/process-forms.pdf)는 앱에서 뽑은 PDF 그대로.
   위쪽의 주간 · 월간 · 카드 그리기 함수는 초안(손으로 그린 양식)의 것으로 지금은 토큰 쪽만 쓴다. */
const fs = require('fs');
const IN = v => v / 96, NOLINE = { color: 'FFFFFF', width: 0, transparency: 100 };
function drawPage(s, items) {
  items.forEach(o => {
    if (o.t === 'line') {
      const x = Math.min(o.x, o.x2), y = Math.min(o.y, o.y2);
      s.addShape(pres.ShapeType.line, { x: IN(x), y: IN(y), w: IN(Math.abs(o.x2 - o.x)), h: IN(Math.abs(o.y2 - o.y)), flipV: (o.x2 - o.x) * (o.y2 - o.y) < 0, line: Object.assign({ color: o.c, width: Math.max(0.25, o.lw * 0.75) }, o.dash ? { dashType: o.dash } : {}) });
    } else if (o.t === 'rect' || o.t === 'ellipse') {
      if (!o.fill && !o.line) return;
      const opt = { x: IN(o.x), y: IN(o.y), w: IN(o.w), h: IN(o.h), fill: o.fill ? { color: o.fill } : { color: 'FFFFFF', transparency: 100 }, line: o.line ? Object.assign({ color: o.line, width: Math.max(0.25, o.lw * 0.75) }, o.dash ? { dashType: o.dash } : {}) : Object.assign({}, NOLINE) };
      if (o.t === 'ellipse') s.addShape(pres.ShapeType.ellipse, opt);
      else if (o.r > 1) s.addShape(pres.ShapeType.roundRect, Object.assign(opt, { rectRadius: IN(o.r) }));
      else s.addShape(pres.ShapeType.rect, opt);
    } else if (o.t === 'text') {
      s.addText(o.s, { isTextBox: true, x: IN(o.x), y: IN(o.y), w: IN(o.w + (o.multi ? 6 : 3)), h: IN(o.h), margin: 0, fontFace: F, fontSize: Math.round(o.fs * 0.75 * 10) / 10, bold: !!o.b, color: o.c, valign: o.multi ? 'top' : 'mid', wrap: !!o.multi, fit: 'none' });
    }
  });
}
(async () => {
  deck('PROCESS 양식 모음');
  const NOTE = '프로세스 스튜디오가 실제로 내보내는 문서와 같은 양식입니다. 선 · 칸 · 글자가 모두 도형과 글 상자라 눌러서 고칠 수 있습니다. 그림 칸에는 «선수 · 장비 토큰» 쪽의 토큰 · 화살표 · 구역을 복사해 올립니다.';
  const doc = name => JSON.parse(fs.readFileSync(path.join(__dirname, 'pages-json', name + '.json'), 'utf8')).forEach(items => { const s = page(); drawPage(s, items || []); s.addNotes(NOTE); });
  ['s1-week-blank', 's2-month-blank', 's3-day-blank', 's4-year-blank'].forEach(doc);
  paletteSlide();
  ['ta1-field', 'ta2-field', 'ta3-field', 'ta4-field', 'tb1-field', 'tb2-field', 'tb3-field', 'tb4-field'].forEach(doc);
  [['x1-week-poster', '주간 일정 내보내기 예시(깔끔하게)'], ['x2-week-plain', '주간 일정 내보내기 예시(자세히)'], ['x3-month-poster', '월간 일정 내보내기 예시'], ['x4-day', '일간 일정 내보내기 예시']].forEach(a => { const s = page(); s.addImage({ path: path.join(__dirname, 'pages', a[0] + '.jpg'), x: 0, y: 0, w: W, h: 8.27, altText: a[1] }); s.addNotes('스튜디오에서 실제로 내보낸 문서 예시(합성 팀)입니다. 이 쪽은 그림입니다.'); });
  await pres.writeFile({ fileName: path.join(OUT, 'process-forms.pptx') });
})();
