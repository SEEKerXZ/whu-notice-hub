// node tests/wuwa_checks.js — no browser, packages, networking or live account.
'use strict';
function checkCalendar(M,data) {
  let count=0;
  function eq(a,b,n){
    if(JSON.stringify(a)!==JSON.stringify(b))throw Error(n+': '+JSON.stringify(a)+' != '+JSON.stringify(b));
    count++;
  }
  const cn=day=>Date.parse(day.replace(' ','T')+':00+08:00');
  const events=data.events.map(e=>({...e,afterUpdate:e.from==='update',
    start:cn(e.from==='update'?data.date+' 00:00':e.from),end:e.until?cn(e.until)+59999:null}));
  const event=id=>events.find(e=>e.id===id);
  const a=event('v4-login'),b=event('v4-shell'),one=event('v4-phase1'),two=event('v4-phase2');
  const base=cn('2026-12-27 04:00');
  eq(M.day(base-1)+1,M.day(base),'04:00');
  eq(M.monday(M.day(base))+7,M.monday(M.day(base+M.DAY)),'Monday reset');
  eq(M.monday(M.day(base)),M.monday(M.day(base+M.DAY-1)),'Sunday before 04:00');
  eq(M.periods(base,one.end),19,'daily until January 14');
  eq(M.periods(base,one.end,true),18,'skip claimed reward');
  eq(M.periods(base,two.end),37,'daily until February 1');
  eq(M.periods(cn('2027-01-14 04:00')-1,one.end,true),1,'before last reset');
  eq(M.periods(one.end,one.end),1,'last ms');
  eq(M.periods(one.end+1,one.end),0,'expired');
  eq(M.periods(b.end+1,b.end),0,'03:59 cutoff');
  eq(M.progress(a,null,base).max,6,'update day excludes 00:00-04:00');
  eq(M.progress(b,null,one.end).max,0,'late signin locked');
  eq(M.progress(b,null,b.start).max,1,'late signin opens');
  eq(M.progress(a,null,base).lastStart,M.day(cn('2027-01-25 04:00')),'last start day');
  eq(M.progress(a,null,cn('2027-01-26 04:00')).slots,6,'cannot finish');
  eq(M.progress(a,{count:2,last:M.day(base)},base).slots,M.periods(base,a.end)-1,'no duplicate day');
  eq(M.attendance(events,{},base,one.end),{stars:0,tickets:5},'future banner cannot fund first');
  eq(M.attendance(events,{},base,two.end),{stars:800,tickets:5},'two separate rewards');
  eq(M.attendance(events,{[a.id]:{count:4,last:M.day(base)}},base,one.end),{stars:0,tickets:3},'exclude claimed');
  eq(M.attendance(events,{},one.end+1,one.end),{stars:0,tickets:0},'past');
  eq(M.attendance(events,{},b.end,b.end),{stars:200,tickets:0},'last chance');
  const opts={mode:'both',heroPity:79,weaponPity:79,stars:159,flame:2,forge:0,guarantee:true};
  eq(M.budget(opts).now.deficit,1,'character tickets never fund weapons');
  eq(M.budget({...opts,mode:'hero',flame:0}).now.deficit,1,'one star short');
  eq(M.budget({...opts,extra:1}).future.deficit,0,'enough after one more star');
  eq(M.budget({...opts,flame:0,forge:2}).now.deficit,1,'weapon tickets never fund characters');
  eq(M.budget({...opts,mode:'weapon',flame:99,bonus:5}).future.deficit,1,'spare hero tickets');
  eq(M.budget({...opts,guarantee:false,heroPity:0,weaponPity:0}).need,240,'both guarantees');
  const estimate=(goal,flags,end=one.end,t=base)=>M.readyDay(goal,events,{},t,end,flags);
  const initial=M.day(base);
  eq(estimate(opts,{daily:true}),initial,'first daily by cutoff');
  eq(estimate(opts,{daily:true,claimed:true}),initial+1,'today already claimed');
  eq(estimate({...opts,extra:999},{login:true}),null,'no undated credit, excess tickets ignored');
  eq(estimate({...opts,stars:0,mode:'hero',flame:0},{login:true}),initial+2,'third login day');
  eq(estimate({...opts,stars:0,mode:'weapon'},{login:true},two.end),M.day(b.start),'weapon waits for second login');
  eq(estimate({...opts,stars:0},{daily:true}),initial+2,'daily cost rounded up');
  eq(estimate({...opts,stars:0},{daily:true},base+2*M.DAY-1),null,'too early to fund');
  eq(estimate(opts,{daily:true,claimed:true},one.end,one.end),null,'no duplicate final day');
  eq(estimate(opts,{daily:true},one.end,one.end+1),null,'expired before planning');
  eq(estimate({...opts,stars:160},{}),initial,'funds on hand');
  const min=60000,p={value:239,bank:479,at:base};
  const at=(s,m)=>{const {value,bank}=M.plate(s,base+m*min);return [value,bank]};
  eq(at(p,6-1/min),[239,479],'partial point');
  eq(at(p,6),[240,479],'capped');
  eq(at(p,17),[240,479],'bank pending');
  eq(at(p,18),[240,480],'bank full');
  eq(at(p,5000),[240,480],'overflow limit');
  eq(at({...p,value:298},12),[298,480],'manual above cap');
  eq(at({...p,value:0},1440),[240,479],'one full day');
  eq(at(M.adjust(p,base+5*min,-60),6),[180,479],'deduction keeps elapsed minutes');
  eq(at(M.adjust(p,base+8*min,-40),13),[200,479],'switch to normal');
  eq(at(M.adjust(p,base+8*min,-40),14),[201,479],'new interval when leaving cap');
  eq(M.adjust(p,base,-300),null,'no negative');
  eq(M.validPlate({value:8,bank:481,at:base}),false,'malformed overflow');
  eq(M.validPlate({...p,saved:'broken'}),false,'malformed update timestamp');
  eq(M.validPlate({...p,saved:base}),true,'valid update timestamp');
  for(const v of [0,1,40,180,239,240,275]){
    const s={value:v,bank:0,at:base};
    const cap=base+Math.max(0,240-v)*6*min;
    const full=cap+480*12*min;
    eq(M.plate(s,base).cap,cap,'cap deadline '+v);
    eq(M.plate(s,full-1).bank,479,'last second '+v);
    eq(M.plate(s,full).bank,480,'overflow deadline '+v);
  }
  return count;
}
if(typeof require!=='undefined')console.log(checkCalendar(require('../app/static/wuwa-core.js'),require('../config/wuwa.json'))+' calendar checks passed');
