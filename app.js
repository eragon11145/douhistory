"use strict";
const D=window.DOU, E=D.events, P=D.players;
const $=(s,el=document)=>el.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const slug=s=>s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const GENS={'BW DOU':'Gen 5 (BW)','XY DOU':'Gen 6 (XY)','SM DOU':'Gen 7 (SM)','SS DOU':'Gen 8 (SS)','SV DOU':'Gen 9 (SV)'};
const pn=id=>P[id]?P[id][0]:'Unknown';
const plink=id=>`<a href="#p-${id}">${esc(pn(id))}</a>`;
const elink=i=>`<a href="#t-${slug(E[i].n)}">${esc(E[i].n)}</a>`;
const pct=(w,l)=>w+l?(100*w/(w+l)).toFixed(1)+'%':'–';
const sum=(a,f)=>a.reduce((s,x)=>s+f(x),0);
const fmtDate=d=>d?new Date(d+'T12:00:00').toLocaleDateString('en-US',{year:'numeric',month:'short',day:'numeric'}):'';

/* ---------- entries ---------- */
const ALL=[];
D.indiv.forEach(([e,p,place,w,l,c])=>ALL.push({e,p,place,w,l,champ:!!c&&w+l>0,team:null,price:0,tiers:E[e].t}));
D.team.forEach(([e,p,team,price,tiers,w,l,place,c])=>ALL.push({e,p,place,w,l,champ:!!c&&w+l>0,team,price,tiers}));
const byPlayer={},byEvent=E.map(()=>[]);
ALL.forEach(x=>{(byPlayer[x.p]??=[]).push(x);byEvent[x.e].push(x)});
const played=E.map((_,i)=>i).filter(i=>byEvent[i].length||D.standings[i]).sort((a,b)=>E[b].d.localeCompare(E[a].d)||b-a);
const YEARS=[...new Set(played.map(i=>E[i].y))].sort((a,b)=>b-a);
const SERIES=[...new Set(played.map(i=>E[i].c))].sort();
const bySlug=Object.fromEntries(E.map((e,i)=>[slug(e.n),i]));
const champions=i=>{
  if(E[i].k==='i') return byEvent[i].filter(x=>x.champ).map(x=>plink(x.p)).join(', ');
  const s=(D.standings[i]||[]).find(s=>s.place===1);
  if(s) return esc(s.team);
  return esc([...new Set(byEvent[i].filter(x=>x.champ).map(x=>x.team))].join(', '));
};
const filtered=(tier,year)=>ALL.filter(x=>(!tier||x.tiers.split(' / ').includes(tier))&&(!year||E[x.e].y==year));

function stats(list){
  const played=list.filter(x=>x.w+x.l>0), ind=played.filter(x=>x.team===null), tm=played.filter(x=>x.team!==null);
  const o={w:sum(list,x=>x.w),l:sum(list,x=>x.l),tours:played.length,titles:played.filter(x=>x.champ).length,
    iw:sum(list.filter(x=>x.team===null),x=>x.w),il:sum(list.filter(x=>x.team===null),x=>x.l),itours:ind.length,
    ititles:ind.filter(x=>x.champ).length,finals:ind.filter(x=>x.place&&x.place<=2).length,
    avg:ind.length?sum(ind,x=>x.place)/ind.length:null,best:ind.length?Math.min(...ind.map(x=>x.place)):null,
    tw:sum(list.filter(x=>x.team!==null),x=>x.w),tl:sum(list.filter(x=>x.team!==null),x=>x.l),ttours:tm.length,ttitles:tm.filter(x=>x.champ).length};
  const priced=list.filter(x=>x.price>0);
  o.price=priced.length?Math.round(sum(priced,x=>x.price)/priced.length):null;
  o.maxPrice=priced.length?Math.max(...priced.map(x=>x.price)):null;
  o.sets=o.w+o.l;o.pm=o.w-o.l;o.rate=o.sets?o.w/o.sets:0;
  return o;
}
function aggregate(list){
  const g={};list.forEach(x=>(g[x.p]??=[]).push(x));
  return Object.entries(g).map(([id,l])=>({id,name:pn(id),...stats(l)}));
}

