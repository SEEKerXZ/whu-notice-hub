// Run with node tests/motion_checks.js. No browser, network or packages needed.
'use strict';
function checkMotion(source) {
  let count=0;
  function check(ok,title) {
    if(!ok)throw new Error('Motion check failed: '+title);
    count++;
  }
  const marker="const {createSpace}=await import(";
  if(!source.includes(marker))throw Error('Check the opening module stub');
  const body=source.slice(source.indexOf('(() => {')+8,source.lastIndexOf('})();'))
    .replace(/const \{createSpace\}=await import\([^;]*\);/,"const createSpace=()=>({render(){},resize(){},release(){}});")
    .replace(/\bscrollY\b/g,'window.scrollY');
  const get=new Function('window','document','matchMedia','performance','location',
    'requestAnimationFrame','cancelAnimationFrame','setTimeout','clearTimeout','ResizeObserver',
    body+'\nreturn {status:()=>({progress:scene.progress,enabled,destination,active}),startPull,movePull,endPull,onWheel,updatePage,clearReturnBrake};');
  function sample(initial=0,height=800,rate=60) {
    let clock=1000, seq=0;
    const frames=new Map(),timers=new Map(),elements=new Map();
    const nothing=()=>{};
    const win={scrollY:initial,visualViewport:{scale:1},addEventListener:nothing,removeEventListener:nothing,
      scrollTo(o){this.scrollY=Math.max(0,o.top)}};
    function node(key) {
      if(elements.has(key))return elements.get(key);
      const flags=new Set();
      const el={id:key,media:'screen',classList:{contains:x=>x==='home-opening',add:nothing,remove:nothing,toggle:nothing},
        style:{setProperty:nothing,removeProperty:nothing},addEventListener:nothing,
        parentElement:{style:{setProperty:nothing},toggleAttribute:nothing,removeAttribute:nothing},
        toggleAttribute:(k,on)=>on?flags.add(k):flags.delete(k),
        removeAttribute:k=>flags.delete(k),hasAttribute:k=>flags.has(k),contains:()=>false,
        closest:()=>null,focus:nothing,offsetHeight:height,clientHeight:height,
        getBoundingClientRect:()=>({top:-win.scrollY,width:900,height})};
      elements.set(key,el);return el;
    }
    const doc={documentElement:node('root'),hidden:false,querySelector:node,
      querySelectorAll:()=>[],addEventListener:nothing};
    const control=get(win,doc,q=>({matches:q==='screen',addEventListener:nothing}),
      {now:()=>clock},{hash:''},cb=>{frames.set(++seq,cb);return seq},id=>frames.delete(id),
      (cb,d)=>{timers.set(++seq,[clock+d,cb]);return seq},id=>timers.delete(id),
      class {observe(){} disconnect(){}});
    const target=node('#journey');
    function advance(ms) {
      const end=clock+ms;
      while(clock<end){
        clock=Math.min(end,clock+1000/rate);
        for(const [id,[due,cb]] of [...timers])if(clock>=due){timers.delete(id);cb()}
        const work=[...frames.values()];frames.clear();work.forEach(f=>f(clock));
      }
    }
    function scroll(y) {win.scrollY=Math.max(0,y);control.updatePage()}
    function wheel(delta,props={}) {
      let stopped=false;
      const event={target,deltaX:0,deltaY:delta,deltaMode:0,cancelable:true,
        preventDefault(){stopped=true},...props};
      control.onWheel(event);
      if(!stopped&&!props.ctrlKey)scroll(win.scrollY+delta);
      return stopped;
    }
    function swipe(d,tail=0,dx=0,cancel=false) {
      control.startPull({target,touches:[{clientX:0,clientY:500}]});
      control.movePull({touches:[{clientX:dx,clientY:500-d}]});
      control.endPull({touches:[],type:cancel?'touchcancel':'touchend'});
      if(tail)scroll(win.scrollY+tail);
    }
    check(control.status().enabled,'canvas enabled');
    return {win,advance,wheel,swipe,scroll,control,idle:()=>frames.size===0};
  }
  for(const dir of [1,-1]) {
    const from=dir===1?0:800,to=800-from;
    const create=()=>sample(from);
    for(const delta of [36,100,1000]) {
      const t=create();t.wheel(dir*delta);t.advance(1800);
      check(t.win.scrollY===from,'one mouse notch');
    }
    for(const decay of [.99,.97,.95,.91,.80]) {
      const t=create();
      for(let i=0;i<48;i++){t.wheel(dir*140*Math.pow(decay,i),{cancelable:i===0});t.advance(12)}
      t.advance(900);
      check(Math.abs(t.win.scrollY-from)<=.75 && t.control.status().destination===from/800,'momentum tail '+decay);
    }
    const w=create();
    for(let i=0;i<6;i++){w.wheel(dir*104);w.advance(65)}
    check(w.win.scrollY===to,'sustained wheel crosses');
    w.wheel(-dir*800,{cancelable:false});w.advance(3000);
    check(w.win.scrollY===to,'reverse inertia absorbed');
    const r=create();r.wheel(dir*120);r.advance(340);
    r.wheel(dir*120);r.advance(64);r.wheel(dir*120);r.advance(3000);
    check(r.win.scrollY===to,'intentional second wheel gesture');
    for(const [delta,steps] of [[900,dir>0?2:3],[90,dir>0?2:3],[60,dir>0?3:4],[36,dir>0?5:7]]) {
      const slow=create();
      for(let i=0;i<steps-1;i++){slow.wheel(dir*delta);slow.advance(320)}
      check(slow.win.scrollY===from,'spaced notches still resisted '+delta);
      slow.wheel(dir*delta);slow.advance(2600);
      check(slow.win.scrollY===to,'spaced notches cross '+delta);
    }
    const stale=create();
    for(let i=0;i<5;i++){stale.wheel(dir*200);stale.advance(1350)}
    check(stale.win.scrollY===from,'independent wheel gestures are not added');
    const ctrl=create();
    check(!ctrl.wheel(220,{ctrlKey:true}),'zoom shortcut bypassed');
    const quick=create();quick.swipe(42*dir,980*dir);quick.advance(2400);
    check(quick.win.scrollY===from,'brief swipe followed by fast fling');
    const diagonal=create();diagonal.swipe(108*dir,420*dir,204);diagonal.advance(1900);
    check(diagonal.win.scrollY===from,'mostly horizontal gesture');
    const twice=create();twice.swipe(91*dir);twice.advance(315);twice.swipe(95*dir);twice.advance(2600);
    check(twice.win.scrollY===to,'deliberate repeat swipe');
    const expired=create();expired.swipe(85*dir);expired.advance(1400);expired.swipe(96*dir);expired.advance(2300);
    check(expired.win.scrollY===from,'expired gesture');
    const long=create();long.swipe(220*dir,1700*dir);long.advance(5600);
    check(long.win.scrollY===to && long.idle(),'swipe and idle');
    const key=create();key.control.clearReturnBrake({type:'keydown'});key.scroll(from+dir*100);key.advance(3000);
    check(key.win.scrollY===to,'keyboard');
  }
  const deep=sample(1550);deep.swipe(-540,-1500);deep.advance(2500);
  check(deep.win.scrollY===800,'article list stops at portal');
  deep.wheel(120);check(deep.win.scrollY===920,'native article scroll');
  for(const hz of [60,90,120,144]){
    const p=sample(0,800,hz);p.advance(5000);
    check(p.idle(),'no idle drawing');
    p.swipe(230);p.advance(800);
    check(Math.abs(p.control.status().progress-.512)<.026,'frame-independent speed at '+hz+' Hz, got '+p.control.status().progress);
    p.advance(1800);check(p.win.scrollY===800&&p.idle(),'settles on portal');
  }
  return count;
}
if(typeof require==='function'){
  const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'../app/static/intro.js'),'utf8');
  console.log(checkMotion(source)+' gesture and animation checks passed');
}
