// Wave homepage for the tour. Geometry is continuously driven by the
// entrance spring, scroll position, pointer parallax and expanding ripples.
const TAU = Math.PI*2;
const {sin,cos,abs,pow,exp,sqrt} = Math;
const limit = x => Math.min(1, Math.max(0,x));
const mix = (a,b,t) => a + (b-a)*t;
function ease(a,b,t) {
  const u = limit((t-a)/(b-a));
  return u*u*(3-2*u);
}
const pulse = (t,center,width) => exp(-(((t-center)/width)**2));
function noise(seed) {
  return () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
function stops(g, colors) {
  for (const [p,c] of colors) g.addColorStop(p,c);
  return g;
}
function polygon(ctx, points) {
  ctx.moveTo(...points[0]);
  for (let i=1;i<points.length;i++) ctx.lineTo(...points[i]);
  ctx.closePath();
}

// Outlines in local type coordinates. The A has a separate counter.
// Vertices are extruded, lit per side and projected before the front is drawn.
const letters = [
  [0,[[[0,0],[56,0],[92,126],[131,0],[177,0],[214,126],[250,0],[305,0],
         [238,202],[191,202],[153,87],[115,202],[68,202]]]],
  [255,[[[0,202],[93,0],[155,0],[248,202],[190,202],[174,162],[74,162],[58,202]],
         [[92,120],[156,120],[124,41]]]],
  [428,[[[0,0],[60,0],[124,142],[189,0],[248,0],[154,202],[94,202]]]],
  [699,[[[0,0],[199,0],[199,45],[54,45],[54,79],[182,79],[182,122],[54,122],
         [54,157],[201,157],[201,202],[0,202]]]]
];
// Quadratic corners soften where the front and underside of the lens meet.
// The A counter is a separate, unfilled loop in the even-odd clip.
function glassPath(paths, key, radius) {
  const shape=new Path2D();
  for (const path of paths) {
    const points=path[key], n=points.length;
    const toward=(p,q)=>{
      const d=Math.hypot(q[0]-p[0],q[1]-p[1]) || 1;
      const f=Math.min(.38, radius/d);
      return [mix(p[0],q[0],f), mix(p[1],q[1],f)];
    };
    for (let i=0;i<n;i++) {
      const p=points[i], a=toward(p,points[(i+n-1)%n]), b=toward(p,points[(i+1)%n]);
      if (i===0) shape.moveTo(...a); else shape.lineTo(...a);
      shape.quadraticCurveTo(p[0],p[1],...b);
    }
    shape.closePath();
  }
  return shape;
}

function aperture(sw,sh){
  // The lens is aimed through the A's own counter, in the typeface's coordinates.
  const [offset,loops]=letters[1];
  const [l,r,tip]=loops[1];
  const half=(r[0]-l[0])*.5, height=l[1]-tip[1];
  const slope=half/height;
  const y=tip[1]+height*.72;
  // The upper corners must clear the slanted edges and the lower corners
  // must clear the bar, including the rounded bevel on narrow displays.
  const xBound=sw*.5+26, yBound=sh*.5+26;
  const across=(xBound+slope*yBound)/(slope*(y-tip[1]));
  const down=yBound/(l[1]-y);
  return {x:offset+tip[0]-450,y:y-101,through:Math.max(across,down)*1.15};
}
function perspective(p,frame) {
  // The front travels past the frame before the back. Keeping a real
  // distance between them exposes the three polished walls on approach.
  const lock=ease(0,.405,p);
  const focus=mix(1470,Math.max(2600,frame.through*52),lock);
  const travel=pow(ease(0,.976,p),1.07);
  const advance=pow(frame.through,travel);
  const distance=(focus+34)/advance-34;
  return {lock,focus,distance};
}

export function createSpace(canvas) {
  const ctx = canvas.getContext('2d',{alpha:true});
  if (!ctx) throw new Error('No 2D drawing context');
  const rand = noise(10109);
  const stars = Array.from({length:720}, () => {
    const angle = rand()*TAU, radial = sqrt(rand());
    return [cos(angle)*radial*1050,sin(angle)*radial*670,rand(),rand(),rand()];
  });
  const dust = Array.from({length:130}, () =>
    [(rand()-.5)*1950,(rand()-.5)*1020,rand(),rand()*TAU]);
  const blades = Array.from({length:110}, () => [TAU*rand(),rand(),rand()]);
  let compact=false,frame,portal;
  let width,height,scale,sw,sh,top,left,background;
  let mx=0,my=0,age=0,scroll=0,pointing=0,press=0;
  const space = document.createElement('canvas');
  // A single shared capture per frame keeps the sky and ribbons continuous
  // across all four lenses. No pixel readback, image downloads or filters.
  const transmitted=document.createElement('canvas');
  const pane=transmitted.getContext('2d',{alpha:false});
  function resize() {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    // Bound the fill rate on high-DPI and fullscreen monitors.
    const small=matchMedia('(max-width:800px), (max-width:1024px) and (pointer:coarse), (max-width:1024px) and (max-height:560px)').matches;
    const dpr=Math.min(2, Math.max(1,devicePixelRatio),
      (small?1600:2048)/Math.max(w,1), (small?1600:1280)/Math.max(h,1),
      small ? Math.sqrt(1200000/Math.max(1,w*h)) : 2);
    const targetWidth=Math.max(1,Math.round(w*dpr));
    const targetHeight=Math.max(1,Math.round(h*dpr));
    if (width && space.width===targetWidth && space.height===targetHeight && compact===small) return false;
    compact=small;
    width=canvas.width=targetWidth;
    height=canvas.height=targetHeight;
    scale = compact ? Math.min(width/1080,height/860) : Math.min(width/1580,height/745);
    sw = width/scale;
    sh = height/scale;
    frame=aperture(sw,sh);
    left = -sw/2;
    top = -sh*.41;
    transmitted.width=transmitted.height=1;
    space.width=width;
    space.height=height;
    const sky=space.getContext('2d',{alpha:false});
    sky.setTransform(scale,0,0,scale,width/2,height*.41);
    background = stops(sky.createRadialGradient(0,0,0,0,0,Math.max(935,sh*.78)),
      [[0,'#11336c'],[.27,'#071e4d'],[.58,'#031330'],[.86,'#01091d'],[1,'#000616']]);
    sky.fillStyle=background;
    sky.fillRect(left-2,top-2,sw+4,sh+4);
    // A faint, fixed emulsion keeps the gradients clean in dark areas.
    const random=noise(38317);
    sky.fillStyle='#91cfff';
    for (let i=0;i<6200;i++) {
      const x=left+sw*random(), y=top+sh*random();
      const r=random()**7*1.5+.36;
      sky.globalAlpha=.03+random()**6*.44;
      sky.fillRect(x,y,r,r);
    }
    return true;
  }
  // Soft elliptical pools of light. Drawn additively over the navy underlay.
  function glow(x,y,rx,ry,tone,power,angle=0) {
    if (power<.002 || rx<=0 || ry<=0) return;
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle);
    ctx.scale(rx,ry);
    const g=ctx.createRadialGradient(0,0,0,0,0,1);
    for (const [offset,opacity] of [[0,1],[.13,.78],[.37,.34],[.69,.08],[1,0]]) {
      g.addColorStop(offset,'rgba('+tone+','+opacity+')');
    }
    ctx.fillStyle=g;
    ctx.globalAlpha=limit(power);
    ctx.fillRect(-1,-1,2,2);
    ctx.restore();
  }
  function flare(x,y,size,power) {
    if (power<.001) return;
    glow(x,y,720*size,14*size,'29,120,255',power*.75);
    glow(x,y,550*size,2.7*size,'135,217,255',power);
    glow(x,y,164*size,54*size,'44,157,255',power*.86);
    glow(x,y,54*size,18*size,'170,242,255',power);
    glow(x,y,26*size,4*size,'255,255,255',power);
    glow(x,y,1.7*size,52*size,'144,222,255',power*.54);
  }
  function universe(t,cx,cy) {
    const ramp=ease(.25,2.92,t);
    const stop=ease(2.82,4.85,t);
    const speed=Math.max((.04+.96*ramp)*(1-stop),.89*pulse(scroll,.49,.22));
    const streak=speed**1.8;
    const travel=.115*t+.86*ramp+.37*stop+.013*age+scroll*1.29;
    const angle=.19*ramp-.22*stop+mx*.045;
    ctx.save();
    ctx.translate(cx,cy);
    ctx.rotate(angle);
    ctx.lineCap='round';
    for (const [u,v,phase,bright,layer] of stars) {
      const z=phase-travel-Math.floor(phase-travel);
      const depth=.115+z;
      const m=.64/depth;
      const x=u*m+mx*layer*38,y=v*m+my*layer*27;
      if (abs(x)>sw*.78 || abs(y)>sh*.84) continue;
      const a=(.04+bright**3*.72)*ease(1,.72,z)*ease(0,.18,z)*
        (1-stop*.51)*(.78+.22*sin(t*1.45+u+age*1.9));
      const len=.001+streak*(.09+layer*.23)*(1-z);
      ctx.strokeStyle=layer<.32?'#f5fcff':layer<.73?'#90d4ff':'#578bff';
      ctx.globalAlpha=a;
      ctx.lineWidth=.45+bright*1.38;
      ctx.beginPath();
      ctx.moveTo(x*(1-len),y*(1-len));
      ctx.lineTo(x+.5,y+.35);
      ctx.stroke();
    }
    ctx.restore();
  }

  function shafts(x,y,t,power) {
    if (power<.002) return;
    ctx.save();
    ctx.translate(x,y);
    const light=stops(ctx.createRadialGradient(0,0,18,0,0,990),
      [[0,'#c4f2ff'],[.23,'#489bffb0'],[.65,'#154ff23c'],[1,'#234aff00']]);
    ctx.fillStyle=light;
    for (const [a,r,p] of blades) {
      const angle=a+.06*t+sin(t*.66+a)*.15;
      const edge=.008+.095*r;
      const spread=670+480*p;
      ctx.globalAlpha=power*(.015+.085*p*p);
      ctx.beginPath();
      ctx.moveTo(0,0);
      ctx.lineTo(cos(angle)*spread,sin(angle)*spread);
      ctx.lineTo(cos(angle+edge)*spread,sin(angle+edge)*spread);
      ctx.fill();
    }
    ctx.restore();
  }
  // Light converges inside a twisting sleeve of ruled blue glass. Each
  // filament is sampled along its depth and mapped into perspective.
  const tunnelX=new Float64Array(63), tunnelY=new Float64Array(63);
  const c0=new Float64Array(63), s0=new Float64Array(63), radius0=new Float64Array(63);
  // Cache the angular offsets shared by every ray. The group angles
  // still move on every frame and the number of samples is unchanged.
  const cosDelta=new Float64Array(23*63), sinDelta=new Float64Array(23*63);
  for(let i=0;i<23*63;i++){
    const angle=Math.floor(i/63)/22*(.47+.35*(i%63)/62);
    cosDelta[i]=cos(angle);
    sinDelta[i]=sin(angle);
  }
  function tunnel(t,cx,cy) {
    const fade=1-ease(3.35,5.16,t);
    if (fade<.001) return;
    const push=ease(0,3.19,t), roll=.2+t*.29+.6*push;
    ctx.save();
    ctx.translate(cx,cy);
    ctx.rotate(.06*sin(t*1.35));
    ctx.lineJoin='round';
    const depthInk=stops(ctx.createRadialGradient(0,0,8,0,0,940),[
      [0,'#ffffff00'],[.06,'#cefcffaf'],[.18,'#91f6ffed'],[.29,'#1eb4ff'],
      [.46,'#2b65ffb5'],[.72,'#607bff66'],[1,'#7cbaef00']]);
    ctx.strokeStyle=depthInk;
    // Every filament shares the same displacement at each depth.
    for (let j=0;j<=62;j++) {
      const z=j/62;
      tunnelX[j]=135*z*(1-z)*sin(t*.95+4*z);
      tunnelY[j]=148*z*(1-z)*cos(t*.8+5*z);
    }
    for (let group=0;group<5;group++) {
      const base=group*TAU/5+roll;
      for (let j=0;j<=62;j++) {
        const z=j/62;
        const theta=base+.98*z+.42*sin(z*5+base+t*.39);
        c0[j]=cos(theta);s0[j]=sin(theta);
        radius0[j]=131+24*sin(4*z+group*1.5+t);
      }
      for (let line=0;line<23;line+=compact?2:1) {
        const s=line/22;
        ctx.lineWidth=line===0 ? 2.05 : .5+1.25*s;
        ctx.globalAlpha=fade*((line===0?.92:.13+.38*(1-s))*(.81+.19*sin(group+t)));
        ctx.beginPath();
        for (let j=0;j<=62;j++) {
          const z=j/62;
          const f=.11+2.7*z;
          const m=line*63+j;
          const ct=c0[j]*cosDelta[m]-s0[j]*sinDelta[m];
          const st=s0[j]*cosDelta[m]+c0[j]*sinDelta[m];
          const r=(radius0[j]+56*s*s)/f;
          const u=ct*r*(1.11+s*.15)+tunnelX[j];
          const v=st*r*.86+tunnelY[j];
          if (j===0) ctx.moveTo(u,v); else ctx.lineTo(u,v);
        }
        ctx.stroke();
      }
    }
    for (let k=0;k<14;k++) {
      const d=(k/14+2-.16*t-.65*push)%1;
      const rad=81/(d+.038);
      const angle=roll+d*1.74+k*2.399;
      const a=fade*ease(.04,.2,d)*ease(.98,.49,d);
      ctx.lineWidth=k%3===0 ? 4:1.1;
      ctx.globalAlpha=a*.58;
      ctx.beginPath();
      ctx.ellipse(0,0,rad*1.21,rad*.94,roll,angle,angle+2.25);
      ctx.stroke();
    }
    ctx.restore();
  }
  // Two flowing ribbons echo the Wave icon. The filaments approach each
  // other at the horizon and flare at the edges of the signature.
  function swell(t,strength) {
    if (strength<.002) return;
    const drift=.5*t-.65*ease(5,8,t)+age*.37+.28*mx;
    ctx.save();
    ctx.lineJoin='round';
    for (let side of [-1,1]) {
      ctx.save();
      ctx.scale(side,1);
      const edge=stops(ctx.createLinearGradient(0,0,1000,0),[
        [0,'#4b93ff00'],[.32,'#418dff44'],[.49,'#b7ffffcc'],[.59,'#4ebaff'],
        [.75,side<0?'#195ec9':'#354cdb'],[1,'#7387ff00']]);
      const glowInk=stops(ctx.createLinearGradient(0,0,930,0),[
        [0,'#004cff00'],[.37,'#017fff00'],[.58,'#0088ff'],[1,'#294eff44']]);
      for (let bank=0;bank<2;bank++) {
        const mirror=bank===0?1:-1;
        const lift=side*mirror;
        for (let i=-3;i<=39;i+=compact && i>=0 ? 2 : 1) {
          const q=Math.max(0,i)/39;
          const move=17*sin(drift+side*.4+q*1.6)+my*31+side*mx*12+press*38*sin(q*4+side);
          const y0=lift*7;
          const y1=lift*(8+move+q*10);
          const y2=lift*(68+q*77-move);
          const y3=lift*(360+side*90-340*q+move*2);
          ctx.beginPath();
          ctx.moveTo(-38,y0);
          ctx.bezierCurveTo(179,y1,274+q*71,y2,432,move+lift*(33+q*34));
          ctx.bezierCurveTo(610+q*39,move+lift*(2-57*q),612+q*113,y3*.9,1080,y3);
          ctx.strokeStyle=i<0?glowInk:edge;
          ctx.globalAlpha=limit(strength*(i<0?.072:i===0?.79:(.2+.08*sin(i*.45))*(1-q*.91))*(bank===1?.73:1));
          ctx.lineWidth=i<0 ? [90,42,19][i+3] : i===0?1.9:.9;
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    ctx.restore();
  }

  function title(t) {
    const visible=ease(2.76,3.92,t);
    if (visible===0) return;
    const pull=ease(2.63,5.65,t);
    const idle=ease(5.65,8,t);
    const travel=1-pull;
    const {lock,focus:focal,distance}=perspective(scroll,frame);
    const magnify=(1.04+(compact ? .44 : 1.36)*travel*travel-.04*idle)*(1+.034*press);
    const zoom=magnify*focal/distance;
    const rear=magnify*focal/(distance+34);
    const yaw=(-(compact ? .56 : .82)*travel+mx*.16+.014*sin(age*.61))*(1-lock);
    const pitch=(.315*travel+.032*(1-idle)-my*.105)*(1-lock);
    const roll=(-.135*travel+mx*.018)*(1-lock);
    const lightX=mix(mix(-800,1030,ease(3.85,7.25,t)),mx*623,pointing*.98);
    const centerX=travel*(compact?39:81)+mx*39;
    const centerY=travel*51+my*23+sh*.09*lock;
    const cy=cos(yaw), sy=sin(yaw), cp=cos(pitch), sp=sin(pitch), cr=cos(roll), sr=sin(roll);
    function point(x,y,z) {
      x-=frame.x*lock;
      y-=frame.y*lock;
      const a=x*cy+z*sy, b=z*cy-x*sy;
      const c=y*cp-b*sp, depth=b*cp+y*sp;
      const k=magnify*focal/Math.max(1,distance+depth);
      return [centerX+(a*cr-c*sr)*k,centerY+(a*sr+c*cr)*k,depth];
    }
    const to2=p=>[p[0],p[1]];
    const groups = letters.map(([x0,paths],idx)=>{
      const dissolve=1-ease(2.69+idx*.115,4.93+idx*.12,t);
      const shift=(idx-1.5)*(compact?27:55)*dissolve;
      const get=(x,y,z)=>point(x0+x-450+shift,y-101+(idx%2?.7:-.7)*dissolve*66,z+idx*dissolve*65);
      return paths.map(path=>({
        f:path.map(([x,y])=>get(x,y,0)),
        b:path.map(([x,y])=>get(x,y+3.5*(1-lock),34)),
      }));
    });
    portal={counter:groups[1][1],front:zoom,rear};
    // The horizon lights sit behind the type so it bends the entire beam.
    const held=ease(4.53,5.79,t);
    flare(centerX-449*zoom,centerY+3,.71,held*.73);
    flare(centerX+449*zoom,centerY+3,.63,held*.76);
    // Save only the visible neighborhood sampled by the glass. This is the
    // current frame, before adding lettering, so the effect follows the mouse.
    const tx=Math.max(0,Math.floor(width*.5+scale*(centerX-605*zoom)));
    const ty=Math.max(0,Math.floor(height*.41+scale*(centerY-227*zoom)));
    const tw=Math.min(width-tx,Math.ceil(1210*zoom*scale)+2);
    const th=Math.min(height-ty,Math.ceil(454*zoom*scale)+2);
    if (tw<=0 || th<=0) return;
    if (transmitted.width<tw || transmitted.height<th) {
      transmitted.width=Math.min(width,Math.max(transmitted.width,Math.ceil(tw/256)*256));
      transmitted.height=Math.min(height,Math.max(transmitted.height,Math.ceil(th/128)*128));
    }
    pane.drawImage(canvas,tx,ty,tw,th,0,0,tw,th);
    const ox=left+tx/scale, oy=top+ty/scale;
    const shineX=mix(-695,-190,pull)+mx*334+sin(age*.8)*33;
    const sweep=mix(-830,875,ease(3.9,7.12,t));
    const v=101*zoom;
    ctx.save();
    ctx.globalCompositeOperation='source-over';
    ctx.lineJoin='round';
    ctx.lineCap='round';
    groups.sort((a,b)=>b[0].f[0][2]-a[0].f[0][2]);
    for (const paths of groups) {
      const xs=paths[0].f.map(p=>p[0]), ys=paths[0].f.map(p=>p[1]);
      const x0=Math.min(...xs), x1=Math.max(...xs), y0=Math.min(...ys), y1=Math.max(...ys);
      const xc=(x0+x1)*.5, yc=(y0+y1)*.5, w=x1-x0, h=y1-y0;
      if (x1<left-120 || x0>left+sw+120 || y1<top-120 || y0>top+sh+120) continue;
      const front=glassPath(paths,'f',7*zoom);
      const back=glassPath(paths,'b',6*rear);
      const u=Math.max(.68,Math.min(8.5,Math.pow(h/202,.82)));
      // Lower interface. Alternating dark, blue and prismatic lines are
      // visible through the face and around the exposed edges at an angle.
      ctx.globalAlpha=visible;
      ctx.fillStyle='#03174670';
      ctx.fill(back,'evenodd');
      const baseRim=stops(ctx.createLinearGradient(x0,y0,x1,y1),[
        [0,'#88f9ff'],[.24,'#1355b8'],[.41,'#82eaff'],[.55,'#0d368b'],
        [.67,'#487cff'],[.86,'#bcdfff'],[1,'#587dfd']]);
      ctx.strokeStyle='#000f30b0';
      ctx.lineWidth=5*u;
      ctx.stroke(back);
      ctx.strokeStyle=baseRim;
      ctx.lineWidth=2.25*u;
      ctx.stroke(back);
      // The thickness is visible between two different projections. Clip
      // the inner half of each facet away to leave the centres clear.
      const shell=new Path2D();
      shell.rect(x0-170,y0-170,w+340,h+340);
      shell.addPath(front);
      ctx.save();
      ctx.clip(shell,'evenodd');
      for (const {f,b} of paths) {
        for (let i=0;i<f.length;i++) {
          const j=(i+1)%f.length;
          const a=f[i], d=b[i], edge=f[j];
          const dx=edge[0]-a[0],dy=edge[1]-a[1], len=Math.hypot(dx,dy)||1;
          const fx=dy/len,fy=-dx/len;
          const reach=(d[0]-a[0])*fx+(d[1]-a[1])*fy;
          if (reach<.2) continue;
          const g=stops(ctx.createLinearGradient(a[0],a[1],a[0]+fx*reach,a[1]+fy*reach),[
            [0,'#d4ffff86'],[.18,'#123673cc'],[.61,'#2363dc9c'],
            [.82,fx>0?'#c8bfff9f':'#70ecffd9'],[1,'#388ef973']]);
          ctx.beginPath();
          polygon(ctx,[a,edge,b[j],d].map(to2));
          ctx.fillStyle=g;
          ctx.fill();
        }
      }
      ctx.restore();

      ctx.save();
      ctx.clip(front,'evenodd');
      // Map the live environment through a slightly convex face. Offset
      // varies with local viewing angle, so the shaft steps through each
      // stroke and returns to its exact original position inside the A.
      function refract(magX,magY,dx,dy,tilt,alpha) {
        ctx.save();
        ctx.transform(1,tilt,0,1,0,-xc*tilt);
        ctx.globalAlpha=visible*alpha;
        ctx.drawImage(transmitted,0,0,tw,th,
          xc+(ox-xc)*magX+dx*u,yc+(oy-yc)*magY+dy*u,
          tw/scale*magX,th/scale*magY);
        ctx.restore();
      }
      const bend=(xc-centerX)/(450*zoom);
      const drift=11*mx+5*press;
      const slope=.104*sin(5.4*bend+.4)+mx*.052+press*.048;
      const lift=5+13*my+21*bend+2*sin(age*.9+bend*3);
      refract(1.17,1.31,drift-12*bend,lift,slope,1);
      refract(.92,.71,-drift+6*bend,-lift*.53-8,-slope*.8,.16);
      ctx.globalAlpha=visible;
      const body=stops(ctx.createLinearGradient(xc-.13*w,y0,xc+.1*w,y1),[
        [0,'#b6faff90'],[.09,'#72cdff50'],[.28,'#50a8ff33'],
        [.46,'#46ddff15'],[.65,'#1858aa18'],[.81,'#001b4930'],
        [.92,'#3776ea60'],[1,'#a4f4ff98']]);
      ctx.fillStyle=body;
      ctx.fillRect(x0,y0,w,h);
      // Softbox reflection above a curved cut-off. The sky underneath
      // remains visible through both sides of the reflection.
      const offset=yc+(10-20*my+23*bend)*u;
      const glint=stops(ctx.createLinearGradient(xc,y0,xc+.2*w,offset+.37*h),[
        [0,'#edfcff46'],[.42,'#b5ecff18'],[.77,'#9be9ff38'],[1,'#f5ffff65']]);
      ctx.beginPath();
      ctx.moveTo(x0,y0);ctx.lineTo(x1,y0);ctx.lineTo(x1,offset-.29*h);
      ctx.bezierCurveTo(x0+.77*w,offset-.27*h,x0+.23*w,offset+.23*h,x0,offset+.17*h);
      ctx.closePath();
      ctx.fillStyle=glint;
      ctx.fill();
      // A very thin second surface catches the light just below the
      // reflection. The band tapers off instead of covering the full lens.
      ctx.beginPath();
      ctx.moveTo(x0,offset+.17*h);
      ctx.bezierCurveTo(x0+.23*w,offset+.23*h,x0+.77*w,offset-.27*h,x1,offset-.29*h);
      ctx.strokeStyle=stops(ctx.createLinearGradient(x0,0,x1,0),[
        [0,'#aaf2ff00'],[.21,'#f5ffff57'],[.52,'#8fdfff14'],[.84,'#91dfff48'],[1,'#a8feff00']]);
      ctx.lineWidth=1.13*u;
      ctx.stroke();
      const reflect=stops(ctx.createLinearGradient(shineX-390,centerY-v,shineX+485,centerY+v*2.7),[
        [0,'#99e2ff00'],[.09,'#d4faff4c'],[.2,'#a8d9ff05'],[.39,'#bbf2ff08'],
        [.48,'#d0f6ff2c'],[.505,'#edffff65'],[.514,'#ddfaff24'],[.54,'#fff0'],
        [.66,'#96ccff07'],[.75,'#c4d8ff45'],[.86,'#819dff09'],[1,'#78ebff00']]);
      ctx.fillStyle=reflect;
      ctx.fillRect(x0,y0,w,h);
      const beam=stops(ctx.createLinearGradient(lightX-94,centerY-44,lightX+96,centerY+49),[
        [0,'#cff0'],[.33,'#c7f4ff18'],[.48,'#c4f4ff55'],[.535,'#f5ffff79'],
        [.61,'#f6ffff40'],[1,'#cff0']]);
      ctx.fillStyle=beam;
      ctx.fillRect(x0,y0,w,h);

      // Internal reflection on the recessed bevel. Dark contact lines
      // separate the clear centre from the bright, water-blue outer lip.
      function rim(thickness,ink,opacity=1) {
        ctx.globalAlpha=visible*opacity;
        ctx.lineWidth=thickness*u;
        ctx.strokeStyle=ink;
        ctx.stroke(front);
      }
      const edge=stops(ctx.createLinearGradient(x0+mx*24,y0,x1-mx*24,y1),[
        [0,'#fbffff'],[.17,'#91faff'],[.28,'#195abc'],[.39,'#aee5ff'],
        [.5,'#efefff'],[.61,'#ac90ff'],[.74,'#1177d8'],[.92,'#c2fdff'],[1,'#fff']]);
      rim(24,'#b7ecff',.055);
      rim(18,'#76cbff',.14);
      rim(13,edge,.39);
      rim(9,'#00163b',.69);
      rim(6,edge,.66);
      rim(3.3,'#dffbff',.83);
      ctx.save();
      ctx.translate((-1.8+mx*1.8)*u,(4.1+my*1.7)*u);
      rim(2.2,'#7dffff',.32);
      ctx.translate((4.6+mx)*u,-7.6*u);
      rim(2.8,'#bfa8ff',.39);
      ctx.restore();
      // Thin pockets of collected light on the polished return edges.
      ctx.globalCompositeOperation='lighter';
      glow(xc-w*.29+mx*15,y1-3*u,w*.47,17*u,'80,188,255',visible*.81,-.08);
      glow(xc+w*.27-mx*24,y0+2*u,w*.41,13*u,'128,217,255',visible*.79,.04);
      glow(x0+w*.83,y1-7*u,w*.18,23*u,'129,105,247',visible*.62);
      glow(sweep,yc,78*u,217*u,'135,208,253',visible*pulse(t,5.55,1.4)*.68,.33);
      // Bright points travel over individual corners rather than turning
      // the whole perimeter into a uniformly glowing white outline.
      for (const {f} of paths) {
        for (let i=0;i<f.length;i++) {
          const [x,y]=f[i], b=f[(i+1)%f.length];
          const a=Math.atan2(b[1]-y,b[0]-x);
          const lobe=.5+.5*cos(x*.026+y*.025+mx*2.8-my*1.64+age*.36);
          const energy=visible*(.13+.78*lobe**4+.42*pulse(x,lightX,95));
          if (energy<.2) continue;
          glow(x,y,43*u,8*u,'147,236,255',energy,a);
        }
      }
      ctx.restore();
      ctx.globalAlpha=visible;
      ctx.strokeStyle=edge;
      ctx.lineWidth=1.42*u;
      ctx.stroke(front);
      ctx.globalCompositeOperation='lighter';
      for (const {f} of paths) {
        for (const [x,y] of f) {
          const a=.5+.5*cos(x*.035+y*.013-mx*4+my*2+age*.34);
          if (a<.77) continue;
          const energy=visible*(a-.77)*3.7;
          glow(x,y,23*u,13*u,'38,163,255',energy);
          glow(x,y,17*u,1.8*u,'183,249,255',energy*.95,-.26);
        }
      }
      ctx.globalCompositeOperation='source-over';
    }
    ctx.restore();
    flare(lightX,centerY-100*zoom,.67,pulse(t,5.65,.74)*.65+pointing*.22);
  }

  function passThrough() {
    if (!portal || scroll<=.16) return;
    const {counter,front,rear}=portal;
    const outer=glassPath([counter],'f',7*front);
    const inner=glassPath([counter],'b',6*rear);
    const opening=ease(.175,.495,scroll);
    const energy=ease(.20,.51,scroll)*(1-ease(.82,.972,scroll));
    const c=counter.b;
    const u=Math.min(12,Math.max(1,rear*.64));
    ctx.save();
    ctx.globalCompositeOperation='source-over';
    ctx.clip(outer);
    if(energy>.001){
      // Light grazing the two glass interfaces. A soft specular band moves
      // along each of the three internal facets as they pass the camera.
      const tint=stops(ctx.createLinearGradient(c[0][0],c[2][1],c[1][0],c[0][1]),[
        [0,'#b4f7ff'],[.21,'#498cff'],[.4,'#c1edff'],[.59,'#fcffff'],
        [.73,'#b7cbff'],[.86,'#807cff'],[1,'#66dcff']]);
      ctx.strokeStyle=tint;
      ctx.lineJoin='round';
      for(const [thickness,alpha] of [[10,.08],[4,.19],[1.3,.65],[.36,.95]]) {
        ctx.lineWidth=thickness*u;
        ctx.globalAlpha=energy*alpha;
        ctx.stroke(inner);
      }
      ctx.globalCompositeOperation='lighter';
      for(let i=0;i<3;i++){
        const a=c[i], b=c[(i+1)%3];
        const k=limit((scroll-.28-i*.07)*1.89);
        const x=mix(a[0],b[0],k),y=mix(a[1],b[1],k);
        const angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
        glow(x,y,u*51,u*7,'77,180,255',energy*.55,angle);
        glow(x,y,u*26,u*.68,'187,244,255',energy*.96,angle);
      }
    }
    // Clear only the intersection of both projections. The live HTML page
    // is directly behind this canvas, with no screenshot or duplicate text.
    ctx.clip(inner);
    ctx.globalCompositeOperation='destination-out';
    ctx.globalAlpha=opening;
    ctx.fillStyle='#000';
    ctx.fillRect(left-2,top-2,sw+4,sh+4);
    ctx.restore();
  }

  function resolution(scene) {
    // Keep one full-quality sky. On slower high-DPI displays render moving
    // glass at a lower resolution, then finish at the native backing size.
    const pixels=space.width*space.height;
    const reduce=scene.lightweight && (scene.arrival<1 || scene.progress>0) && pixels>1350000;
    const ratio=reduce ? Math.sqrt(1050000/pixels) : 1;
    const w=Math.round(space.width*ratio), h=Math.round(space.height*ratio);
    if (width===w && height===h) return;
    width=canvas.width=w;
    height=canvas.height=h;
    scale=width/sw;
  }
  function release() {
    if (!width) return;
    width=height=0;
    frame=portal=background=null;
    for (const layer of [canvas,space,transmitted]) layer.width=layer.height=1;
  }
  function render(scene) {
    // After the rear bevel clears all four corners there is no foreground
    // left. Avoid rasterising enormous off-screen glass paths at the end.
    if(scene.progress>=.955){
      ctx.setTransform(1,0,0,1,0,0);
      ctx.clearRect(0,0,width,height);
      return;
    }
    if (!width) resize();
    resolution(scene);
    const free=1-ease(0,.36,scene.progress);
    portal=null;
    mx=scene.x*free;
    my=scene.y*free;
    age=scene.age;
    scroll=scene.progress;
    pointing=scene.hover*free;
    press=scene.press*free;
    // The entrance spring settles once. There is no timeline for scrolling.
    const t=.45+7.55*scene.arrival;
    const focus=ease(2.4,4.8,t);
    const align=ease(3.12,5.64,t);
    const flight=ease(.2,2.9,t);
    const flash=.78*pulse(t,3.02,.5);
    const cx=((.4+sin(t*1.33))*120-88)*(1-focus)+mx*52;
    const cy=-42*cos(t*1.6)*(1-focus)+my*27+sh*.09*ease(0,.405,scroll);
    ctx.setTransform(1,0,0,1,0,0);
    ctx.globalCompositeOperation='source-over';
    ctx.globalAlpha=1;
    ctx.drawImage(space,0,0,width,height);
    ctx.setTransform(scale,0,0,scale,width*.5,height*.41);
    ctx.globalCompositeOperation='lighter';
    glow(cx,cy,800,245,'0,45,170',.34+.11*sin(.65*t));
    glow(-495,171,520,130,'4,67,180',.27,-.28);
    glow(529,-113,560,143,'10,49,157',.26,-.43);
    glow(cx,cy,410+260*flight,280+90*flight,'0,66,178',.44*(1-focus)+.17);
    shafts(cx,cy,t+.31*age,.92+.08*flash-.38*align);
    universe(t,cx,cy);
    tunnel(t,cx,cy);
    ctx.save();
    ctx.translate(cx*.18,cy*.91);
    swell(t,(.09+.91*focus)*(1-.78*ease(.15,.62,scroll)));
    ctx.restore();
    const sx=scene.lightX*sw/2,sy=(scene.lightY*.5+.09)*sh;
    glow(sx,sy,495,365,scene.tone,.32*pointing);
    glow(sx,sy,235,121,'37,110,195',.18*pointing);
    glow(cx,cy,870,39,'48,139,255',.39+.4*flash);
    glow(cx,cy,1120,3.4,'55,186,255',.61);
    flare(cx,cy,.84+flight*.6,1.04-focus*.6);
    glow(cx,cy,120+305*flash,85+150*flash,'97,195,252',.79*(1-focus));
    title(t);
    glow(cx,cy,1030,653,'59,142,255',flash*.62);
    glow(cx,cy,784,360,'136,220,255',flash*.83);
    // A small foreground layer catches the lingering light as the camera stops.
    for (const [x,y,r,a] of dust) {
      const px=x+42*cos(a+.46*t+age*.29)+mx*74*r,py=y+46*sin(a+.45*t+age*.31)+my*58*r;
      if (abs(px)<474 && abs(py)<138 && focus>.45) continue;
      const alpha=(.08+.4*r*r)*(.7+.3*cos(t*1.27+a));
      ctx.globalAlpha=alpha;
      ctx.fillStyle=r>.74?'#74dfff':'#94b5ff';
      ctx.fillRect(px,py,1+r,1+r);
      if (r>.93) glow(px,py,13,6,'45,168,254',alpha*.38);
    }
    // Each click sends a glass ripple through the horizon.
    for (const wave of scene.waves) {
      const x=wave.x*sw/2, y=(wave.y*.5+.09)*sh;
      const r=12+(1-(1-wave.p)**2)*sw*.51;
      ctx.save();
      ctx.translate(x,y);
      ctx.globalAlpha=(1-wave.p)**2*free;
      const tint=stops(ctx.createRadialGradient(0,0,0,0,0,r),[
        [0,'#4ae9ff00'],[.74,'#61b6ff08'],[.96,'#b2dcff38'],[.992,'#92edff7c'],[1,'#c9eeff00']]);
      ctx.fillStyle=tint;
      ctx.fillRect(-r,-r,r*2,r*2);
      ctx.restore();
    }
    ctx.globalAlpha=1;
    ctx.globalCompositeOperation='source-over';
    passThrough();
  }
  return {resize,render,release};
}