/* ---------- sortable table ---------- */
let tables=[];
function table(cols,rows,opt={}){
  const id=tables.length;
  tables.push({cols,rows,sort:opt.sort??null,dir:opt.dir??-1,limit:opt.limit??100,rowClass:opt.rowClass});
  return `<div id="tb${id}">${drawTable(id)}</div>`;
}
function drawTable(id){
  const t=tables[id];let rows=t.rows;
  if(t.sort!==null){const k=t.cols[t.sort].key;rows=[...rows].sort((a,b)=>{const x=k(a),y=k(b);
    if(x==null)return 1;if(y==null)return -1;return (typeof x==='string'?x.localeCompare(y):x-y)*t.dir});}
  if(!rows.length) return '<p class="sub">No results match these filters.</p>';
  const head=t.cols.map((c,i)=>`<th class="${c.num?'num':''}" ${t.sort===i?`aria-sort="${t.dir<0?'descending':'ascending'}"`:''}>${c.key?`<button data-t="${id}" data-c="${i}">${c.label}</button>`:c.label}</th>`).join('');
  const body=rows.slice(0,t.limit).map((r,n)=>`<tr class="${t.rowClass?t.rowClass(r):''}">${t.cols.map(c=>`<td class="${c.num?'num':''} ${c.cls||''}">${c.html?c.html(r,n):esc(c.key(r)??'–')}</td>`).join('')}</tr>`).join('');
  return `<div class="scroll"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>${rows.length>t.limit?`<button class="more" data-more="${id}">Show more (${rows.length-t.limit} left)</button>`:''}`;
}
const col=(label,key,html,num)=>({label,key,html,num});
const ncol=(label,f,html)=>({label,key:f,html,num:true});
const playerCols=[
  col('#',null,(r,n)=>n+1,true),
  col('Player',r=>r.name,r=>plink(r.id)),
  ncol('Titles',r=>r.titles,r=>r.titles?`<span class="gold">${r.titles}</span>`:'0'),
  ncol('W',r=>r.w),ncol('L',r=>r.l),ncol('Win%',r=>r.sets?r.rate:null,r=>pct(r.w,r.l)),ncol('+/−',r=>r.pm),ncol('Tours',r=>r.tours),
  ncol('Indiv W–L',r=>r.iw,r=>`${r.iw}–${r.il}`),ncol('Avg. finish',r=>r.avg,r=>r.avg?r.avg.toFixed(1):'–'),
  ncol('Team W–L',r=>r.tw,r=>`${r.tw}–${r.tl}`),ncol('Avg. price',r=>r.price,r=>r.price?r.price.toLocaleString('en-US'):'–')];

/* ---------- filters (kept per page while you browse) ---------- */
const F={};
const state=(page,init)=>F[page]??={...init};
function sel(page,key,label,opts){
  return `<label>${label}<select data-f="${page}" data-k="${key}" id="f-${page}-${key}">${opts.map(([v,t])=>`<option value="${esc(v)}" ${String(F[page][key])===String(v)?'selected':''}>${esc(t)}</option>`).join('')}</select></label>`;
}
const tierOpts=[['','All tiers'],...Object.entries(GENS).reverse()];
const yearOpts=[['','All years'],...YEARS.map(y=>[y,y])];
const minOpts=[1,10,25,50,100].map(n=>[n,n]);

/* ---------- pages ---------- */
const pages={};
pages.home=()=>{
  const recent=played.filter(i=>champions(i)).slice(0,8);
  const top=aggregate(ALL).sort((a,b)=>b.titles-a.titles||b.w-a.w).slice(0,10);
  const wins=aggregate(ALL).sort((a,b)=>b.w-a.w).slice(0,10);
  return `<h1>The record of Smogon Doubles OU</h1>
  <p class="sub">${played.length} tournaments and ${Object.keys(byPlayer).length.toLocaleString('en-US')} players, from ${YEARS.at(-1)} to ${YEARS[0]}. Search a player or tournament above.</p>
  <div class="fact"><p id="fact">${fact()}</p><button id="again">Another fact</button></div>
  <h2>Latest champions</h2>
  <div class="board">${recent.map(i=>`<div><small>${elink(i)}</small><b>${champions(i)}</b><small>${fmtDate(E[i].d)}</small></div>`).join('')}</div>
  <div class="grid" style="margin-top:32px">
   <section><h2>Most titles</h2>${table([playerCols[0],playerCols[1],ncol('Titles',r=>r.titles),ncol('Set wins',r=>r.w)],top)}</section>
   <section><h2>Most set wins</h2>${table([playerCols[0],playerCols[1],ncol('Wins',r=>r.w),ncol('Win%',r=>r.rate,r=>pct(r.w,r.l))],wins)}</section>
  </div>`;
};
function fact(){
  const champs=ALL.filter(x=>x.champ&&x.team===null), x=champs[Math.floor(Math.random()*champs.length)];
  return `${plink(x.p)} won ${elink(x.e)} (${E[x.e].y}) with a ${x.w}–${x.l} record.`;
}

