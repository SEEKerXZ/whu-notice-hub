// Self-contained assembly viewport. Board coordinates are millimetres.
window.WaveScene=function WaveScene(c,onSlot){
'use strict';
const g=c.getContext('2d');
const keys=['cpu','ram','gpu','ssd','cooler','psu'];
const names=['处理器','内存条','显卡','固态硬盘','散热器','电源'];
const slots=['CPU 插座','内存插槽','PCIe 插槽','M.2 插槽','散热器位','电源位'];
const units=[], bounds=(v,a,b)=>Math.max(a,Math.min(b,v));
const reduce=matchMedia('(prefers-reduced-motion:reduce)');
let build={}, active=-1, preview=null, running=false;
let hover=-1,yaw=.28,pitch=.69,zoom=1,wanted=1,cx=122,cz=152;
let W,H,dpr,frame=0,sy,cy,sp,cp,f,ox,oy,hits=[],lift=0;
let extent=0,time=0,spin=0,last=0,visible=true,slotLabel=null,installed=keys.map(()=>-1e9);
const dialog=document.getElementById('pcDialog');
const covered=()=>dialog?.open&&!dialog.classList.contains('pc-boot');
let previewUntil=0;
const heightAtInstall=keys.map(()=>48);
const accent=['','#4cbeee','#649aff','#a490ff'], hot=['','#82fff1','#72e5ff','#e5a1ff'];
let board=Object.create(null),hue,lit,painted,boardText;
function tint(p){return /^#[0-9a-f]{6}$/i.test(p?.tint)?p.tint:accent[grade(p)]}
function mix(a,b,r){
 const key=a+b+r;
 if(!colorCache.has(key)){
 const A=parseInt(a.slice(1),16),B=parseInt(b.slice(1),16);
 colorCache.set(key,'#'+[16,8,0].map(i=>Math.round((A>>i&255)*(1-r)+(B>>i&255)*r).toString(16).padStart(2,'0')).join(''))
 }
 return colorCache.get(key)
}
function shell(p){return mix(p?.white?'#eff4fa':'#1b2737',tint(p),p?.white ? .06 : .14)}
function inkFor(p){return p?.white?'#26354c':'#eaf4ff'}
function beacon(p){return running?mix(tint(p),'#cafafd',.58):tint(p)}
function mark(p,f){return String(p?.mark||f||'').slice(0,17)}
function radiator(){const r=Number(activePart(4)?.radiator);return r===360?3:r===240?2:0}
function ramH(){return 26+grade(activePart(1))*3}
function grade(part){return bounds(Number(part?.tier)||1,1,3)}
function unit(i,x,z,w,d,h,draw){units.push({i,x,z,w,d,h,draw})}
function activePart(i){return active===i&&preview||build[keys[i]]}
function movement(i){
 if(reduce.matches)return 0;
 if(active===i&&preview)return 25+Math.sin(time*.003)*3*bounds((previewUntil-time)/580,0,1);
 const t=bounds((time-installed[i])/580,0,1);
 return heightAtInstall[i]*(1-t)**2*(1+1.5*t)-1.1*Math.sin(Math.PI*t*3)*Math.sin(Math.PI*t)
}
function attach(i,draw){
 const part=activePart(i);if(!part)return;
 const prev=id;id=i;lift=movement(i);g.save();
 if(active===i&&preview)g.globalAlpha=.68;
 if(i===4&&active===0&&preview)g.globalAlpha=.12;
 draw(grade(part));g.restore();lift=0;id=prev
}
// Only the latest frame participates in picking. Reuse its projected
// vertices on the next paint and keep ad-hoc pointer projections separate.
const pointPool=[];
let pointIndex=-1;
function project(x,z,h=0){
 h+=lift;
 const a=x-cx,b=z-cz,q=-a*sy+b*cy, k=f*980/(980-q*sp-h*cp);
 const i=pointIndex<0?-1:pointIndex++;
 const p=i<0?[0,0]:pointPool[i]||(pointPool[i]=[0,0]);
 p[0]=ox+(a*cy+b*sy)*k;p[1]=oy+(q*cp-h*sp)*k;
 return p;
}
const dark='#0e1928',blue='#3288e6',edge='#bbccda',steel='#75899e',silver='#e0eaf2',gold='#deb365',ink='#293e53',pcb='#153652';
function path(p,fill,line,width=.6){
 g.beginPath();g.moveTo(p[0][0],p[0][1]);for(let i=1;i<p.length;i++)g.lineTo(p[i][0],p[i][1]);
 if(fill){g.closePath();g.fillStyle=fill;g.fill()}
 if(line){g.lineWidth=width;g.strokeStyle=line;g.stroke()}
}
function quad(x,z,w,d,h){return [project(x,z,h),project(x+w,z,h),project(x+w,z+d,h),project(x,z+d,h)]}
let id;
function face(q,fill,stroke){
 path(q,fill,stroke);
 if(id>=0) hits.push([q,id]);
}
const colorCache=new Map();
function shade(col,l){
 const k=col+l;
 if(!colorCache.has(k)){
 const n=parseInt(col.slice(1),16);
 colorCache.set(k,'rgb('+[16,8,0].map(s=>Math.round(((n>>s)&255)*l)).join(',')+')');
 }
 return colorCache.get(k)
}
function box(x,z,w,d,h,y,col,stroke){
 const b=h>0?quad(x,z,w,d,y):null,t=quad(x,z,w,d,y+h);
 if(h>0) for(let i=0;i<4;i++){
 const j=(i+1)%4, a=t[i],r=t[j],p=b[i];
 if((r[0]-a[0])*(p[1]-a[1])-(r[1]-a[1])*(p[0]-a[0])>=0) continue;
 face([a,r,b[j],p],shade(col,[.47,.58,.74,.55][i]),'#03122040');
 }
 face(t,col,stroke);
}
const circle20=Array.from({length:20},(_,i)=>[Math.cos(i*Math.PI/10),Math.sin(i*Math.PI/10)]);
function disk(x,z,r,h,y,col){
 const a=h>0?new Array(20):null,b=new Array(20);
 for(let i=0;i<20;i++){
  const px=x+r*circle20[i][0],pz=z+r*circle20[i][1];
  if(a)a[i]=project(px,pz,y);
  b[i]=project(px,pz,y+h);
 }
 if(a){
  // All visible sides have the same material. Fill them in one call.
  g.beginPath();
  for(let i=0;i<20;i++){
   const j=(i+1)%20,s=b[i],t=b[j],u=a[i],v=a[j];
   if((t[0]-s[0])*(u[1]-s[1])>=(t[1]-s[1])*(u[0]-s[0]))continue;
   g.moveTo(s[0],s[1]);g.lineTo(t[0],t[1]);g.lineTo(v[0],v[1]);g.lineTo(u[0],u[1]);g.closePath();
  }
  g.fillStyle=shade(col,.49);g.fill();
 }
 face(b,col,'#0b213b88');
}
function text(t,x,z,y,size,color,width=100){
 const a=project(x,z,y),b=project(x+1,z,y),d=project(x,z+1,y);
 g.save();g.transform((b[0]-a[0])/4,(b[1]-a[1])/4,(d[0]-a[0])/4,(d[1]-a[1])/4,...a);
 g.textAlign='center';g.textBaseline='middle';g.fillStyle=color;g.font='bold '+(size*4)+'px Arial';g.fillText(t,0,0,width*4);g.restore();
}
function fins(x,z,w,d,h,horiz){
 box(x,z,w,d,h-4,0,ink,steel);
 for(let n=1;n<(horiz?w:d)-1;n+=3.6)
 box(x+(horiz?n:0),z+(horiz?0:n),horiz?2.4:w,horiz?d:2.4,5,h-4,steel,edge);
}
unit(-1,32,33,33,94,18,()=>{
 fins(32,33,18,94,17,false);
 for(let n=0;n<8;n++){box(52,35+11*n,11,9,8,0,steel,edge);disk(66,39+11*n,2.6,7,0,edge)}
});
unit(-1,65,8,68,30,15,()=>{
 fins(65,8,68,16,15,true);
 for(let n=0;n<6;n++)box(66+n*11,27,9,10,8,0,steel,edge)
});
unit(-1,166,177,47,53,10,()=>{
 fins(166,177,47,53,9,false);
 box(172,181,35,45,2,9,shell(board),steel);box(173,181,33,3,1,11,hue);
 text(mark(board,'B650'),189,200,11.1,7,inkFor(board),30);text('P C H',189,212,11.1,3.5,inkFor(board))
});
function power(x,z,n,horiz){
 const w=horiz?6*n+3:15,d=horiz?15:6*n+3;
 unit(5,x,z,w,d,15,()=>{
 box(x,z,w,d,14,0,'#33455e',steel);
 for(let i=0;i<n;i++)for(let j=0;j<2;j++){
 const a=x+2+6*(horiz?i:j),b=z+2+6*(horiz?j:i);
 box(a,b,5,5,.1,14,dark);box(a+1.7,b+1.7,1.8,1.8,.1,14.1,gold)
 }
 });
}
power(225,49,12,false);power(29,6,4,true);
for(let n=0;n<3;n++){
 const z=195+18*n;
 unit(-1,219,z,21,15,15,()=>{
 box(219,z,21,15,15,0,'#367cbe',edge);
 box(221,z+2,17,11,.2,15,ink);
 box(224,z+4,10,2,.2,15.3,gold);box(233,z+5,2,4,.2,15.3,gold);
 });
}
for(const [z,h,d,col] of [[14,18,20,ink],[36,25,24,blue],[62,23,24,blue],[88,27,23,ink],[113,26,29,steel]]){
 unit(-1,0,z,24,d,h,()=>{
 box(0,z,24,d,h,0,edge,silver);
 box(2,z+2,20,d-4,1,h,steel);box(3,z+3,18,d-6,1,h+1,edge);
 if(cx-980*sy*sp<0) {
 for(let j=0;j<2;j++){
 const y=h*.13+j*h*.42;
 face([project(0,z+2,y),project(0,z+d-2,y),project(0,z+d-2,y+h*.34),project(0,z+2,y+h*.34)],col,silver);
 path([project(0,z+5,y+2),project(0,z+d-5,y+2)],null,gold,1)
 }
 }
 });
}
unit(-1,117,204,30,30,7,()=>{
 disk(132,219,15,4,0,dark);disk(132,219,13,3,4,silver);disk(132,219,11,.2,7,edge);
 text('+',132,217,7.5,10,ink);text('2032',132,225,7.5,4,ink)
});
function pins(idx,x,z,n,m,label){
 unit(idx===10?4:-1,x,z,n*4+2,m*4+2,8,()=>{
 box(x,z,n*4+2,m*4+2,2,0,idx===10?edge:ink,steel);
 for(let i=0;i<n;i++)for(let j=0;j<m;j++)
 box(x+2+i*4,z+2+j*4,1.4,1.4,6,2,gold);
 text(label,x+n*2,z-5,.3,3.8,boardText);
 });
}
pins(10,136,12,4,1,'CPU FAN');pins(10,221,145,4,1,'FAN');
pins(11,183,286,10,2,'F_PANEL');
// Populate the bare areas with audio electronics, controllers and headers.
for(let i=0;i<7;i++)unit(-1,9,164+i*16,9,9,10,()=>{disk(13,168+16*i,4.7,9,0,'#334a67');disk(13,168+16*i,4.2,1,9,gold)});
for(const [x,z,s] of [[31,204,9],[89,204,16],[52,266,10],[122,270,10],[167,240,12],[194,252,13],[19,266,13],[22,146,9],[212,104,7]]){
 unit(-1,x,z,s,s,3,()=>{box(x,z,s,s,3,0,dark,steel);for(let k=0;k<s-2;k+=2){box(x+k+1,z-1,1,2,1,0,steel);box(x+k+1,z+s-1,1,2,1,0,steel)}});
}
for(let x of [30,80,130])pins(-1,x,287,8,2,'USB');
function deck(){
 id=-1;
 const p=quad(0,0,244,305,-6);g.save();g.shadowColor='#183b6466';g.shadowBlur=22;g.shadowOffsetY=13;path(p,ink);g.restore();
 board=build.board||{};
 hue=tint(board);lit=!!board.white;boardText=lit?'#35475d':silver;
 painted=board.white?mix('#e1e9f1',hue,.09):mix('#101a28',hue,.22);
 box(0,0,244,305,4,-4,painted,mix(hue,edge,.4));
 for(let i=0;i<4;i++)path([project(130+i*4,302,.2),project(168+i*4,264,.2),project(240,264,.2)],null,i===0?hue:lit?'#a9bac7':'#42536d',i===0?1.5:.6);
 text(mark(board,'B650'),195,274,.4,10,boardText,55);
 for(const [x,z,s,dx,dz,count] of [[74,107,1,37,69,17],[131,75,1,25,60,9],[170,201,1,-30,65,10],[89,234,1,-29,40,13],[42,39,1,15,88,8],[186,221,1,12,56,7],[148,149,1,20,53,12],[12,141,1,8,138,7],[197,17,1,14,142,10]]){
 for(let i=0;i<count;i++){
 const a=x+1.6*i,b=z+dz*.27+1.1*i;
 path([project(a,z),project(a,b),project(a+dx,b+Math.abs(dx)*.65),project(a+dx,z+dz)],null,lit?(i%5?'#aabecb':'#8299b5'):(i%5?'#40566a':'#658398'),.55)
 }
 }
 for(const x of [9,153,235])for(const z of [6,166,296]){
 disk(x,z,4,.4,0,gold);disk(x,z,2.2,0,.5,dark)
 }
 for(let i=0;i<105;i++){
 const x=22+(i*47)%205,z=20+(i*79)%253;
 path(quad(x,z,3,1.6,.1),i%4?'#748694':'#c5b482')
 }
 text([board.brand,mark(board,'B650')].filter(Boolean).join('  /  '),90,273,.4,6,boardText,55);
 text('DDR5',181,161,.4,5,boardText)
}

// A nine-bladed rotor in a local plane. The GPU fans are perpendicular
// to the board; the cooler and power supply exhaust through their tops.
function fan(x,z,y,r,vertical,t,phase){
 const part=activePart(id),light=part?.white,glow=beacon(part);
 const p=(a,d)=>vertical?project(x+Math.cos(a)*d,z,y+Math.sin(a)*d):project(x+Math.cos(a)*d,z+Math.sin(a)*d,y);
 function ring(s,col,stroke,width=1){
  const q=Array.from({length:36},(_,i)=>p(i*Math.PI/18,r*s));path(q,col,stroke,width)
 }
 ring(1,'#111827',steel,1.1);
 ring(.92,light?'#657992':'#0a1323',glow,running?1.9:1.1);
 for(let j=0;j<9;j++){
  const a=spin+phase+j*Math.PI*2/9;
  const points=[[0,.17],[.17,.39],[.19,.59],[.11,.84],[-.19,.87],[-.32,.81],[-.21,.59],[-.19,.41],[-.36,.19]].map(([u,v])=>p(a+u,v*r));
  path(points,light?(j%2?'#d1dfe9':'#ecf3f9'):(j%2?'#53657c':'#627790'),light?'#fff':'#94a8be',.5);
  path(points.slice(2,5),null,running?hot[t]:edge,.8)
 }
 ring(.255,'#405365',edge,.65);ring(.156,glow,silver,.8);
}
unit(0,70,45,72,75,8,()=>{
 box(70,45,72,75,3,0,steel,edge);box(72,47,68,71,2,3,ink);
 box(75,49,62,67,2,5,silver);
 box(79,54,54,56,.3,7,dark);
 if(!build.cpu||preview&&active===0)for(let j=0;j<14;j++){
  const z=56+4*j;
  path([project(81,z,7.4),project(131,z,7.4)],null,gold,.95)
 }
 for(const x of [75,137])for(const z of [50,114])disk(x,z,2.3,1,6,steel);
 box(143,51,1.8,62,2,6,edge);box(137,111,8,2,2,6,silver);
 attach(0,t=>{
  const part=activePart(0),intel=part.socket==='LGA1851';
  box(79,54,54,56,1,7.4,'#0b756b',gold);
  box(82,56,48,52,3,8.4,'#d9e4ec','#fff');
  if(!intel)for(const x of [82,126])for(const z of [62,78,95])box(x,z,4,6,.1,11.4,'#11595a');
  box(82,56,48,3,.1,11.4,tint(part));
  text(intel?'INTEL':'RYZEN',106,77,11.6,7,ink);
  text(mark(part,intel?'CORE':'AM5'),106,90,11.6,5,ink,36);
  path([project(84,58,11.6),project(89,58,11.6),project(84,63,11.6)],gold)
 });
 attach(4,t=>{
  const p=activePart(4);
  if(radiator())return pump(p);
  const top=26+t*6;
  box(81,57,50,50,6,12,'#cc8b52');
  for(let j=0;j<5;j++)box(71,49,70,66,1.8,18+j*(top-18)/5,steel,edge);
  box(68,44,76,76,7,top-2,shell(p),steel);
  for(const x of [73,139])for(const z of [49,115])disk(x,z,2.5,1,top+5,silver);
  fan(106,82,top+6,35,false,t,.7);
  text(mark(p,''),106,82,top+6.2,3.5,'white',16)
 });
});
for(const i of [1,3,0,2]){
 const x=156+i*14;
 unit(1,x,14,9,137,8,()=>{
  box(x,16,9,133,6,0,i%2?steel:ink,edge);box(x+3,17,3,131,.4,6,dark);
  for(const z of [11,147])box(x,z,9,6,8,0,silver);
  if(i%2&&activePart(1))attach(1,t=>{
   const p=activePart(1),h=ramH();
   box(x+2,19,5,126,h-10,6,shell(p),edge);
   for(let j=0;j<8;j++)for(const side of [x+1,x+6])box(side,23+15*j,2,11,h-15,9,p.white?'#c7d4df':'#405875');
   box(x+1,20,7,124,3,h-4,tint(p));
   box(x+2,22,5,120,1,h-1,running?beacon(p):silver);
   for(let k=0;k<grade(p);k++){
    box(x+1,25+k*7,7,4,.4,h,shell(p));box(x+1,135-k*7,7,4,.4,h,shell(p));
   }
   if(running&&!reduce.matches)box(x+2,22+(time*.063)%104,5,15,.5,h,'#ffffff');
   const a=project(x+4.5,82,h+.5),b=project(x+4.5,83,h+.5),u=project(x+3.5,82,h+.5);
   g.save();g.transform((b[0]-a[0])/4,(b[1]-a[1])/4,(u[0]-a[0])/4,(u[1]-a[1])/4,...a);
   g.font='bold 16px Arial';g.fillStyle=dark;g.textAlign='center';g.textBaseline='middle';g.fillText(mark(p,'DDR5'),0,0,240);g.restore();
  });
  else for(let j=0;j<19;j++)box(x+3,20+6.5*j,1,2,0,6.6,gold)
 });
}
for(const z of [179,248,221]){
 const w=z===221?42:118;
 unit(z===179?2:-1,33,z,w,12,9,()=>{
  box(33,z,w,12,8,0,z===179?edge:ink,steel);
  box(35,z+2,w-4,8,1,8,dark);
  for(let i=0;i<w-8;i+=3)box(37+i,z+4,1.4,2,0,9,gold);
  box(51,z+2,2,8,.1,9,steel);
  if(w>60)box(33+w-5,z-1,10,14,10,0,blue,edge);
  text(w<60?'PCIe x1':'PCIe x16',56,z-5,.2,3.7,boardText)
 });
}
unit(3,47,139,95,24,6,()=>{
 box(131,139,11,24,6,0,ink,steel);
 disk(51,151,3,2,0,edge);disk(51,151,1.4,0,2,dark);
 for(const x of [74,100])disk(x,151,2,.4,0,gold);
 text('M.2',100,133,.1,5,boardText);
 attach(3,t=>{
  box(47,140,88,22,2,2,'#176369',gold);
  for(let k=0;k<4;k++)box(57+18*k,143,15,16,2,4,dark,steel);
  disk(51,151,2.7,1,4,edge);
  const p=activePart(3);
  if(t>1)box(56,141,73,20,2,6,shell(p),tint(p));
  else box(56,146,73,11,.2,6,dark);
  text(mark(p,'NVMe'),96,151,9,5.5,t>1?inkFor(p):silver,62);box(58,144,2,14,.5,8,tint(p))
 })
});

// AIO assembly. Tube endpoints follow the same lifted geometry as the pump.
function coolerSize(n){return {x:106-36*n-8,z:-92,w:72*n+16,d:76,h:34}}
function coolerFrame(t){
 const n=radiator(),{x,z,w,d}=coolerSize(n),p=activePart(4),body=shell(p);
 box(x,z,w,d,19,0,body,steel);
 for(let i=3;i<w-2;i+=4)box(x+i,z+3,1.3,d-6,1,18,steel);
 box(x+1,z+1,w-2,4,4,18,body,edge);
 box(x+1,z+d-5,w-2,4,4,18,body,edge);
 for(let i=0;i<n;i++){
  const u=x+44+72*i,v=z+38;
  box(u-35,v-35,70,70,12,20,body,steel);
  fan(u,v,33,33,false,t,.52*i);
  for(const dx of [-29,29])for(const dz of [-29,29])disk(u+dx,v+dz,1.9,1,32,edge)
 }
}
function pump(p){
 box(79,55,54,54,6,12,'#d89359');
 box(74,50,64,64,4,17,shell(p),steel);
 for(const dx of [-27,27])for(const dz of [-27,27])disk(106+dx,82+dz,2.8,3,20,silver);
 disk(106,82,28,14,20,shell(p));
 disk(106,82,26,2,34,beacon(p));
 disk(106,82,23,1,36,'#14243b');
 const a=[];
 for(let j=0;j<22;j++){
  const r=spin*.46+j*.085;
  a.push(project(106+21*Math.cos(r),82+21*Math.sin(r),37.3))
 }
 path(a,null,'#e2f9ff',1.4);
 text(mark(p,'AIO'),106,80,38,5.8,silver,38);
 text(p.radiator+' mm',106,89,38,4.3,beacon(p),29);
}
function hosePoints(n,j){
 const x=coolerSize(n).x+11+j*11;
 return [[x,-17,12],[x-6,20,57+j*6],[40+j*10,57-j*14,74],[85+j*10,67-j*8,28]]
}
function tubeShape(a,b,c,d){
 const q=[];
 for(let k=0;k<=20;k++){
  const t=k/20,u=1-t;
  q.push(a.map((v,i)=>u*u*u*v+3*u*u*t*b[i]+3*u*t*t*c[i]+t*t*t*d[i]))
 }
 return q
}
function plumbing(){
 const p=activePart(4),n=radiator();
 g.lineCap='round';
 for(let j=0;j<2;j++){
  const pts=hosePoints(n,j),s=tubeShape(...pts),q=s.map(a=>project(...a));
  for(const [width,col] of [[8.5,'#0f202f'],[7,p.white?'#edf3fa':'#3e5064'],[3,p.white?'#becddb':'#63788a'],[1.1,p.white?'#fff':'#94a6b5']])path(q,null,col,Math.max(.7,width*f));
  if(running){
   const m=reduce.matches?9:(time/66)%16,k=j?16-m:m;
   const sample=u=>{
     const i=Math.floor(u),s=u-i,a=q[i],b=q[i+1]||a;
     return [a[0]+(b[0]-a[0])*s,a[1]+(b[1]-a[1])*s];
   };
   path([sample(k),...q.slice(Math.floor(k)+1,Math.ceil(k+4)),sample(k+4)],null,beacon(p),Math.max(1,2.2*f))
  }
  for(let i=0;i<20;i+=2){
   const [x,y]=q[i], [xx,yy]=q[i+2],r=4*f;
   const a=Math.min(x,xx)-r,b=Math.min(y,yy)-r,c=Math.max(x,xx)+r,d=Math.max(y,yy)+r;
   hits.push([[[a,b],[c,b],[c,d],[a,d]],4])
  }
  for(const [x,z,h] of [pts[0],pts[3]]){
   disk(x,z,5,4,h-2,steel);disk(x,z,4,.5,h+2,beacon(p))
  }
 }
}
function graphics(t){
 const p=activePart(2),body=shell(p),v=beacon(p);

 const n=t===3?3:2,w=[0,163,188,228][t],d=26+t*4,h=82+t*4;
 box(35,182,112,4,11,8,gold);
 box(8,180,w,7,h,15,ink,steel);
 box(6,179,4,d,h+5,11,silver);
 box(11,187,w-4,d-7,h-6,18,body,edge);
 if(cz+980*cy*sp>180+d){
  for(let j=0;j<=n;j++){
   const x=12+j*(w-5)/n;
   path([project(x-3,180+d,h+7),project(x+2,180+d,h-4)],null,v,Math.max(1.5,f*2.8));
  }
  for(let j=0;j<n;j++){
   const a=12+(j+.5)*(w-5)/n;
   fan(a,180+d,14+h/2,Math.min(37,(w-10)/n/2-1),true,t,j*.42)
  }
 }else{
  for(let j=0;j<5;j++){
   const x=45+j*20;path([project(x,180,31),project(x+20,180,h+5)],null,steel,2);
  }
 }
 box(8,181,w,d-1,5,13+h,body,edge);
 for(let j=0;j<13;j++)box(15+3*j,185,1.6,d-9,.5,18+h,steel);
 box(57,182,w-52,3,.5,18+h,v);
 text(mark(p,'GPU'),56+(w-50)*.4,180+d*.58,19+h,9.4,inkFor(p),w-85);
 box(w-15,188,20,13,2,h+18,dark,steel);
 for(let j=0;j<4;j++)box(w-12+j*4,191,2,7,.2,h+20,gold);
}
function supply(t){
 const p=activePart(5);
 box(272,127,116,108,66,0,shell(p),edge);
 box(275,130,110,102,2,66,p.white?'#dfe7ee':'#1e2b40',steel);
 fan(330,181,69,43,false,t,2);
 for(let j=0;j<7;j++){
  const y=151+10*j;
  path([project(291,y,70),project(369,y,70)],null,'#c2d0e2b0',1)
 }
 for(const x of [280,380])for(const z of [135,226])disk(x,z,2,1,68,silver);
 text((p.capacity||'')+' W',330,227,70,6,inkFor(p));
 text(mark(p,''),330,136,70,5.2,inkFor(p),76);
 box(273,128,112,3,1,68,beacon(p));
}
function cable(points,col){
 const [a,b,c,d]=points.map(p=>project(...p));
 for(const [w,color,dy] of [[6,'#0d1d35',0],[3,col,-.4],[.8,'#ffffffbc',-1.4]]){
  g.lineWidth=Math.max(1,w*f);g.strokeStyle=color;g.lineCap='round';
  g.beginPath();g.moveTo(a[0],a[1]+dy);
  g.bezierCurveTo(b[0],b[1]+dy,c[0],c[1]+dy,d[0],d[1]+dy);g.stroke()
 }
}
function connect(t){
 const col=beacon(activePart(5));
 for(let i=0;i<3;i++)cable([[280,149+i*5,53],[239,116+i*4,63],[259,74+i*5,68],[232,76+i*6,25]],i===1?col:steel);
 box(226,65,13,36,12,14,ink,edge);
 cable(epsPath(),steel);
 box(30,6,25,13,10,14,ink,edge);
 if(build.gpu){
 const k=grade(build.gpu), x=[0,163,188,228][k]-5,y=103+k*4;
 cable([[274,208,56],[235,204,119],[x,172,136],[x,194,y]],col);
 box(x-10,188,20,13,7,y-1,ink,edge)
 }
}

function epsPath(){return radiator()?[[293,129,50],[287,-48,15],[45,-18,14],[43,14,23]]:[[293,129,50],[287,-62,48],[52,-27,34],[43,14,23]]}
function position(i,above){
 const offset=above&&activePart(i)?movement(i):0;
 const gpu=grade(activePart(2));
 const pos=[
 [106,82,activePart(0)?12:8],[174,79,activePart(1)?ramH():7],
 (above&&activePart(2))?[102,197,98+4*gpu]:[95,185,10],
 [96,151,activePart(3)?9:4],[106,82,activePart(4)?radiator()?38:32+grade(activePart(4))*6:12],
 [330,181,above&&activePart(5)?70:2]
 ][i];
 pos[2]+=offset;return pos
}
function note(k){
 if(k<0)return;
 const [x,y]=project(...position(k,true));
 const name=active===k&&preview?'预装 · '+names[k]:build[keys[k]]?names[k]+' · 已装':slots[k];
 if(x<0||y<0||x>W||y>H)return;
 g.font='600 12px system-ui,sans-serif';
 const w=g.measureText(name).width+22;
 const left=x<W*.5?11:W-w-11, top=bounds(y+(y<H*.5?53:-61),78,H-29);
 const end=x<W*.5?left+w:left;
 g.save();const col=running?'#027a6c':'#0565bd';
 path([[x,y],[(x+end)/2,top],[end,top]],null,'#f9ffffcc',2.8);
 path([[x,y],[(x+end)/2,top],[end,top]],null,col,1.3);
 for(const r of [9,5,3]){g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=r===9?'#34b8ff66':r===5?'white':col;g.fill()}
 g.fillStyle=col;g.beginPath();
 if(g.roundRect)g.roundRect(left,top-14,w,28,14);else g.rect(left,top-14,w,28);
 g.fill();g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle';g.fillText(name,left+w/2,top+.5);g.restore();
 slotLabel={left,top,w,k}
}
function indicator(k){
 if(k<0)return;
 const [x,z,w,d,h]=[[77,52,58,60,8],[167,12,42,141,7],[29,177,130,17,10],[44,136,101,29,6],[67,43,78,78,13],[272,127,116,108,2]][k];
 const base=quad(x,z,w,d,h);
 if(k===active)hits.push([base,k]);
 const rim=running?'#4fffe4':'#63efff';
 g.save();g.shadowBlur=9;g.shadowColor='#07beff';
 path(base,'#2dc8ff26',rim,1.7);g.restore();
 if(active===k&&preview){
  g.save();g.setLineDash([4,4]);const q=quad(x,z,w,d,h+movement(k));
  for(let j=0;j<4;j++)path([base[j],q[j]],null,'#08a4f5',1.4);g.restore()
 }
}
function paint(){
 if(!W||!H)return;
 pointIndex=0;
 sy=Math.sin(yaw);cy=Math.cos(yaw);sp=Math.sin(pitch);cp=Math.cos(pitch);
 f=1;ox=oy=0;lift=0;slotLabel=null;
 const n=radiator(),mid=122+70*extent,mz=n?107:152;
 const a=active<0?[mid,mz,0]:position(active,false);
 const focus=bounds((zoom-1)*1.05,0,.94);
 cx=mid+(a[0]-mid)*focus;cz=mz+(a[1]-mz)*focus;
 const frameCorners=quad(0,0,244,305,-5).concat(quad(0,0,244,305,28));
 const room=i=>preview&&active===i?29:movement(i);
 if(activePart(5)||extent>.01||active===5){
  frameCorners.push(...quad(272,127,116,108,0),...quad(272,127,116,108,activePart(5)?71+room(5):2));
  if(activePart(5))frameCorners.push(...tubeShape(...epsPath()).map(p=>project(...p)));
 }
 if(activePart(2)){
  const t=grade(activePart(2));
  frameCorners.push(...quad(6,179,[0,169,194,234][t],40,110+t*4+room(2)));
  if(activePart(5))frameCorners.push(project(252,182,134))
 }
 if(activePart(1))frameCorners.push(...quad(170,18,38,129,ramH()+room(1)));
 if(activePart(4))frameCorners.push(...quad(67,43,78,78,51+room(4)));
 if(n){
  const {x,z,w,d}=coolerSize(n);
  frameCorners.push(...quad(x,z,w,d,0),...quad(x,z,w,d,35+room(4)));
  for(let j=0;j<2;j++)for(const [u,v,h] of tubeShape(...hosePoints(n,j)))frameCorners.push(project(u,v,h+room(4)+5))
 }
 const xs=frameCorners.map(p=>p[0]),ys=frameCorners.map(p=>p[1]);
 const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
 const pad=Math.min(30,W*.073),topPad=Math.min(58,H*.16);
 f=zoom*Math.min((W-pad)/(maxX-minX),(H-topPad-12)/(maxY-minY));
 ox=W/2-(maxX+minX)*f*.5*(1-focus);
 oy=H/2+(topPad-12)*.5-(maxY+minY)*f*.5*(1-focus)+a[2]*f*sp*focus;
 hits.length=0;g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,H);
 g.lineJoin='round';deck();
 const depth=u=>-(u.x+u.w/2)*sy+(u.z+u.d/2)*cy;
 const bodies=[...units];
 if(n)bodies.push({i:4,...coolerSize(n),draw(){attach(4,coolerFrame)}});
 if(activePart(2))bodies.push({i:2,x:10,z:179,w:203,d:30,h:102,draw(){attach(2,graphics)}});
 if(activePart(5))bodies.push({i:5,x:272,z:127,w:116,d:108,h:67,draw(){attach(5,supply)}});
 bodies.sort((a,b)=>depth(a)-depth(b));
 if(extent>.01){
  g.save();g.globalAlpha=extent;
  const p=quad(272,127,116,108,0);
  path(p,'#478fce10');g.setLineDash([4,4]);path([...p,p[0]],null,'#478fce88',1.3);g.restore();
  hits.push([p,5]);
  if(!activePart(5))text('PSU',330,181,1,16,'#3975ab')
 }
 for(const u of bodies){
  const {x,z,w,d}=u;
  path(quad(x+1,z+1,w+1,d+1,0),'#020d1e65')
 }
 for(const u of bodies){
  const {x,z,w,d,h}=u;
  id=u.i;
  if(id>=0)hits.push([quad(x-1,z-1,w+2,d+2,h),id]);
  if(id===0&&active===4)id=4;
  const ghost=id===2&&h>90&&(active===3||preview&&(active===0||active===4))&&cy>.3;
  if(ghost){g.save();g.globalAlpha=.29}
  u.draw();if(ghost)g.restore()
 }
 if(build.psu&&movement(5)<9&&!(preview&&active===5)){id=5;connect(grade(build.psu))}
 if(n)attach(4,plumbing);
 if(running){
  g.save();
  for(const [x,z] of [[214,130],[214,136],[214,142],[45,168],[38,271],[181,273]]){
   g.shadowColor='#42ffdc';g.shadowBlur=8;
   const point=project(x,z,5);
   g.beginPath();g.arc(...point,2.4,0,Math.PI*2);g.fillStyle=reduce.matches||Math.sin(time*.008+x+z)>-.5?'#67ffdf':'#268c9f';g.fill()
  }
  g.restore()
 }
 if(active>=0&&(!build[keys[active]]||preview))indicator(active);
 if(hover>=0&&hover!==active&&!build[keys[hover]])indicator(hover);
 note(hover>=0?hover:active);
 pointIndex=-1;
}
function update(next,slot,example,run){
 const now=performance.now();
 for(let i=0;i<keys.length;i++){
   const k=keys[i],part=next?.[k];
   if(part&&part.id!==build[k]?.id){
       heightAtInstall[i]=(active===i&&preview)?movement(i):47;
       installed[i]=now;
   }
   else if(!part)installed[i]=-1e9
 }
 build={...next};active=keys.indexOf(slot);preview=active>=0?example:null;running=!!run;
 previewUntil=preview?now+3050:0;
 hover=-1;pending()
}
function tick(now){
 frame=0;if(!visible||document.hidden||covered())return;
 const dt=last?bounds(now-last,0,48):1000/60;
 const goal=build.psu||active===5?1:0;
 const moving=Math.abs(extent-goal)>.002||Math.abs(zoom-wanted)>.002;
 const recently=installed.some(t=>now-t<580);
 const floating=preview&&now<previewUntil;
 last=now;time=now;
 const speed=reduce.matches?1:1-Math.exp(-dt/80);
 zoom+=(wanted-zoom)*speed;extent+=(goal-extent)*speed;
 if(!moving||reduce.matches){zoom=wanted;extent=goal}
 // The pump turns 23/50 as fast as the fans. Wrap at their common period.
 if(running&&!reduce.matches)spin=(spin+dt*.008)%(Math.PI*100);
 paint();
 if(!reduce.matches&&(running||floating||moving||recently))pending();
 else last=0;
}
function pending(){if(!frame&&visible&&!document.hidden)frame=requestAnimationFrame(tick)}
function size(){
 if(covered())return;
 const w=c.clientWidth,h=c.clientHeight;
 if(w<1||h<1)return;
 const scale=Math.min(2,devicePixelRatio||1,Math.sqrt(1800000/(w*h)));
 if(W===w&&H===h&&dpr===scale)return;
 W=w;H=h;dpr=scale;
 c.width=Math.round(W*dpr);c.height=Math.round(H*dpr);pending()
}
function pick(x,y){
 const l=slotLabel;
 if(l&&x>=l.left&&x<=l.left+l.w&&Math.abs(y-l.top)<=16)return l.k;
 if(active>=0){
  for(const raised of [true,false]){
    const a=project(...position(active,raised));
    if(Math.hypot(x-a[0],y-a[1])<14)return active;
  }
 }
 for(let j=hits.length-1;j>=0;j--){
 const [p,k]=hits[j];let inside=false;
 for(let i=0,m=p.length-1;i<p.length;m=i++){
 const a=p[i],b=p[m];
 if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside
 }
 if(inside)return k
 }
 return -1
}
function hit(clientX,clientY){
 const r=c.getBoundingClientRect(),x=clientX-r.left,y=clientY-r.top;
 if(x<0||y<0||x>r.width||y>r.height)return null;
 const n=pick(x*W/r.width,y*H/r.height);return keys[n]||null
}
function zoomTo(n){wanted=bounds(n,.74,2.5);pending()}
function reset(){yaw=.28;pitch=.69;hover=-1;zoomTo(1)}
function control(a){
 if(a==='reset')reset();
 if(a==='in')zoomTo(wanted*1.2);
 if(a==='out')zoomTo(wanted/1.2)
}
c.style.touchAction='none';c.style.cursor='grab';
if(!c.hasAttribute('tabindex'))c.tabIndex=0;
function point(e){const r=c.getBoundingClientRect();return [(e.clientX-r.left)*W/r.width,(e.clientY-r.top)*H/r.height]}
const fingers=new Map();
let moved=false,start,span=0;
function gap(){
 const [a,b]=[...fingers.values()];return Math.max(6,Math.hypot(a[0]-b[0],a[1]-b[1]))
}
c.addEventListener('pointerdown',e=>{
 if(e.button!==0)return;
 c.setPointerCapture(e.pointerId);const p=point(e);
 fingers.set(e.pointerId,p);hover=-1;
 if(fingers.size===1){moved=false;start=p}else{moved=true;span=gap()}
 c.style.cursor='grabbing';pending()
});
c.addEventListener('pointermove',e=>{
 const [x,y]=point(e),a=fingers.get(e.pointerId);
 if(!a){
 if(fingers.size||e.pointerType==='touch')return;
 const h=pick(x,y);if(h!==hover){hover=h;c.style.cursor=h<0?'grab':'pointer';pending()}return
 }
 fingers.set(e.pointerId,[x,y]);
 if(fingers.size>1){const s=gap();zoomTo(wanted*s/span);span=s;return}
 if(!moved&&Math.hypot(x-start[0],y-start[1])<4)return;
 moved=true;yaw+=(x-a[0])*.009;pitch=bounds(pitch+(y-a[1])*.008,.06,1.23);pending()
});
function end(e){
 if(!fingers.has(e.pointerId))return;
 if(!moved&&e.type==='pointerup'){
 const k=pick(...point(e));if(k>=0&&onSlot)onSlot(keys[k])
 }
 fingers.delete(e.pointerId);if(fingers.size>1)span=gap();
 if(!fingers.size)c.style.cursor='grab'
}
for(const t of ['pointerup','pointercancel','lostpointercapture'])c.addEventListener(t,end);
c.addEventListener('pointerleave',()=>{hover=-1;pending()});
c.addEventListener('keydown',e=>{
 const key=e.key;
 if(e.altKey||e.ctrlKey||e.metaKey)return;
 if(key==='ArrowLeft'||key==='ArrowRight')yaw+=key==='ArrowLeft'?-.16:.16;
 else if(key==='ArrowUp'||key==='ArrowDown')pitch=bounds(pitch+(key==='ArrowUp'?-.12:.12),.06,1.23);
 else if(key==='+'||key==='='||key==='-')zoomTo(wanted*(key==='-'?1/1.2:1.2));
 else if(key==='Home'||key==='Escape')reset();
 else return;
 e.preventDefault();pending()
});
new ResizeObserver(size).observe(c);
if('IntersectionObserver' in window)new IntersectionObserver(list=>{
 visible=list[0].isIntersecting;if(visible)pending()
}).observe(c);
document.addEventListener('visibilitychange',pending);
dialog?.addEventListener('close',()=>{size();pending()});
size();
return {update,control,hit};
};
