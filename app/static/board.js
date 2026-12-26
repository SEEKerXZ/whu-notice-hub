(() => {
'use strict';
const root=document.getElementById('boardLab');
if (!root) return;
const parts=[
['处理器','CPU','中央处理器','执行程序指令，协调各个部件。','处理器从缓存或内存取出指令，解码后分给运算单元。多个核心可以同时处理不同的工作。','图中露出的是金属顶盖，芯片在下方。安装时先核对插座型号、主板固件和散热器扣具。'],
['内存','DIMM','内存插槽','把正在运行的程序和数据放在处理器附近。','内存控制器通过独立通道读写内存条。相比固态硬盘，内存访问延迟更低，断电后内容会消失。','同一代内存的缺口位置固定。安装两条时，按主板手册推荐的槽位组成双通道。'],
['扩展槽','PCIe','扩展插槽','为显卡、网卡和采集卡提供高速数据通路。','PCIe 将多条双向通道组合起来。显卡常用最长的 x16 插槽，实际通道数还取决于主板布线。','优先查看靠近处理器的长槽。其他长槽可能只有 x4 带宽，也可能与固态硬盘共享通道。'],
['固态盘','M.2','固态硬盘','让系统和文件在断电后依旧保留。','图中的 NVMe 硬盘通过 PCIe 传输数据。板载控制器把读写请求分配给多颗闪存芯片。','M.2 描述外形和接口标准。选购时还要核对协议、插槽支持的长度和固定柱位置。'],
['供电模块','VRM','处理器供电','把电源送来的 12 伏转换为处理器所需的低电压。','多组开关器件交替工作，电感和电容平滑输出。处理器突然增加负载时，控制器会及时调节。','处理器旁边成排的方块是电感，金属鳍片用于散热。供电能力不能只看相数。'],
['芯片组','PCH','主板芯片组','把更多外设连接到处理器。','这块示意板中，芯片组负责部分 USB、SATA 和 PCIe 接口，多个设备共享一条通往处理器的上行链路。','散热片下方才是芯片。不同平台的接口分工不同，扩展设备较多时请查看主板框图。'],
['电源接口','ATX / EPS','主板电源','把电源供应器输出的直流电送上主板。','右侧 24 针插座为主板和扩展设备分配电力。左上角另有 8 针 CPU 电源插座，专门为处理器供电模块送电。','CPU 供电线和显卡供电线用途不同。按插头标记和电源手册接线，切勿硬插。'],
['硬盘接口','SATA','串行存储接口','连接传统机械硬盘、部分固态硬盘和光驱。','每个 SATA 接口通过一条数据线连接一台设备，硬盘还要从电源供应器单独取电。','留意 L 形防呆缺口。部分主板在特定 M.2 插槽被占用时会停用某些 SATA 接口。'],
['后置接口','I/O','后置接口区','把键盘、显示器、网线和音频设备接到电脑。','主板边缘的接口直接连到不同控制器。USB 同时提供数据和电力，网口则连接以太网控制器。','主板上的显示输出通常依赖处理器的集成显卡。使用独立显卡时，显示器一般接在显卡上。'],
['时钟电池','RTC','纽扣电池','拔掉电源后继续为实时时钟供电。','低功耗计时电路持续运行，让电脑再次开机时仍知道当前时间。现代主板固件本身保存在闪存中。','如果每次断电后系统时间都重置，可以先检查电池。更换前确认型号、极性并断开电源。'],
['风扇接口','CPU FAN','风扇插针','为散热风扇供电，同时读取和调节转速。','四针接口分别承担接地、供电、转速反馈和 PWM 控制。主板可以根据温度曲线改变风扇速度。','处理器风扇通常接 CPU_FAN。使用分线器时，确认风扇总电流未超过该接口的额定值。'],
['机箱面板','F_PANEL','前面板插针','连接机箱开机键、重启键与状态指示灯。','按下开机键时，一对开关针脚短暂接通，主板得到开机请求。另一组针脚控制电源和硬盘指示灯。','指示灯有正负极之分，机械开关通常没有。针脚排列请以具体型号的说明书为准。']
];
root.innerHTML=`
<header class="bl-head"><div><p class="bl-k">硬件解析</p><h1>3D 主板探索</h1></div>
<p>拖动旋转，点选零件了解它的作用。</p></header>
<div class="bl-layout">
<div class="bl-stage">
<canvas aria-label="可旋转的电脑主板示意模型，方向键旋转，加减键缩放，Home 键复位。也可从部件列表选择。" tabindex="0"></canvas>
<div class="bl-controls"><button data-c="reset" aria-label="复位视角" title="复位视角"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10a8 8 0 1 1 2 8M4 4v6h6"/></svg></button><button data-c="out" aria-label="缩小">−</button><button data-c="in" aria-label="放大">+</button></div>
<span class="bl-legend">ATX · 示意模型</span>
</div>
<aside class="bl-detail"><div class="bl-copy" aria-live="polite" aria-atomic="true"></div>
<div class="bl-step"><button data-c="prev">‹ 上一个</button><span></span><button data-c="next">下一个 ›</button></div></aside>
<nav class="bl-picker" aria-label="主板部件">${parts.map(([name],i)=>`<button data-id="${i}">${name}</button>`).join('')}</nav>
</div>`;
const $=s=>root.querySelector(s), c=$('canvas'), g=c.getContext('2d');
let selected=0, hover=-1, yaw=.39, pitch=.59, zoom=1, wanted=1, cx=122, cz=152, tx=cx,tz=cz;
let W,H,dpr,frame,sy,cy,sp,cp,f,ox,oy,hits=[];
const units=[], centers=[], bounds=(v,a,b)=>Math.max(a,Math.min(b,v));
// Only the latest frame participates in picking. Reuse its projected
// vertices on the next paint and keep ad-hoc pointer projections separate.
const pointPool=[];
let pointIndex=-1;
function project(x,z,h=0){
 const a=x-cx,b=z-cz,q=-a*sy+b*cy, k=f*980/(980-q*sp-h*cp);
 const i=pointIndex<0?-1:pointIndex++;
 const p=i<0?[0,0]:pointPool[i]||(pointPool[i]=[0,0]);
 p[0]=ox+(a*cy+b*sy)*k;p[1]=oy+(q*cp-h*sp)*k;
 return p;
}
const dark='#0e1928',blue='#3288e6',edge='#bbccda',steel='#75899e',silver='#e0eaf2',gold='#deb365',ink='#293e53',pcb='#153652';
function unit(id,x,z,w,d,h,build){
 const u={id,x,z,w,d,h,build};
 units.push(u);
 if(id>=0&&!centers[id]) centers[id]=[x+w/2,z+d/2,h];
}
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
function text(t,x,z,y,size,color){
 const a=project(x,z,y),b=project(x+1,z,y),d=project(x,z+1,y);
 g.save();g.transform((b[0]-a[0])/4,(b[1]-a[1])/4,(d[0]-a[0])/4,(d[1]-a[1])/4,...a);
 g.textAlign='center';g.textBaseline='middle';g.fillStyle=color;g.font='bold '+(size*4)+'px Arial';g.fillText(t,0,0);g.restore();
}

// Dimensions in millimetres. Heights are exaggerated slightly for legibility.
unit(0,70,45,72,75,11,()=>{
 box(70,45,72,75,3,0,steel,edge);
 box(72,47,68,71,2,3,ink);
 box(75,49,62,67,2,5,silver);
 box(79,54,54,56,1,7,'#0b756b',gold);
 box(82,56,48,52,3,8,'#d9e4ec','#fff');
 box(82,56,48,3,.1,11,'#f6fdff');
 for(const x of [75,137])for(const z of [50,114])disk(x,z,2.3,1,6,steel);
 box(143,51,1.8,62,2,6,edge);
 box(137,111,8,2,2,6,silver);
 text('CPU',106,79,11.2,10,ink);text('W A V E',106,92,11.2,4,steel);
 path([project(84,58,11.2),project(89,58,11.2),project(84,63,11.2)],gold);
});
for(let i of [1,3,0,2]){
 const x=156+i*14;
 unit(1,x,14,9,137,i%2?29:7,()=>{
 box(x,16,9,133,6,0,i%2?steel:ink,edge);
 box(x+3,17,3,131,.4,6,dark);
 for(const z of [11,147])box(x,z,9,6,8,0,silver);
 if(i%2){
 box(x+2,19,5,126,21,6,ink,edge);
 box(x+1,20,7,124,3,26,blue);
 box(x+2,22,5,120,1,29,'#a2eaff');
 for(let j=0;j<8;j++) for(const side of [x+1,x+6])box(side,23+15*j,2,11,13,9,'#405875');
 }else for(let k=0;k<28;k++)box(x+3,20+4.5*k,1,2,0,6.6,gold);
 });
}
for(const z of [179,248,221]){
 const w=z===221?42:118;
 unit(2,33,z,w,12,9,()=>{
 box(33,z,w,12,8,0,z===179?edge:ink,steel);
 box(35,z+2,w-4,8,1,8,dark);
 for(let i=0;i<w-8;i+=3)box(37+i,z+4,1.4,2,0,9,gold);
 box(51,z+2,2,8,.1,9,steel);
 if(w>60)box(33+w-5,z-1,10,14,10,0,blue,edge);
 text(w<60?'PCIe x1':'PCIe x16',56,z-5,.2,3.7,edge)
 });
}
unit(3,47,139,95,24,6,()=>{
 box(131,139,11,24,6,0,ink,steel);
 box(47,140,88,22,2,2,'#176369',gold);
 for(let k=0;k<4;k++)box(57+18*k,143,15,16,2,4,dark,steel);
 disk(51,151,2.7,1,4,edge);
 text('M.2',100,133,.1,5,silver);
 text('NVMe',118,151,6.3,3.6,silver);
});
function fins(x,z,w,d,h,horiz){
 box(x,z,w,d,h-4,0,ink,steel);
 for(let n=1;n<(horiz?w:d)-1;n+=3.6)
 box(x+(horiz?n:0),z+(horiz?0:n),horiz?2.4:w,horiz?d:2.4,5,h-4,steel,edge);
}
unit(4,32,33,33,94,18,()=>{
 fins(32,33,18,94,17,false);
 for(let n=0;n<8;n++){box(52,35+11*n,11,9,8,0,steel,edge);disk(66,39+11*n,2.6,7,0,edge)}
});
unit(4,65,8,68,30,15,()=>{
 fins(65,8,68,16,15,true);
 for(let n=0;n<6;n++)box(66+n*11,27,9,10,8,0,steel,edge)
});
unit(5,166,177,47,53,10,()=>{
 fins(166,177,47,53,9,false);
 box(172,181,35,45,2,9,ink,steel);box(173,181,33,3,1,11,blue);
 text('WAVE',189,200,11.1,7,silver);text('P C H',189,212,11.1,3.5,edge)
});
function power(x,z,n,horiz){
 const w=horiz?6*n+3:15,d=horiz?15:6*n+3;
 unit(6,x,z,w,d,15,()=>{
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
 unit(7,219,z,21,15,15,()=>{
 box(219,z,21,15,15,0,'#367cbe',edge);
 box(221,z+2,17,11,.2,15,ink);
 box(224,z+4,10,2,.2,15.3,gold);box(233,z+5,2,4,.2,15.3,gold);
 });
}
for(const [z,h,d,col] of [[14,18,20,ink],[36,25,24,blue],[62,23,24,blue],[88,27,23,ink],[113,26,29,steel]]){
 unit(8,0,z,24,d,h,()=>{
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
unit(9,117,204,30,30,7,()=>{
 disk(132,219,15,4,0,dark);disk(132,219,13,3,4,silver);disk(132,219,11,.2,7,edge);
 text('+',132,217,7.5,10,ink);text('2032',132,225,7.5,4,ink)
});
function pins(idx,x,z,n,m,label){
 unit(idx,x,z,n*4+2,m*4+2,8,()=>{
 box(x,z,n*4+2,m*4+2,2,0,idx===10?edge:ink,steel);
 for(let i=0;i<n;i++)for(let j=0;j<m;j++)
 box(x+2+i*4,z+2+j*4,1.4,1.4,6,2,gold);
 text(label,x+n*2,z-5,.3,3.8,silver);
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
 box(0,0,244,305,4,-4,pcb,'#5793a5');
 for(const [x,z,s,dx,dz,count] of [[74,107,1,37,69,17],[131,75,1,25,60,9],[170,201,1,-30,65,10],[89,234,1,-29,40,13],[42,39,1,15,88,8],[186,221,1,12,56,7],[148,149,1,20,53,12],[12,141,1,8,138,7],[197,17,1,14,142,10]]){
 for(let i=0;i<count;i++){
 const a=x+1.6*i,b=z+dz*.27+1.1*i;
 path([project(a,z),project(a,b),project(a+dx,b+Math.abs(dx)*.65),project(a+dx,z+dz)],null,i%5?'#386378':'#688b89',.55)
 }
 }
 for(const x of [9,153,235])for(const z of [6,166,296]){
 disk(x,z,4,.4,0,gold);disk(x,z,2.2,0,.5,dark)
 }
 for(let i=0;i<105;i++){
 const x=22+(i*47)%205,z=20+(i*79)%253;
 path(quad(x,z,3,1.6,.1),i%4?'#748694':'#c5b482')
 }
 text('W A V E   /   A T X',80,273,.4,5,silver);
 text('DDR',181,161,.4,5,silver)
}

function label(k){
 const [x,y]=project(...centers[k]),name=parts[k][0];
 if(x<0||y<0||x>W||y>H)return;
 g.font='600 13px system-ui,sans-serif';
 const w=g.measureText(name).width+24, side=x<W*.5?-1:1;
 const left=side<0?12:W-w-12, top=bounds(y+(y<H*.5?53:-61),70,H-26);
 const end=side<0?left+w:left;
 g.save();
 path([[x,y],[(x+end)/2,top],[end,top]],null,'#f9ffffcc',2.7);
 path([[x,y],[(x+end)/2,top],[end,top]],null,'#0783e7',1.3);
 for(let r of [10,6,3]){g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=r===10?'#34b8ff66':r===6?'white':'#006fda';g.fill()}
 g.fillStyle='#0565bd';g.beginPath();
 if(g.roundRect)g.roundRect(left,top-14,w,28,14);else g.rect(left,top-14,w,28);
 g.fill();g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle';g.fillText(name,left+w/2,top+.5);g.restore()
}
function paint(){
 pointIndex=0;
 sy=Math.sin(yaw);cy=Math.cos(yaw);sp=Math.sin(pitch);cp=Math.cos(pitch);
 f=1;ox=oy=0;
 const q=quad(0,0,244,305,0).concat(quad(0,0,244,305,29));
 const a=q.map(p=>p[0]),b=q.map(p=>p[1]);
 f=zoom*Math.min((W-30)/(Math.max(...a)-Math.min(...a)),(H-70)/(Math.max(...b)-Math.min(...b)));
 ox=W/2;oy=H/2+10;
 hits.length=0;g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,H);
 g.lineJoin='round';deck();
 const depth=u=>-(u.x+u.w/2)*sy+(u.z+u.d/2)*cy;
 units.sort((a,b)=>depth(a)-depth(b));
 for(const u of units){
 const {x,z,w,d}=u;path(quad(x+1,z+1,w+1,d+1,0),'#020d1e65');
 }
 for(const u of units){
 const {x,z,w,d,h}=u;
 id=u.id;
 if(id===10||id===11)hits.push([quad(x-2,z-2,w+4,d+4,h),id]);
 const hot=id===selected||id===hover&&id>=0;
 if(hot){
 const q=quad(x-2,z-2,w+4,d+4,.5);
 g.save();g.shadowColor='#59e4ff';g.shadowBlur=10;
 path(q,'#00aaff80','#9af5ff',1.6);g.restore()
 }
 u.build();
 if(hot){
 const q=quad(x-.7,z-.7,w+1.4,d+1.4,h);
 path(q,id===selected?'#1aa5ff29':'#5ff7ea20',id===selected?'#68efff':'#fff',1.45)
 }
 }
 label(hover>=0?hover:selected);
 pointIndex=-1;
}
let last=0,visible=true;
const reduce=matchMedia('(prefers-reduced-motion:reduce)');
function tick(now){
 frame=0;if(!visible||document.hidden||!W||!H)return;
 const elapsed=last?bounds(now-last,0,48):1000/60;
 const k=reduce.matches?1:1-Math.exp(-elapsed/72);last=now;
 cx+=(tx-cx)*k;cz+=(tz-cz)*k;zoom+=(wanted-zoom)*k;
 if(Math.abs(tx-cx)+Math.abs(tz-cz)+50*Math.abs(zoom-wanted)>.1)pending();
 else {cx=tx;cz=tz;zoom=wanted;last=0}
 paint()
}
function pending(){if(!frame&&visible&&!document.hidden)frame=requestAnimationFrame(tick)}
function size(){
 const w=c.clientWidth,h=c.clientHeight;
 if(w<1||h<1)return;
 const scale=Math.min(2,devicePixelRatio||1,Math.sqrt(1800000/(w*h)));
 if(W===w&&H===h&&dpr===scale)return;
 W=w;H=h;dpr=scale;
 c.width=Math.round(W*dpr);c.height=Math.round(H*dpr);pending()
}
function hit(x,y){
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
function zoomTo(n){
 wanted=bounds(n,.78,2.6);
 const a=centers[selected],amt=bounds((wanted-1)*1.25,0,.97);
 tx=122+(a[0]-122)*amt;tz=152+(a[1]-152)*amt;
 $('[data-c=in]').disabled=wanted>=2.6;
 $('[data-c=out]').disabled=wanted<=.78;
 pending()
}
function select(n,focus=true){
 selected=(n+parts.length)%parts.length;
 const [,code,name,desc,why,tip]=parts[selected];
 $('.bl-copy').innerHTML=`<p class="bl-k">${code}</p><h2>${name}</h2><p class="bl-desc">${desc}</p><h3>怎样工作</h3><p>${why}</p><h3>装机时留意</h3><p>${tip}</p>`;
 $('.bl-step span').textContent=(selected+1)+' / '+parts.length;
 root.querySelectorAll('button[data-id]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.id===selected)));
 hover=-1;zoomTo(focus?Math.max(wanted,1.1):1)
}
function reset(){yaw=.39;pitch=.59;hover=-1;zoomTo(1)}
root.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||!root.contains(b))return;
 if(b.dataset.id!==undefined)return select(+b.dataset.id);
 const action=b.dataset.c;
 if(action==='out'||action==='in')zoomTo(wanted*(action==='out'?1/1.2:1.2));
 if(action==='reset')reset();
 if(action==='prev'||action==='next')select(selected+(action==='next'?1:-1))
});
function point(e){const r=c.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]}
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
 const h=hit(x,y);if(h!==hover){hover=h;c.style.cursor=h<0?'grab':'pointer';pending()}return
 }
 fingers.set(e.pointerId,[x,y]);
 if(fingers.size>1){const s=gap();zoomTo(wanted*s/span);span=s;return}
 if(!moved&&Math.hypot(x-start[0],y-start[1])<4)return;
 moved=true;yaw+=(x-a[0])*.009;pitch=bounds(pitch+(y-a[1])*.008,.06,1.23);pending()
});
function end(e){
 if(!fingers.has(e.pointerId))return;
 if(!moved&&e.type==='pointerup'){
 const k=hit(...point(e));if(k>=0)select(k)
 }
 fingers.delete(e.pointerId);if(!fingers.size)c.style.cursor='grab'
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
if('IntersectionObserver' in window)new IntersectionObserver(entries=>{
 visible=entries[0].isIntersecting;
 if(visible)pending()
}).observe(c);
document.addEventListener('visibilitychange',pending);
size();select(0,false)
})();