pages.tournaments=()=>{
  const f=state('ev',{series:'',year:'',kind:''});
  const rows=played.filter(i=>(!f.series||E[i].c===f.series)&&(!f.year||E[i].y==f.year)&&(!f.kind||E[i].k===f.kind));
  return `<h1>Tournaments</h1><p class="sub">Every recorded event, newest first.</p>
  <div class="filters">${sel('ev','series','Series',[['','All series'],...SERIES.map(s=>[s,s])])}${sel('ev','year','Season',yearOpts)}${sel('ev','kind','Format',[['','All'],['i','Individual'],['t','Team']])}</div>
  ${table([ncol('Season',i=>E[i].y),col('Tournament',i=>E[i].n,elink),col('Tier',i=>E[i].t,i=>esc(E[i].t||'Mixed')),
    col('Champion',null,i=>champions(i)||'–'),ncol('Players',i=>byEvent[i].length||null),col('Started',i=>E[i].d,i=>fmtDate(E[i].d))],rows,{limit:200})}`;
};

pages.tournament=i=>{
  const e=E[i], list=byEvent[i], st=D.standings[i];
  const series=played.filter(j=>E[j].c===e.c).reverse(), k=series.indexOf(i);
  let h=`<h1>${esc(e.n)}</h1><p class="sub">${[e.k==='t'?'Team tournament':'Individual tournament',e.t,fmtDate(e.d),`<a href="#season-${e.y}">${e.y} season</a>`].filter(Boolean).join(', ')}.
  ${e.u?` <a href="${esc(e.u)}" target="_blank" rel="noopener">Smogon forum</a>`:''}</p>
  <p>${k>0?`Previous: ${elink(series[k-1])}`:''} ${k>=0&&k<series.length-1?` &nbsp; Next: ${elink(series[k+1])}`:''}</p>`;
  if(champions(i)) h+=`<div class="board"><div><small>Champion</small><b class="gold">${champions(i)}</b></div></div>`;
  if(e.k==='t'){
    if(st) h+='<h2>Standings</h2>'+table([ncol('Finish',s=>s.place,s=>s.place||'–'),col('Team',s=>s.team),
      col('Managers',null,s=>s.mgr.map(plink).join(', ')||'–'),ncol('Seed',s=>s.rank||null),col('Regular season',null,s=>esc(s.rec||'–'))],
      st,{sort:0,dir:1,rowClass:s=>s.place===1?'champ':''});
    if(list.length) h+='<h2>Player records</h2>'+table([col('Player',x=>pn(x.p),x=>plink(x.p)),col('Team',x=>x.team),ncol('W',x=>x.w),ncol('L',x=>x.l),
      ncol('Price',x=>x.price||null,x=>x.price?x.price.toLocaleString('en-US'):'–'),col('Tiers',x=>x.tiers)],list,{sort:2,limit:300,rowClass:x=>x.champ?'champ':''});
  } else {
    const n={};list.forEach(x=>n[x.place]=(n[x.place]||0)+1);
    h+='<h2>Placements</h2>'+table([ncol('Place',x=>x.place,x=>(n[x.place]>1?'T':'')+x.place),col('Player',x=>pn(x.p),x=>plink(x.p)),
      ncol('W',x=>x.w),ncol('L',x=>x.l)],list,{sort:0,dir:1,rowClass:x=>x.champ?'champ':''});
  }
  return h;
};

pages.seasons=()=>`<h1>Seasons</h1><p class="sub">Each calendar year of the circuit and its team tournaments.</p>
  <div class="board" style="margin-top:18px">${YEARS.map(y=>{const ev=played.filter(i=>E[i].y===y);
    const lead=aggregate(filtered('',y)).sort((a,b)=>b.w-a.w)[0];
    return `<div><b><a href="#season-${y}">${y}</a></b><small>${ev.length} tournaments</small>${lead?`<small>Most set wins: ${plink(lead.id)} (${lead.w})</small>`:''}</div>`}).join('')}</div>`;
