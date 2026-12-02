// 양식 모음용: 앱이 실제로 내는 문서를 그대로 PDF 로(임시 스크립트 — 커밋하지 않는다)
import path from 'node:path';
import {startFixture,openApp} from '../fixtures/team-app.mjs';
const OUT=process.argv[2];
const fx=await startFixture(),browsers={};
try{
  const {page}=await openApp(fx,'desktop',{browsers});
  const fb=await (await page.waitForSelector('#fBoard',{state:'attached'})).contentFrame();
  await fb.waitForFunction(()=>window.__boardReady&&typeof buildFieldSheetDoc==='function',null,{timeout:45000});
  await page.locator('#appSeg [data-team-hub]').click();
  await page.locator('#teamNav [data-team-key="training"]').click();
  const f=await (await page.waitForSelector('#fProcess',{state:'attached'})).contentFrame();
  await f.waitForFunction(()=>typeof week!=='undefined'&&week&&document.querySelectorAll('.wks-day').length===7,null,{timeout:30000});
  await page.waitForTimeout(1200);
  const origin=new URL(f.url()).origin, p2=await page.context().newPage();
  const pdf=async(name,doc,base,land,fix,arg)=>{
    await p2.goto(origin+base+'?forms=1',{waitUntil:'commit'}).catch(()=>{});
    await p2.setContent(doc.replace('<head>','<head><base href="'+origin+base.replace(/[^/]*$/,'')+'">'),{waitUntil:'load'});
    await p2.evaluate(()=>document.fonts.ready); await p2.waitForTimeout(400);
    if(fix){ await p2.evaluate(fix,arg); await p2.waitForTimeout(150); }
    await p2.pdf({path:path.join(OUT,name+'.pdf'),format:'A4',landscape:land,printBackground:true,preferCSSPageSize:true});
    console.log(name);
  };
  // 빈 양식에서 날짜처럼 박힌 글만 비운다(모양은 그대로)
  const undate=()=>{const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while((n=w.nextNode())){n.nodeValue=n.nodeValue.replace(/\d{4}\.\d{2}\.\d{2}/g,'').replace(/\d{4}년\s*\d{1,2}월/g,'____년 ____월');}
    document.querySelectorAll('.pl-month td > div:first-child > span:first-child').forEach(s=>{s.textContent=' ';});};
  const sched=async(name,k,blank,style,fix)=>{ let doc; try{ doc=await f.evaluate(([k,blank,style])=>{ if(style) __pPoster=style==='poster'; return __buildPrintDoc(k,!!blank); },[k,blank,style]); }catch(e){ console.log(name,'ERR',String(e).slice(0,200)); return; } await pdf(name,doc,'/studio/process.html',true,fix); };
  await sched('s1-week-blank','week',1,'plain',undate);
  await sched('s2-month-blank','month',1,'plain',undate);
  await sched('s3-day-blank','day',1,'',undate);
  // 연간 계획: 일정을 잠깐 비우고 짓는다(저장하지 않는다)
  try{ const doc=await f.evaluate(()=>{const bak={};Object.keys(weeksMap).forEach(k=>{bak[k]=weeksMap[k];delete weeksMap[k];});const sw=week;try{week=blankWeek();weeksMap[wk]=week;try{recomputeMD();}catch(_){ } return __buildPrintDoc('yearPlan');}finally{Object.keys(weeksMap).forEach(k=>delete weeksMap[k]);Object.assign(weeksMap,bak);week=sw;try{recomputeMD();}catch(_){ }}}); await pdf('s4-year-blank',doc,'/studio/process.html',true,undate); }catch(e){ console.log('year ERR',String(e).slice(0,300)); }
  await sched('x1-week-poster','week',0,'poster');
  await sched('x2-week-plain','week',0,'plain');
  await sched('x3-month-poster','month',0,'poster');
  await sched('x4-day','day',0,'');
  // 훈련 현장 시트: 한 장에 4 · 3 · 2 · 1개 — 카드를 앱의 빈 카드 모양으로 비운다. plain = 운동장 선 없이 모눈만
  const blankCards=(arg)=>{
    const bp=arg.bp, plain=arg.plain;
    document.querySelectorAll('.fsx-sm').forEach(e=>{e.textContent='';});
    document.querySelectorAll('.fsx-card').forEach(c=>{
      c.classList.add('empty');
      c.querySelectorAll('.fsx-dot,.fsx-tag,.fsx-hc').forEach(e=>e.remove());
      const nm=c.querySelector('.fsx-nm'); if(nm) nm.textContent='';
      const mn=c.querySelector('.fsx-min'); if(mn) mn.textContent='';
      const dia=c.querySelector('.fsx-dia'); if(dia){ dia.innerHTML=bp; if(plain){ const g=dia.querySelectorAll('svg > g'); if(g[1]) g[1].remove(); const cc=dia.querySelector('svg > circle'); if(cc) cc.remove(); const r=dia.querySelector('svg > rect'); } }
      const tx=c.querySelector('.fsx-txt'); if(tx){ const one=c.classList.contains('one'), r='<div class="fsx-rule"></div>';
        tx.innerHTML='<div class="fsx-sec"><h5>훈련 방법</h5></div>'+r+r+r+'<div class="fsx-sec coach"><h5>☞ 코칭 포인트</h5></div>'+r+r+r+(one?'<div class="fsx-sec"><h5>메모</h5></div>'+r+r+r:''); }
    });
  };
  const bp=await fb.evaluate(()=>BLANK_PITCH);
  for(const plain of [false,true]) for(const per of [1,2,3,4]){
    const doc=await fb.evaluate(per=>buildFieldSheetDoc({title:'',date:'',time:'',md:'',drills:per===4?[]:Array.from({length:per},()=>({name:'',minutes:0,sets:1}))},{perPage:per}),per);
    await pdf('t'+(plain?'b':'a')+per+'-field',doc,'/studio/board.html',true,blankCards,{bp,plain});
  }
}finally{ for(const b of Object.values(browsers)) await b.close().catch(()=>{}); process.exit(0); }
