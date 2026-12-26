// Pure calculations shared by the checklist, recovery clock and budget.
// Times are UTC milliseconds. An event's end includes its entire last minute.
(() => {
  'use strict';
  const DAY=86400000, OFFSET=14400000, MIN=60000;
  const day=t=>Math.floor((t+OFFSET)/DAY);
  const reset=n=>n*DAY-OFFSET;
  const monday=d=>d-(d+3)%7;
  const startOf=e=>e.afterUpdate||e.dateOnly ? Math.floor((e.start+2*OFFSET)/DAY) : day(e.start);
  const clamp=(n,hi)=>Math.max(0,Math.min(hi,n));
  function periods(t,end,claimed=false){
    return t>end?0:Math.max(0,day(end)-day(t)+1-Number(claimed));
  }
  function progress(e,log,t){
    const d=day(t),through=Math.min(day(e.end),d);
    const max=t<e.start?0:clamp(through-startOf(e)+1,e.days);
    const count=Number.isInteger(log?.count)?clamp(log.count,max):0;
    const today=count>0&&log?.last===d;
    const left=e.days-count;
    const slots=periods(Math.max(t,reset(startOf(e)),e.start),e.end,today);
    // At 03:59 on the last calendar date the previous game day is still open.
    return {count,today,left,slots,max,lastStart:left?day(e.end)-left+1:null};
  }
  function attendance(events,logs,t,deadline){
    let stars=0,tickets=0;
    for(const e of events){
      if(!e.days||!Array.isArray(e.gifts))continue;
      const from=Math.max(t,e.start,reset(startOf(e)));
      const stop=Math.min(deadline,e.end);
      if(from>stop)continue;
      const p=progress(e,logs?.[e.id],t);
      const steps=Math.min(p.left,periods(from,stop,p.today));
      for(const gift of e.gifts.slice(p.count,p.count+steps)){
        stars+=gift.stars||0;
        tickets+=gift.tickets||0;
      }
    }
    return {stars,tickets};
  }
  // Do not convert excess tickets from one banner into credit for another.
  function budget({mode,stars,flame,forge,heroPity,weaponPity,guarantee,extra=0,bonus=0}){
    const hero=mode==='weapon'?0:(guarantee?80:160)-heroPity;
    const weapon=mode==='hero'?0:80-weaponPity;
    const need=hero+weapon;
    function state(funds,heroTickets){
      const used=Math.min(hero,heroTickets)+Math.min(weapon,forge);
      const pulls=used+Math.floor(funds/160);
      return {pulls,deficit:Math.max(0,(need-used)*160-funds),used};
    }
    return {hero,weapon,need,now:state(stars,flame),future:state(stars+extra,flame+bonus)};
  }
  // Earliest game day funded by dated rewards only. No assumed arrival date for manual extras.
  function readyDay(target,events,logs,t,end,{daily=false,claimed=false,login=false}={}){
    if(t>end)return null;
    if(!budget(target).now.deficit)return day(t);
    function covered(d){
      const by=Math.min(end,reset(d+1)-1);
      const gifts=login?attendance(events,logs,t,by):{stars:0,tickets:0};
      const extra=(daily?periods(t,by,claimed)*60:0)+gifts.stars;
      return !budget({...target,extra,bonus:gifts.tickets}).future.deficit;
    }
    let first=day(t),last=day(end);
    if(!covered(last))return null;
    while(first<last){
      const mid=Math.floor((first+last)/2);
      if(covered(mid))last=mid;
      else first=mid+1;
    }
    return first;
  }
  const STEP=6*MIN, OVER=12*MIN;
  function validPlate(s){
    return !!s&&Number.isInteger(s.value)&&s.value>=0&&s.value<=99999&&
      Number.isInteger(s.bank)&&s.bank>=0&&s.bank<=480&&Number.isSafeInteger(s.at)&&s.at>0&&s.at<8.63e15&&
      (s.saved===undefined||(Number.isSafeInteger(s.saved)&&s.saved>0&&s.saved<8.63e15));
  }
  function plate(s,t){
    const gap=Math.max(0,240-s.value),delta=Math.max(0,t-s.at);
    const value=s.value+Math.min(gap,Math.floor(delta/STEP));
    const cap=s.at+gap*STEP,overflow=Math.max(0,t-cap);
    const bank=s.bank+Math.min(480-s.bank,Math.floor(overflow/OVER));
    const full=cap+(480-s.bank)*OVER;
    // Keep any partial interval when the user records two spends in a row.
    const at=value<240?s.at+Math.floor(delta/STEP)*STEP:
      bank<480?cap+Math.floor(overflow/OVER)*OVER:t;
    return {value,bank,cap,full,at};
  }
  function adjust(s,t,n,convert=false){
    const p=plate(s,t),value=p.value+n,bank=p.bank-(convert?n:0);
    const at=(value>=240)!==(p.value>=240)||s.at>t?t:p.at;
    const updated={value,bank,at};
    return validPlate(updated)?updated:null;
  }
  const api=Object.freeze({DAY,day,reset,monday,periods,startOf,progress,attendance,budget,readyDay,validPlate,plate,adjust});
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else window.TideMath=api;
})();