pages.season=y=>{
  const ev=played.filter(i=>E[i].y===y);
  return `<h1>${y} season</h1><h2>Champions</h2>
  <div class="board">${ev.map(i=>`<div><small>${elink(i)}</small><b>${champions(i)||'–'}</b></div>`).join('')}</div>
  <h2>Season leaders</h2>${table(playerCols,aggregate(filtered('',y)),{sort:3,limit:50})}`;
};

pages.players=()=>{
  const f=state('pl',{tier:'',year:'',min:1});
  const rows=aggregate(filtered(f.tier,f.year)).filter(r=>r.sets>=f.min);
  return `<h1>Players</h1><p class="sub">Select a column heading to sort. ${rows.length.toLocaleString('en-US')} players match.</p>
  <div class="filters">${sel('pl','tier','Tier',tierOpts)}${sel('pl','year','Season',yearOpts)}${sel('pl','min','Minimum sets',minOpts)}</div>
  ${table(playerCols,rows,{sort:2})}`;
};

pages.player=id=>{
  const list=[...byPlayer[id]||[]].sort((a,b)=>E[b.e].d.localeCompare(E[a.e].d)), s=stats(list), [name,al]=P[id];
  const tiles=[['Titles',s.titles,`${s.ititles} individual, ${s.ttitles} team`],['Set record',`${s.w}–${s.l}`,pct(s.w,s.l)+' win rate'],
    ['Tournaments',s.tours,`${s.itours} individual, ${s.ttours} team`],['Best finish',s.best??'–',s.avg?`Average ${s.avg.toFixed(1)}`:'Individual events'],
    ['Finals',s.finals,'Individual events'],['Top auction price',s.maxPrice?s.maxPrice.toLocaleString('en-US'):'–',s.price?`Average ${s.price.toLocaleString('en-US')}`:'Team tournaments']];
  const group=f=>{const g={};list.forEach(x=>f(x).forEach(k=>(g[k]??=[]).push(x)));return Object.entries(g).map(([k,l])=>({k,...stats(l)}))};
  const gcols=label=>[col(label,r=>r.k),ncol('Titles',r=>r.titles),ncol('W',r=>r.w),ncol('L',r=>r.l),ncol('Win%',r=>r.rate,r=>pct(r.w,r.l)),ncol('Tours',r=>r.tours)];
  const titles=list.filter(x=>x.champ);
  return `<h1>${esc(name)}</h1><p class="sub"><a href="https://www.smogon.com/forums/members/${id}/" target="_blank" rel="noopener">Smogon profile</a> &nbsp; <a href="#compare-${id}">Compare with another player</a></p>
  ${al.length?`<details><summary>Other names (${al.length})</summary>${al.map(esc).join(', ')}</details>`:''}
  <div class="board" style="margin-top:18px">${tiles.map(([a,b,c])=>`<div><small>${a}</small><b>${b}</b><small>${c}</small></div>`).join('')}</div>
  ${titles.length?`<h2>Titles</h2><div class="board">${titles.map(x=>`<div><b class="gold">${elink(x.e)}</b><small>${x.team!==null?esc(x.team):x.w+'–'+x.l}</small></div>`).join('')}</div>`:''}
  <div class="grid" style="margin-top:32px"><section><h2>By season</h2>${table(gcols('Season'),group(x=>[E[x.e].y]),{sort:0})}</section>
  <section><h2>By tier</h2>${table(gcols('Tier'),group(x=>x.tiers.split(' / ').filter(t=>GENS[t])),{sort:2})}</section></div>
  <h2>Tournament history</h2>${table([ncol('Season',x=>E[x.e].y),col('Tournament',x=>E[x.e].n,x=>elink(x.e)),col('Team',x=>x.team,x=>x.team===null?'–':esc(x.team)),
    ncol('Finish',x=>x.place||null),ncol('W',x=>x.w),ncol('L',x=>x.l),col('Tier',x=>x.tiers),ncol('Price',x=>x.price||null,x=>x.price?x.price.toLocaleString('en-US'):'–')],
    list,{limit:400,rowClass:x=>x.champ?'champ':''})}`;
};

