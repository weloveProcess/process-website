// 양식 모음용: 앱이 실제로 내는 문서를 그대로 PDF 로(임시 스크립트 — 커밋하지 않는다)
import path from 'node:path';
import fs from 'node:fs';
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
  await p2.setViewportSize({width:1123,height:794});
  const pdf=async(name,doc,base,land,fix,arg)=>{
    await p2.goto(origin+base+'?forms=1',{waitUntil:'commit'}).catch(()=>{});
    await p2.setContent(doc.replace('<head>','<head><base href="'+origin+base.replace(/[^/]*$/,'')+'">'),{waitUntil:'load'});
    await p2.evaluate(()=>document.fonts.ready); await p2.waitForTimeout(400);
    if(fix){ await p2.evaluate(fix,arg); await p2.waitForTimeout(150); }
    await p2.pdf({path:path.join(OUT,name+'.pdf'),format:'A4',landscape:land,printBackground:true,preferCSSPageSize:true});
    await p2.emulateMedia({media:'print'}); await p2.waitForTimeout(200);
    fs.writeFileSync(path.join(OUT,name+'.json'),JSON.stringify(await p2.evaluate(extract)));
    await p2.emulateMedia({media:null});
    console.log(name);
  };
  // 인쇄 배치의 요소를 재서 도형 목록으로: rect · line · ellipse · text (단위 px @96dpi, 쪽 왼쪽 위 기준)
  const extract=()=>{
    const PW=1122.52,PH=793.7,out=[],pages=[];
    const hex=c=>{const m=/rgba?\(([^)]+)\)/.exec(c||'');if(!m)return null;const v=m[1].split(/[,\s/]+/).filter(Boolean).map(Number),a=v.length>3?v[3]:1;if(a<=0.01)return null;return v.slice(0,3).map(x=>Math.round(x*a+255*(1-a))).map(x=>('0'+Math.max(0,Math.min(255,x)).toString(16)).slice(-2)).join('').toUpperCase();};
    const vis=el=>{for(let e=el;e&&e.nodeType===1;e=e.parentElement){const cs=getComputedStyle(e);if(cs.display==='none'||cs.visibility==='hidden'||+cs.opacity===0)return false;}return true;};
    const zoomOf=el=>{let z=1;for(let e=el;e&&e.nodeType===1;e=e.parentElement){const v=parseFloat(getComputedStyle(e).zoom);if(v&&v!==1)z*=v;}return z;};
    const add=o=>{const pg=Math.max(0,Math.floor((o.cy)/PH));o.y-=pg*PH;if(o.y2!=null)o.y2-=pg*PH;delete o.cy;(pages[pg]=pages[pg]||[]).push(o);};
    const walk=el=>{
      if(!vis(el))return;
      const tag=el.tagName.toLowerCase(); if(tag==='script'||tag==='style')return;
      if(tag==='svg'){ svg(el); return; }
      const cs=getComputedStyle(el),r=el.getBoundingClientRect(),z=zoomOf(el);
      if(r.width>0.5&&r.height>0.5){
        const bg=hex(cs.backgroundColor),B=['Top','Right','Bottom','Left'].map(s=>({w:parseFloat(cs['border'+s+'Width'])*z,c:hex(cs['border'+s+'Color']),st:cs['border'+s+'Style']})).map(b=>(b.w>0.05&&b.c&&b.st!=='none'&&b.st!=='hidden')?b:null);
        const same=B.every(b=>b&&b.w===B[0].w&&b.c===B[0].c&&b.st===B[0].st),rad=Math.min(parseFloat(cs.borderTopLeftRadius)*z||0,r.height/2,r.width/2);
        if(bg||same) add({t:'rect',x:r.left,y:r.top,cy:r.top+r.height/2,w:r.width,h:r.height,fill:bg,line:same?B[0].c:null,lw:same?B[0].w:0,dash:same&&B[0].st==='dashed'?'dash':same&&B[0].st==='dotted'?'sysDot':null,r:rad});
        // 줄 공책 무늬(repeating-linear-gradient to bottom): 줄마다 선 하나로
        const gm=/repeating-linear-gradient\(([^;]*?)\)(?:,|$)/.exec(cs.backgroundImage||'');
        if(gm&&!/deg/.test(gm[1])){ const cols=gm[1].match(/rgba?\([^)]*\)/g)||[],lens=gm[1].replace(/rgba?\([^)]*\)/g,'').match(/[\d.]+(px|mm)/g)||[],last=lens[lens.length-1],lc=hex(cols[cols.length-1]);
          const per=last?parseFloat(last)*(/mm/.test(last)?3.7795:1)*z:0;
          if(per>3&&lc) for(let yy=r.top+per-0.5;yy<r.bottom-0.2;yy+=per) add({t:'line',x:r.left,y:yy,x2:r.right,y2:yy,cy:yy,c:lc,lw:1*z}); }
        if(!same){ const L=[[r.left,r.top,r.right,r.top],[r.right,r.top,r.right,r.bottom],[r.left,r.bottom,r.right,r.bottom],[r.left,r.top,r.left,r.bottom]];
          B.forEach((b,i)=>{ if(b) add({t:'line',x:L[i][0],y:L[i][1],x2:L[i][2],y2:L[i][3],cy:(L[i][1]+L[i][3])/2,c:b.c,lw:b.w,dash:b.st==='dashed'?'dash':b.st==='dotted'?'sysDot':null}); }); }
      }
      for(const n of el.childNodes){
        if(n.nodeType===1) walk(n);
        else if(n.nodeType===3){ const s=n.nodeValue.replace(/\s+/g,' '); if(!s.trim())continue;
          const rg=document.createRange(); rg.selectNodeContents(n); const rs=[...rg.getClientRects()].filter(q=>q.width>0.3&&q.height>0.3); if(!rs.length)continue;
          const b=rg.getBoundingClientRect(),lines=new Set(rs.map(q=>Math.round(q.top))).size;
          add({t:'text',x:b.left,y:b.top,cy:b.top+b.height/2,w:b.width,h:b.height,s:s.trim(),fs:parseFloat(cs.fontSize)*z,b:(parseInt(cs.fontWeight)||400)>=600,c:hex(cs.color)||'111111',multi:lines>1,al:cs.textAlign,op:+cs.opacity}); }
      }
    };
    const svg=root=>{ root.querySelectorAll('rect,line,circle,ellipse').forEach(e=>{
        const cs=getComputedStyle(e),r=e.getBoundingClientRect(),m=e.getScreenCTM(),k=m?Math.sqrt(Math.abs(m.a*m.d-m.b*m.c)):1;
        const st=cs.stroke&&cs.stroke!=='none'?hex(cs.stroke):null,fl=cs.fill&&cs.fill!=='none'?hex(cs.fill):null,lw=(parseFloat(cs.strokeWidth)||0)*k,tg=e.tagName.toLowerCase();
        if(tg==='line'){ if(!st)return; const P=(x,y)=>({x:m.a*x+m.c*y+m.e,y:m.b*x+m.d*y+m.f}),a=P(+e.getAttribute('x1'),+e.getAttribute('y1')),b=P(+e.getAttribute('x2'),+e.getAttribute('y2')); add({t:'line',x:a.x,y:a.y,x2:b.x,y2:b.y,cy:(a.y+b.y)/2,c:st,lw}); }
        else { const half=st?lw/2:0; if(!st&&!fl)return; add({t:tg==='rect'?'rect':'ellipse',x:r.left+half,y:r.top+half,cy:r.top+r.height/2,w:r.width-half*2,h:r.height-half*2,fill:fl,line:st,lw,r:0,svg:1}); } }); };
    walk(document.body);
    return pages;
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
