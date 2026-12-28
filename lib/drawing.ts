// Parametric top-view drawing of the drone (SVG, drawn imperatively). Geometry only.
// @ts-nocheck
export interface DrawOpts {
  propMm: number; n: number; sel: string | null;
  onPick: (id: string | null) => void;
  labels?: Partial<Record<"frame"|"motor"|"prop"|"esc"|"fc"|"battery", [string, string]>>;
  name?: string;
  /** wheelbase from the engine, so the drawing and the numbers agree */
  wbMm?: number;
  /** thumbnail: no stickers, title block, scale bar or banana */
  mini?: boolean;
  /** small screens: numbered badges on the parts instead of stickers, cropped to the drone */
  compact?: boolean;
  /** big screens: the drone in the middle of a wide sheet, stickers on both sides, drawn larger the bigger the drone is */
  wide?: boolean;
  /** one angle per motor (radians) while arms are moving; evenly spaced when left out */
  angles?: number[];
  /** blade rotation in degrees, for the moment after a change */
  spin?: number;
  /** battery cells to draw; two plain straps when left out */
  cells?: number;
  /** battery lead diameter, drawn to scale */
  leadMm?: number;
}
export const MM = 25.4;
const NS="http://www.w3.org/2000/svg";

// ---- helpers
let svg!: SVGSVGElement;
function el(tag:string,attrs:Record<string,any>,parent?:Element):SVGElement{const e=document.createElementNS(NS,tag);for(const k in attrs)e.setAttribute(k,String(attrs[k]));(parent||svg).appendChild(e);return e}
function txt(s:string,x:number,y:number,o?:Record<string,any>,parent?:Element){const t=el("text",Object.assign({x,y,"font-size":13},o||{}),parent);t.textContent=s;return t}
const f1=(v:number)=>(Math.round(v*10)/10).toString();
function fmtMm(mm:number){return mm>=1000?f1(mm/1000)+" m":Math.round(mm)+" mm"}

// ---- geometry (all in mm, drone centred on 0,0, front = up)
function geometry(n:number, prop:number, wbMm?:number, angles?:number[]){
  const gap=1.2;                                   // prop-to-prop clearance factor
  const wb=wbMm&&wbMm>0?wbMm:prop*gap/Math.sin(Math.PI/n);           // motor-to-motor across the diagonal
  const R=wb/2;
  const motors=[];
  for(let i=0;i<(angles?angles.length:n);i++){
    const a=angles?angles[i]:(-90+180/n+i*360/n)*Math.PI/180;
    motors.push({x:R*Math.cos(a),y:R*Math.sin(a),cw:i%2===0,a});
  }
  return {n,prop,wb,R,motors,
    armW:Math.max(prop*0.07,2),
    motorD:Math.max(prop*0.2,4),
    bodyR:wb*0.19};
}

// ---- reference object (banana, 190 mm) so you can feel the scale
function banana(g:Element,s:number,cx:number,cy:number){
  const L=190*s;
  const p=el("path",{d:`M ${cx-L/2} ${cy} Q ${cx} ${cy+L*0.42} ${cx+L/2} ${cy-L*0.12} Q ${cx} ${cy+L*0.22} ${cx-L/2} ${cy} Z`,
    fill:"none",stroke:"var(--ink)","stroke-width":1.5,"stroke-linejoin":"round"},g);
  txt("banana, 190 mm",cx,cy+L*0.42+18,{"text-anchor":"middle","font-size":12,fill:"var(--mute)"},g).style.fill="var(--mute)";
  return p;
}