pages.records=()=>{
  const f=state('rc',{tier:''});
  const list=filtered(f.tier,''), agg=aggregate(list);
  const board=(title,rows,val,fmt=val,extra)=>`<section><h3>${title}</h3>${table([col('#',null,(r,n)=>n+1,true),col('Player',null,r=>plink(r.id||r.p)),
    ...(extra?[col('Where',null,extra)]:[]),col('',null,fmt,true)],rows.filter(r=>val(r)>0).sort((a,b)=>val(b)-val(a)).slice(0,10))}</section>`;
  const seasons={};list.filter(x=>x.champ).forEach(x=>{const k=x.p+'|'+E[x.e].y;(seasons[k]??={p:x.p,y:E[x.e].y,n:0}).n++});
  const streak=agg.map(a=>{const ys=[...new Set(list.filter(x=>x.p===a.id&&x.champ).map(x=>E[x.e].y))].sort();
    let best=0,run=0,prev=0;ys.forEach(y=>{run=y===prev+1?run+1:1;prev=y;best=Math.max(best,run)});return{id:a.id,n:best}});
  const earned={};list.forEach(x=>earned[x.p]=(earned[x.p]||0)+x.price);
  const money=n=>n.toLocaleString('en-US');
  const ev=x=>`${elink(x.e)}`;
  return `<h1>Records</h1><p class="sub">All-time leaderboards. Entries with no sets played do not count towards titles or tournaments entered.</p>
  <div class="filters">${sel('rc','tier','Tier',tierOpts)}</div>
  <h2>Titles and finals</h2><div class="grid">
  ${board('Most titles',agg,r=>r.titles)}${board('Most individual titles',agg,r=>r.ititles)}${board('Most team titles',agg,r=>r.ttitles)}
  ${board('Most individual finals',agg,r=>r.finals)}${board('Most titles in one season',Object.values(seasons),r=>r.n,r=>r.n,r=>`<a href="#season-${r.y}">${r.y}</a>`)}
  ${board('Consecutive seasons with a title',streak,r=>r.n)}</div>
  <h2>Sets</h2><div class="grid">
  ${board('Most set wins',agg,r=>r.w)}${board('Best win rate (50+ sets)',agg.filter(r=>r.sets>=50),r=>r.rate,r=>pct(r.w,r.l))}${board('Best win minus loss',agg,r=>r.pm,r=>'+'+r.pm)}
  ${board('Most tournaments entered',agg,r=>r.tours)}
  ${board('Longest unbeaten title runs',list.filter(x=>x.champ&&x.team===null&&!x.l),r=>r.w,r=>`${r.w}–0`,ev)}</div>
  <h2>Auctions</h2><div class="grid">
  ${board('Highest price paid',list.filter(x=>x.price),r=>r.price,r=>money(r.price),ev)}
  ${board('Career auction total',Object.entries(earned).map(([id,n])=>({id,n})),r=>r.n,r=>money(r.n))}</div>`;
};

pages.compare=(a,b)=>{
  const opts=Object.keys(byPlayer).map(id=>`<option value="${esc(pn(id))}">`).join('');
  let h=`<h1>Compare players</h1><p class="sub">Career totals and the individual events both players entered.</p>
  <datalist id="names">${opts}</datalist><div class="filters">${[a,b].map((id,i)=>`<label>Player ${i+1}<input list="names" id="cmp${i}" data-cmp="${i}" value="${id?esc(pn(id)):''}" placeholder="Type a name"></label>`).join('')}</div>`;
  if(!a||!b) return h;
  const A=stats(byPlayer[a]),B=stats(byPlayer[b]);
  const rows=[['Titles','titles'],['Individual titles','ititles'],['Team titles','ttitles'],['Set wins','w'],['Set losses','l'],['Tournaments','tours'],['Finals','finals']]
    .map(([l,k])=>[l,A[k],B[k]]);rows.push(['Win rate',pct(A.w,A.l),pct(B.w,B.l)],['Top auction price',A.maxPrice??'–',B.maxPrice??'–']);
  h+=table([col('',null,r=>r[0]),col(esc(pn(a)),null,r=>r[1],true),col(esc(pn(b)),null,r=>r[2],true)],rows);
  const mine=Object.fromEntries(byPlayer[a].filter(x=>x.team===null).map(x=>[x.e,x]));
  const both=byPlayer[b].filter(x=>x.team===null&&mine[x.e]).map(y=>({e:y.e,x:mine[y.e],y})).sort((p,q)=>E[q.e].d.localeCompare(E[p.e].d));
  const up=both.filter(r=>r.x.place<r.y.place).length, down=both.filter(r=>r.y.place<r.x.place).length;
  const res=x=>`${x.place} (${x.w}–${x.l})`;
  h+=`<h2>Shared events: ${both.length}</h2><p class="sub">${esc(pn(a))} finished higher ${up} times, ${esc(pn(b))} ${down} times. The sheet has no set-by-set data, so this is not a head-to-head record.</p>`;
  return h+table([col('Tournament',null,r=>elink(r.e)),col(esc(pn(a)),null,r=>res(r.x),true),col(esc(pn(b)),null,r=>res(r.y),true)],both);
};

