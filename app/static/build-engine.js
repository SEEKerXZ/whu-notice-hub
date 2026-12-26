(function waveParts(D){
'use strict';
const slots=['cpu','ram','ssd','gpu','cooler','psu'];
const labels={board:'主板',cpu:'处理器',ram:'内存',ssd:'固态硬盘',gpu:'显卡',cooler:'散热器',psu:'电源'};
const parts=Object.fromEntries(Object.keys(labels).map(k=>[k,[]]));
const ref=n=>typeof n==='number'?`https://www.ithome.com/${String(n).padStart(7,'0').replace(/(.)(...)(...)/,'$1/$2/$3')}.htm`:n;
const data=device=>'https://opendata.blender.org/devices/'+encodeURIComponent(device)+'/';
const aliases={'微星':'MSI','铭瑄':'Maxsun','七彩虹':'Colorful iGame','华硕':'ASUS ROG','华擎':'ASRock','技嘉':'Gigabyte','金士顿':'Kingston','利民':'Thermalright','九州风神':'DeepCool','三星':'Samsung','西部数据':'Western Digital','海盗船':'Corsair','猫头鹰':'Noctua','长城':'Great Wall','光威':'Gloway','铠侠':'Kioxia','雷克沙':'Lexar','英睿达':'Crucial','闪迪':'SanDisk','乔思伯':'Jonsbo','酷冷至尊':'Cooler Master','联力':'Lian Li','宏碁掠夺者':'Predator','宏碁':'Acer','芝奇':'G.Skill','金百达':'KingBank','致态':'Zhitai','AMD':'锐龙 超威','Intel':'英特尔 酷睿 锐炫','NVIDIA':'英伟达 GeForce'};
const accents={AMD:'#fa8057',Intel:'#52adff',NVIDIA:'#94db51','微星':'#ed697e','华硕':'#b691ff','技嘉':'#71bfff','三星':'#6ca3ff','金士顿':'#fa7470','七彩虹':'#f796ce','九州风神':'#25dcc7'};
function add(key,brand,name,price,when,offer,spec,extra={}){
 const i=parts[key].length;
 const p={key,id:key+i,brand,name,full:brand+' '+name,short:name,price,when,date:when+' 国内历史价',offer:ref(offer),url:ref(offer),spec,tip:spec,
   tier:price>2800?3:price>850?2:1,tint:accents[brand]||['#32d8cf','#7fc5ff','#be9bff','#ffab6b','#47d6a5'][i%5],white:/白色|ICE|FROZEN|ULTRA-S W|樱花/.test(name),
   ...extra};
 if(p.usd)p.date=when+(key==='ram'?' 美国缺货标价':' 美国建议价')+'折算';
 p.search=[p.full,aliases[brand],p.spec,p.socket,p.mark,p.tip].join(' ').toLowerCase().replace(/[\s_-]/g,'');
 parts[key].push(Object.freeze(p));
}
for(const [brand,name,socket,gen,price,when,offer,url] of D.Board){
 const mark=name.match(/(?:X870E?|B[68][56]0|Z890)/)?.[0]||'ATX';
 add('board',brand,name,price,when,offer,`${socket} · DDR5 · M.2 Gen${gen}`,{url,socket,gen,mark,short:brand+' '+mark,tip:`ATX · ${socket} · DDR5 · 首个固态盘位最高 PCIe ${gen}.0`,...(gen===4?{date:'2023-07 海外购含税价',full:'微星 MSI '+name}:{})});
}
for(const brand of ['AMD','Intel']){
 const amd=brand==='AMD',socket=amd?'AM5':'LGA1851';
 for(const [model,cores,power,price,when,offer,median,n,fixed] of D[brand]){
   const name=(amd?'Ryzen ':'Core Ultra ')+model;
   const device=brand+' '+name+(amd?' '+cores+'-Core Processor':'');
   const url=amd?'https://www.amd.com/en/products/processors/desktops/ryzen/'+(model[2]==='9'?'9000':'7000')+'-series/amd-ryzen-'+model.toLowerCase().replace(' ','-')+'.html':'https://www.intel.com/content/www/us/en/support/articles/000099656/processors.html';
   add('cpu',brand,name,price,when,offer,`${socket} · ${cores} 核 · ${power} W`,{socket,cores,power,mark:model.split(' ').slice(1).join(' '),median,n,fixed:!!fixed,
     url:model.includes('X3D2')?ref(offer):url,source:fixed?'https://lessworklab.com/cpu-ladder/':data(device),device,
     tier:power>=150?3:power>=100?2:1,tip:`${socket} · ${cores} 核 · ${power} W ${amd?'TDP':'基础功率'}${power>=150?' · 建议高性能散热':''}`});
 }
}
for(const [brand,name,vram,tgp,required,price,when,offer,url,median,n,usd] of D.GPU){
 const device=brand==='Intel'?`Intel ${name} Graphics`:brand+(brand==='AMD'?' Radeon ':' GeForce ')+name;
 add('gpu',brand,name,price,when,offer,`${vram} GB · ${tgp} W · ${required} W 电源`,{full:device+' · '+vram+' GB',device,usd,url,vram,tgp,required,median,n,source:data(device),mark:name,tier:tgp>=280?3:tgp>=180?2:1,
   tip:`${vram} GB 显存 · ${tgp} W 板卡功耗 · 参考电源 ${required} W`});
}
for(const [brand,model,gb,rate,cl,price,when,offer,usd] of D.RAM){
 const sku=usd?'KF552C36BBEK2-'+gb:'';
 add('ram',brand,model+' '+gb+'GB',price,when,offer,`${rate} MT/s · CL${cl} · 2×${gb/2} GB`,{gb,rate,usd,mark:gb+' GB',tier:gb>=64?3:gb>=32?2:1,
   full:`${brand} ${model} ${gb}GB CL${cl} ${sku}`.trim(),url:sku?'https://www.kingston.com/datasheets/'+sku+'.pdf':ref(offer),
   short:`${brand} ${gb}GB C${cl}`,tip:`DDR5 · ${rate} MT/s · CL${cl} · 双条套装，实际频率取决于平台`});
}
for(const [brand,model,gen,rate,when,variants,offer,sheet] of D.SSD){
 for(const [tb,price,speed=rate] of variants){
 const cap=tb<1?'512GB':tb+'TB';
 add('ssd',brand,model+' '+cap,price,when,offer,`M.2 2280 · PCIe ${gen}.0`,{url:ref(sheet||offer),gen,tb,mark:model.split(' ')[0],tier:tb>=4?3:tb>=2?2:1,
   tip:`M.2 2280 · PCIe ${gen}.0${speed?' · 标称顺序读取最高 '+speed+' MB/s':''}`});
 }}
for(const [brand,name,price,spec,when,offer,radiator=0,slug,part,zol] of D.Cool){
 const url=zol?`https://${name==='AK400'?'global':'www'}.deepcool.com/products/Cooling/cpuaircoolers/${part}/${slug}.shtml`:ref(offer);
 add('cooler',brand,name,price,when,zol?'https://detail.zol.com.cn/cooling_product/index'+zol+'.shtml':offer,spec,{url,radiator,mark:radiator?radiator+' mm':name,tier:radiator===360?3:price>=200?2:1,
   tip:`${spec} · 请核对${radiator?'机箱冷排位':'风冷限高'}和扣具`,...(zol?{date:'中关村在线参考价 · 2026-12 核对'}:{})});
}
for(const [brand,model,capacity,price,eff,when,offer,usd] of D.PSU){
 const atx=usd?'3.0':'3.1';
 add('psu',brand,model+' '+capacity+'W',price,when,offer,`ATX ${atx} · ${eff}`,{usd,capacity,mark:capacity+' W',tier:capacity>=1000?3:capacity>=750?2:1,tip:`${capacity} W · ATX ${atx} · ${eff}`});
}
const all=Object.values(parts).flat(),board=parts.board[3];
function inspect(b){
 let price=(b.board||board).price;
 const missing=[],issues=[];
 for(const k of slots)if(!b[k])missing.push(k);else price+=b[k].price;
 const required=b.gpu?.required||0;
 if(b.cpu&&b.cpu.socket!==(b.board||board).socket)issues.push({key:'board',message:b.cpu.name+' 使用 '+b.cpu.socket+' 插槽，点击选择匹配的主板。'});
 if(b.psu&&b.psu.capacity<required)issues.push({key:'psu',message:b.gpu.name+' 参考电源 '+required+' W，当前仅 '+b.psu.capacity+' W。点击选配。'});
 return {price,missing,issues,required,ready:!missing.length&&!issues.length};
}
function fits(p,b){
 if(p.key==='board')return !b.cpu||p.socket===b.cpu.socket;
 if(p.key==='cpu')return p.socket===(b.board||board).socket;
 if(p.key==='psu')return !b.gpu||p.capacity>=b.gpu.required;
 if(p.key==='gpu')return !b.psu||b.psu.capacity>=p.required;
 return true;
}
const challenges=[
 {title:'精打细算',budget:7800,cpu:200,gpu:3100,ram:32,ssd:1},
 {title:'性能平衡',budget:11900,cpu:280,gpu:6100,ram:32,ssd:1},
 {title:'极限冲刺',budget:18900,cpu:550,gpu:8400,ram:64,ssd:2},
 {title:'渲染工作站',budget:29800,cpu:600,gpu:12500,ram:96,ssd:4}
];
for(const v of challenges)v.desc=`CPU ≥ ${v.cpu} · GPU ≥ ${v.gpu} · 内存 ≥ ${v.ram} GB · 硬盘 ≥ ${v.ssd} TB`;
function bench(b){
 const c=inspect(b);if(!c.ready)return null;
 return {price:c.price,cpu:b.cpu.median,gpu:b.gpu.median,ram:b.ram.gb,ssd:b.ssd.tb,required:c.required,psu:b.psu.capacity,items:[b.cpu,b.gpu],parts:[b.board.short,...slots.map(k=>b[k].short)]};
}
function gaps(r,v){
 if(!v)return [];
 const list=[];
 if(r.price>v.budget)list.push('超预算 ¥'+(r.price-v.budget).toLocaleString('zh-CN'));
 for(const [k,name] of [['cpu','CPU'],['gpu','GPU'],['ram','内存'],['ssd','硬盘']])if(r[k]<v[k])list.push(name+' 未达标');
 return list;
}
const presets=[
 ['锐龙游戏主机',3,0,2,1,4,4,2],
 ['酷睿创作主机',2,19,4,2,0,11,7],
 ['全 AMD 方案',6,2,5,10,1,8,5],
 ['锐炫小钢炮',5,20,0,3,2,1,0],
 ['双缓存旗舰',9,1,5,25,3,13,9],
 ['轻装入门',0,16,20,26,21,14,14],
 ['全能均衡',0,17,21,27,19,15,15],
 ['旗舰满配',0,18,22,28,17,16,16]
].map(([title,...ids])=>({title,build:Object.fromEntries(['board',...slots].map((k,i)=>[k,parts[k][ids[i]]]))}));
window.WaveEngine={slots,labels,parts,board,inspect,bench,challenges,presets,gaps,all,fits};
})(window.WaveCatalog);