// ---- main draw
export function drawDrone(svgEl: SVGSVGElement, o: DrawOpts){
  svg=svgEl;
  // the drawing is rebuilt on every change: put keyboard focus back on the part that had it
  const act=document.activeElement, focused=act&&svg.contains(act)?act.getAttribute("aria-label"):null;
  while(svg.firstChild)svg.removeChild(svg.firstChild);
  const g=geometry(o.n,o.propMm,o.wbMm,o.angles);
  const state={sel:o.sel};
  // on the wide sheet a bigger drone is also drawn bigger (1.2" to 40", log scale)
  const grow=Math.min(1,Math.max(0,Math.log(g.prop/MM/1.2)/Math.log(40/1.2)));
  const CX=o.wide?620:330, CY=o.wide?296:330, FIT=o.wide?560*(0.74+0.26*grow):470; // drone circle fits FIT px
  const s=FIT/(g.wb+g.prop);                       // px per mm
  const X=x=>CX+x*s, Y=y=>CY+y*s;

  const pick=(id:string)=>o.onPick(state.sel===id?null:id);
    const sel=(id:string)=>state.sel===id;
  
  // title block
  const tb=el("g",{class:"tb"});
  el("rect",{x:640,y:560,width:340,height:60,fill:"none",stroke:"var(--ink)","stroke-width":1.5},tb);
  el("line",{x1:640,y1:588,x2:980,y2:588,stroke:"var(--ink)","stroke-width":1},tb);
  txt(o.name||"DRONE (name not decided)",650,579,{"font-size":13,"font-weight":600},tb);
  txt(`${g.n} MOTORS   ·   REV A   ·   ${new Date().toISOString().slice(0,10)}`,650,607,{"font-size":12},tb);

  // draft layers: arms, props, motors, body, stack, battery
  // everything that flies sits in one group, above its own shadow
  const shadow=el("g",{class:"shadow"}), craft=el("g",{class:"craft",style:`transform-origin:${CX}px ${CY}px`});
  if(!o.mini){el("circle",{cx:X(0),cy:Y(0),r:g.bodyR*s},shadow);g.motors.forEach(m=>el("circle",{cx:X(m.x),cy:Y(m.y),r:g.prop/2*s*0.96},shadow));}
  const layer={};
  ["arms","props","body","stack","battery","motors"].forEach(k=>layer[k]=el("g",{},craft));
  layer.dims=el("g",{class:"dims"});

  // arms
  g.motors.forEach(m=>{
    const w=g.armW*s;
    el("rect",{x:X(0),y:Y(0)-w/2,width:g.R*s,height:w,fill:sel("frame")?"var(--accent)":"var(--paper)",stroke:"var(--ink)","stroke-width":1.5,transform:`rotate(${Math.atan2(m.y,m.x)*180/Math.PI} ${X(0)} ${Y(0)})`},layer.arms);
  });
  // body plate
  const body=el("circle",{cx:X(0),cy:Y(0),r:g.bodyR*s,fill:sel("frame")?"var(--accent)":"var(--paper)",stroke:"var(--ink)","stroke-width":1.5},layer.body);
  el("circle",{cx:X(0),cy:Y(0),r:g.bodyR*s*0.82,fill:"none",stroke:"var(--ink)","stroke-width":1,"stroke-dasharray":"3 3"},layer.body);

  // props: dashed disc + two blades + spin arrow
  g.motors.forEach(m=>{
    const r=g.prop/2*s, cx=X(m.x), cy=Y(m.y);
    const grp=el("g",{transform:`rotate(${(m.a*180/Math.PI)+90} ${cx} ${cy})`},layer.props);
    el("circle",{cx,cy,r,fill:sel("prop")?"rgba(255,212,0,.35)":"none",stroke:"var(--ink)","stroke-width":1,"stroke-dasharray":"6 4"},grp);
    const blades=el("g",{class:"blades",style:`transform-origin:${cx}px ${cy}px;animation-direction:${m.cw?"normal":"reverse"}`},grp);
    [0,180].forEach(rot=>{
      el("path",{d:`M ${cx} ${cy} C ${cx+r*0.25} ${cy-r*0.14} ${cx+r*0.8} ${cy-r*0.16} ${cx+r} ${cy-r*0.04} C ${cx+r*0.8} ${cy+r*0.1} ${cx+r*0.3} ${cy+r*0.1} ${cx} ${cy} Z`,
        fill:"none",stroke:"var(--ink)","stroke-width":1.5,transform:`rotate(${rot+(m.cw?1:-1)*(o.spin||0)} ${cx} ${cy})`},blades);
    });
  });

  // motors
  g.motors.forEach(m=>{
    const r=g.motorD/2*s;
    el("circle",{cx:X(m.x),cy:Y(m.y),r,fill:sel("motor")?"var(--accent)":"var(--paper)",stroke:"var(--ink)","stroke-width":1.5},layer.motors);
    el("circle",{cx:X(m.x),cy:Y(m.y),r:r*0.35,fill:"var(--ink)"},layer.motors);
  });

  // ESC + FC stack (square plates), battery
  const fcS=g.wb*0.15*s;
  const esc=el("rect",{x:X(0)-fcS/2+fcS*0.1,y:Y(-g.wb*0.04)-fcS/2+fcS*0.1,width:fcS,height:fcS,fill:sel("esc")?"var(--accent)":"var(--paper)",stroke:"var(--ink)","stroke-width":1.5,"stroke-dasharray":"4 3"},layer.stack);
  const fc=el("rect",{x:X(0)-fcS/2,y:Y(-g.wb*0.04)-fcS/2,width:fcS,height:fcS,fill:sel("fc")?"var(--accent)":"var(--paper)",stroke:"var(--ink)","stroke-width":1.5},layer.stack);
  // mounting holes
  [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([a,b])=>el("circle",{cx:X(0)+a*fcS*0.38,cy:Y(-g.wb*0.04)+b*fcS*0.38,r:Math.max(fcS*0.04,1),fill:"none",stroke:"var(--ink)","stroke-width":1},layer.stack));
  const bw=g.wb*0.14*s, bl=g.wb*0.36*s, by=Y(g.wb*0.1);
  // battery leads, to scale but never too thin to see
  if(o.leadMm){const lw=Math.max(o.leadMm*s,1.5), top=Y(-g.wb*0.04)+fcS/2;
    [-1,1].forEach(k=>el("line",{x1:X(0)+k*bw*0.28,y1:top,x2:X(0)+k*bw*0.28,y2:by,stroke:"var(--ink)","stroke-width":lw},layer.battery));}
  const bat=el("rect",{x:X(0)-bw/2,y:by,width:bw,height:bl,rx:2,fill:sel("battery")?"var(--accent)":"var(--paper)",stroke:"var(--ink)","stroke-width":1.5},layer.battery);
  if(!o.mini)el("rect",{class:"charge",x:X(0)-bw/2,y:by,width:bw,height:bl,style:`transform-origin:${X(0)}px ${by+bl}px`},layer.battery);
  const cuts=o.cells?Array.from({length:Math.max(0,Math.ceil(o.cells)-1)},(_,i)=>(i+1)/o.cells):[0.3,0.7];
  cuts.forEach(k=>el("line",{x1:X(0)-bw/2,y1:by+bl*k,x2:X(0)+bw/2,y2:by+bl*k,stroke:"var(--ink)","stroke-width":1},layer.battery));

  // dimension lines: wheelbase (across two opposite-ish motors) and prop diameter
  const dimStyle={stroke:"var(--ink)","stroke-width":1,fill:"none"};
  const arrow=(x,y,ang,grp)=>{const L=7,w=3;const c=Math.cos(ang),sn=Math.sin(ang);
    el("path",{d:`M ${x} ${y} L ${x-L*c-w*sn} ${y-L*sn+w*c} L ${x-L*c+w*sn} ${y-L*sn-w*c} Z`,fill:"var(--ink)"},grp)};
  function dim(x1,y1,x2,y2,label,off,grp,anchorAt){
    const dx=x2-x1,dy=y2-y1,len=Math.hypot(dx,dy),ux=dx/len,uy=dy/len,nx=-uy*off,ny=ux*off;
    el("line",{x1:x1,y1:y1,x2:x1+nx*1.15,y2:y1+ny*1.15,stroke:"var(--ink)","stroke-width":1},grp);
    el("line",{x1:x2,y1:y2,x2:x2+nx*1.15,y2:y2+ny*1.15,stroke:"var(--ink)","stroke-width":1},grp);
    const ax=x1+nx,ay=y1+ny,bx=x2+nx,by2=y2+ny;
    el("line",{x1:ax,y1:ay,x2:bx,y2:by2,stroke:"var(--ink)","stroke-width":1},grp);
    const ang=Math.atan2(dy,dx);arrow(ax,ay,ang+Math.PI,grp);arrow(bx,by2,ang,grp);
    const k=anchorAt==null?0.5:anchorAt;
    const mx=ax+(bx-ax)*k,my=ay+(by2-ay)*k;
    const t=txt(label,mx,my-4,{"text-anchor":"middle","font-size":12,stroke:"var(--paper)","stroke-width":4,"paint-order":"stroke"},grp);
    let deg=ang*180/Math.PI;if(deg>90||deg<-90)deg+=180;t.setAttribute("transform",`rotate(${deg} ${mx} ${my})`);
  }
  // wheelbase across the diagonal: motor 0 to motor n/2
  const m0=g.motors[0], m1=g.motors[g.motors.length/2];
  dim(X(m0.x),Y(m0.y),X(m1.x),Y(m1.y),"wheelbase "+fmtMm(g.wb),0,layer.dims,0.22);
  // prop diameter below the lowest-left motor
  const pm=g.motors.reduce((a,b)=>b.y>a.y?b:a);
  const py=Y(pm.y)+g.prop/2*s;
  dim(X(pm.x)-g.prop/2*s,py,X(pm.x)+g.prop/2*s,py,"prop "+f1(g.prop/MM)+'" · '+fmtMm(g.prop),18,layer.dims);

  // reference + scale bar
  const refS=190*s;
  if(!o.mini && refS>45 && refS<(o.wide?230:FIT*0.5)) banana(svg,s,o.wide?1216-refS/2:CX-FIT/2+refS/2-30,o.wide?462:CY+FIT/2-22);
  // scale bar: pick nice mm
  const nice=[1,2,5,10,20,50,100,200,500,1000].find(v=>v*s>=70)||1000;
  const sbx=o.wide?24:36, sby=o.wide?572:624;
  if(!o.mini){
  el("line",{x1:sbx,y1:sby,x2:sbx+nice*s,y2:sby,stroke:"var(--ink)","stroke-width":1.5},svg);
  el("line",{x1:sbx,y1:sby-5,x2:sbx,y2:sby+5,stroke:"var(--ink)","stroke-width":1.5},svg);
  el("line",{x1:sbx+nice*s,y1:sby-5,x2:sbx+nice*s,y2:sby+5,stroke:"var(--ink)","stroke-width":1.5},svg);
  txt(fmtMm(nice),sbx+nice*s+8,sby+4,{"font-size":12},svg);
  }

  // ---- labels (numbered callouts + stickers on the right)
  const list=[
    {id:"frame",  n:1,name:"Frame",   a:[X(g.motors[0].x*0.5),Y(g.motors[0].y*0.5)],  l:[`${g.n} arms`,`wheelbase ${fmtMm(g.wb)}`]},
    {id:"motor",  n:2,name:"Motor",   a:[X(g.motors[0].x),Y(g.motors[0].y)],           l:[`${g.n} motors`,`bell about ${fmtMm(g.motorD)} (est.)`]},
    {id:"prop",   n:3,name:"Propeller",a:[X(g.motors[0].x)+g.prop/2*s*0.7,Y(g.motors[0].y)-g.prop/2*s*0.7],l:[f1(g.prop/MM)+'" · '+fmtMm(g.prop),`${g.n/2} CW + ${g.n/2} CCW`]},
    {id:"esc",    n:4,name:"ESC",     a:[X(0)+fcS*0.6,Y(-g.wb*0.04)+fcS*0.6],         l:["under the flight controller","rating set in step 3"]},
    {id:"fc",     n:5,name:"Flight controller",a:[X(0)+fcS/2,Y(-g.wb*0.04)-fcS*0.2],l:["stack mount, front of the body","firmware set in step 3"]},
    {id:"battery",n:6,name:"Battery", a:[X(0)+bw/2,by+bl*0.5],                          l:["strapped on the rear","cells set in step 3"]},
  ];
  const lx=660, lw=320, top=40, step=86;
  list.forEach(p=>{const L=o.labels&&o.labels[p.id];if(L)p.l=L});
  const SW=248, SH=74;
  if(o.wide){ // three stickers each side, each pointing at the nearest copy of its part
    const last=g.motors[g.motors.length-1];
    list[0].a=[X(last.x*0.55),Y(last.y*0.55)];
    list[4].a=[X(0)-fcS/2,Y(-g.wb*0.04)];
    list[5].a=[X(0)-bw/2,by+bl*0.6];
    const spot={frame:[24,24],fc:[24,190],battery:[24,356],prop:[968,24],motor:[968,190],esc:[968,356]};
    list.forEach(p=>p.at=spot[p.id]);
  }
  list.sort((p,q)=>p.a[1]-q.a[1]);
  list.forEach((p,i)=>{
    const y=top+i*step, on=sel(p.id);
    if(o.compact){
      const grp=el("g",{class:"part",tabindex:0,role:"button","aria-pressed":on,"aria-label":p.name});
      grp.addEventListener("click",()=>pick(p.id));
      grp.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();pick(p.id)}});
      const bx=p.a[0], by=p.a[1];
      el("circle",{cx:bx,cy:by,r:15,fill:on?"#ffd400":"var(--paper)",stroke:"var(--ink)","stroke-width":1.5},grp);
      const nt=txt(String(p.n),bx,by+5,{"text-anchor":"middle","font-size":14,"font-weight":700},grp);nt.style.fill=on?"#1a1b1d":"var(--ink)";
      el("circle",{class:"hit",cx:bx,cy:by,r:24},grp);
      return;
    }
    const grp=el("g",{class:"part",tabindex:0,role:"button","aria-pressed":on,"aria-label":p.name});
    grp.addEventListener("click",()=>pick(p.id));
    grp.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();pick(p.id)}});
    if(o.wide){
      const [bx,by0]=p.at, left=bx<CX, edge=left?bx+SW:bx, ly=by0+22, [ax,ay]=p.a;
      el("polyline",{points:`${ax},${ay} ${left?edge+44:edge-44},${ly} ${edge},${ly}`,fill:"none",stroke:"var(--ink)","stroke-width":on?2.5:1},grp);
      el("circle",{cx:ax,cy:ay,r:on?5:3.5,fill:on?"#ffd400":"var(--ink)",stroke:"var(--ink)","stroke-width":1.5},grp);
      el("rect",{class:"sticker",x:bx,y:by0,width:SW,height:SH},grp).style.fill=on?"#ffd400":"var(--paper)";
      const short=(t:string)=>t.length>33?t.slice(0,32).trimEnd()+"…":t;
      const ts=[txt(p.name,bx+12,by0+24,{"font-size":17,"font-weight":700},grp),txt(short(p.l[0]),bx+12,by0+44,{"font-size":13.5},grp),txt(short(p.l[1]),bx+12,by0+62,{"font-size":13.5},grp)];
      if(on)ts.forEach(t=>t.style.fill="#1a1b1d");
      el("rect",{class:"hit",x:bx,y:by0,width:SW,height:SH},grp);
      return;
    }
    // leader: from anchor horizontally out to the sticker with one elbow
    const ax=p.a[0],ay=p.a[1], ex=lx-14;
    el("polyline",{points:`${ax},${ay} ${Math.max(ax+14,lx-40)},${y+30} ${lx},${y+30}`,fill:"none",stroke:on?"var(--ink)":"var(--ink)","stroke-width":on?2:1},grp);
    el("circle",{cx:ax,cy:ay,r:3,fill:"var(--ink)"},grp);
    el("rect",{x:lx,y:y,width:lw,height:66,fill:on?"var(--accent)":"var(--paper)",stroke:"var(--ink)","stroke-width":1.5},grp).style.fill=on?"#ffd400":"var(--paper)";
    const nb=el("circle",{cx:lx+20,cy:y+22,r:11,fill:"var(--ink)"},grp);
    const nt=txt(String(p.n),lx+20,y+26.5,{"text-anchor":"middle","font-size":12,"font-weight":700},grp);nt.style.fill="var(--paper)";
    const t1=txt(p.name,lx+40,y+27,{"font-size":15,"font-weight":600},grp);
    const t2=txt(p.l[0],lx+14,y+46,{"font-size":12.5},grp);
    const t3=txt(p.l[1],lx+14,y+60,{"font-size":12.5},grp);
    if(on){[t1,t2,t3].forEach(t=>t.style.fill="#1a1b1d")}
    el("rect",{class:"hit",x:lx,y:y,width:lw,height:66},grp);
  });

  // make drawing parts clickable too
  const bind=(node,id)=>{node.style.cursor="pointer";node.addEventListener("click",()=>pick(id))};
  [[layer.arms,"frame"],[layer.body,"frame"],[layer.props,"prop"],[layer.motors,"motor"],[layer.stack,"fc"],[layer.battery,"battery"]].forEach(([n,id])=>bind(n,id));
  if(o.mini){svg.querySelectorAll(".tb,.part,.dims,.shadow").forEach(n=>n.remove());svg.setAttribute("viewBox","90 90 480 480")}
  else if(o.compact){svg.querySelectorAll(".tb").forEach(n=>n.remove());svg.setAttribute("viewBox","70 90 520 505")}
  else if(o.wide){svg.querySelectorAll(".tb").forEach(n=>n.remove());svg.setAttribute("viewBox","0 0 1240 600")}
  else svg.setAttribute("viewBox","0 0 1000 640")
  if(focused)[...svg.querySelectorAll(".part")].find(n=>n.getAttribute("aria-label")===focused)?.focus({preventScroll:true});
  svg.setAttribute("aria-description",`${g.n} motor drone, ${f1(g.prop/MM)} inch props, wheelbase ${fmtMm(g.wb)}`);
}