/* ---------- routing ---------- */
function render(keepScroll){
  tables=[];
  const [page,...rest]=location.hash.slice(1).split('-'), arg=rest.join('-');
  let h,nav=page;
  if(page==='p'&&P[arg]&&byPlayer[arg]){h=pages.player(arg);nav='players'}
  else if(page==='t'&&arg in bySlug){h=pages.tournament(bySlug[arg]);nav='tournaments'}
  else if(page==='season'&&YEARS.includes(+arg)){h=pages.season(+arg);nav='seasons'}
  else if(page==='compare') h=pages.compare(...[0,1].map(i=>byPlayer[rest[i]]?rest[i]:''));
  else if(['tournaments','seasons','players','records'].includes(page)) h=pages[page]();
  else{h=pages.home();nav='home'}
  $('#main').innerHTML=h;
  document.querySelectorAll('nav a').forEach(a=>a.hash==='#'+nav?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  if(!keepScroll) scrollTo(0,0);
}
addEventListener('hashchange',()=>{closeHits();render()});
document.addEventListener('click',e=>{
  const s=e.target.closest('[data-c]'),m=e.target.closest('[data-more]');
  if(s){const t=tables[s.dataset.t],c=+s.dataset.c;t.dir=t.sort===c?-t.dir:(typeof t.cols[c].key(t.rows[0])==='string'?1:-1);t.sort=c;$('#tb'+s.dataset.t).innerHTML=drawTable(+s.dataset.t)}
  if(m){tables[m.dataset.more].limit+=200;$('#tb'+m.dataset.more).innerHTML=drawTable(+m.dataset.more)}
  if(e.target.id==='again') $('#fact').innerHTML=fact();
  if(!e.target.closest('.search')) closeHits();
});
document.addEventListener('change',e=>{
  const d=e.target.dataset;
  if(d.f){F[d.f][d.k]=e.target.value;render(true);$('#'+e.target.id)?.focus()}
  if(d.cmp!==undefined){
    const ids=[0,1].map(i=>{const v=$('#cmp'+i).value.trim().toLowerCase();return Object.keys(byPlayer).find(id=>pn(id).toLowerCase()===v)||''});
    const next=`compare-${ids[0]||'x'}-${ids[1]||'x'}`;
    if(location.hash!=='#'+next) location.hash=next;
  }
});

/* ---------- search ---------- */
const INDEX=[...Object.keys(byPlayer).map(id=>({label:pn(id),kind:'Player',href:'#p-'+id,keys:[pn(id),...P[id][1]].map(s=>s.toLowerCase()),w:byPlayer[id].length})),
  ...played.map(i=>({label:E[i].n,kind:'Tournament',href:'#t-'+slug(E[i].n),keys:[E[i].n.toLowerCase()],w:50}))];
const q=$('#q'),hits=$('#hits');let on=0;
function closeHits(){hits.hidden=true}
q.addEventListener('input',()=>{
  const v=q.value.trim().toLowerCase();if(!v){closeHits();return}
  const res=INDEX.map(x=>{const r=x.keys[0]===v?0:x.keys[0].startsWith(v)?1:x.keys[0].includes(v)?2:x.keys.some(k=>k.includes(v))?3:9;return{x,r}})
    .filter(o=>o.r<9).sort((a,b)=>a.r-b.r||b.x.w-a.x.w).slice(0,10);
  on=0;hits.innerHTML=res.map((o,i)=>`<a href="${o.x.href}" class="${i?'':'on'}">${esc(o.x.label)}<small>${o.x.kind}</small></a>`).join('')||'<a>No matches</a>';
  hits.hidden=false;
});
q.addEventListener('keydown',e=>{
  const a=[...hits.querySelectorAll('a[href]')];
  if(e.key==='Escape') closeHits();
  if(!a.length||hits.hidden) return;
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();on=(on+(e.key==='ArrowDown'?1:-1)+a.length)%a.length;a.forEach((x,i)=>x.classList.toggle('on',i===on))}
  if(e.key==='Enter'){location.hash=a[on].hash;q.value='';closeHits();q.blur()}
});
hits.addEventListener('click',()=>{q.value='';closeHits()});
$('#built').textContent=D.built;
render();
