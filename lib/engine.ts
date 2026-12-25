// Calculator engine. Pure functions, no DOM access.
// Moved unchanged from index.html (/*ENGINE*/ .. /*END*/); only the export line was added.
// Typing is intentionally loose (ts-nocheck) so the logic stays byte-identical to the page
// that was verified; the public shape is typed in lib/types.ts and covered by engine.test.ts.
// @ts-nocheck
/* eslint-disable */
import { typicalMotorG, typicalMotorIr } from './motorWeight';
import { predictFullThrottle, PHYSICS_MAX_D } from './propThrust';
const STD=[1.22,1.57,2,2.5,3,3.5,4,5,6,7,8,9,10,12,13,15,16,17,18,20,22,24,26,28,30,32,34,36,40];
const ESCS=[5,6,8,10,12,15,20,25,30,35,40,45,50,55,60,65,70,80,100,120,150,200];
const AH=[1,2,3,4,5,6,8,10,12,16,20,22,25,30,40,50,60];
const up=(x,a)=>a.find(v=>v>=x)||a[a.length-1];
const RT={whoop:4.5,racing:10,freestyle:7,cine:3.5,lr:4,camera:3,heavy:2.2};
const RN={whoop:'Whoop',racing:'Racing',freestyle:'Freestyle',cine:'Cinewhoop / cinematic FPV',lr:'Long range',camera:'Camera / mapping (GPS)',heavy:'Heavy-lift / agriculture'};
const CH={lipo:{mx:4.2,nom:3.7,nm:'LiPo'},hv:{mx:4.35,nom:3.8,nm:'LiHV'},li:{mx:4.2,nom:3.6,nm:'Li-ion'}};
// id,name,d,roles,wheelbase,stator,sDef,sAlts,kv@sDef,battery,mAh,conn,esc[lo,hi],stack,mount,auw[lo,hi],pitch,blades,note
const C=(id,name,d,roles,wb,st,sd,sa,kv,bat,mah,conn,esc,stack,mount,auw,pitch,bl)=>({id,name,d,roles,wb,st,sd,sa,kv,bat,mah,conn,esc,stack,mount,auw,pitch,bl});
const CL=[
C('w65','65 mm whoop',1.22,['whoop'],'62-66','0702 (0802)',1,[],[23e3,27e3,30e3],'1S 300 mAh LiHV (250-380)',300,'BT2.0 / A30',[5,12],'AIO board','6.6 mm triangle',[25,33],'not verified',3),
C('w75','75 mm whoop',1.57,['whoop'],'75-81','1102 (1002, 0802)',1,[2,3],[18e3,20e3,22e3],'1S 550 mAh (450-680)',550,'BT2.0 / A30',[5,12],'AIO board','6.6 mm triangle',[35,55],'not verified',3),
C('t2','2" toothpick',2,['freestyle'],'90-100','1103 (1002-1303)',3,[1,2,4],[6e3,7e3,8e3],'3S 450 mAh',450,'XT30',[12,20],'AIO 25.5 or 16x16','6.6 / 9 mm',[95,140],'not verified',3),
C('c2','2" cinewhoop',2,['cine'],'90-95','1104 (1103-1304)',3,[2,4],[6e3,7e3,7.5e3],'3S 550 mAh',550,'XT30',[20,30],'AIO 25.5','6.6 / 9 mm',[130,165],'not verified',3),
C('t25','2.5"',2.5,['freestyle','cine'],'105-120','1303 / 1404',4,[2,3],[4.5e3,4.8e3,5e3],'4S 650-850 mAh',750,'XT30',[20,30],'AIO 25.5','9 mm',[210,275],'not verified',3),
C('t3','3" toothpick / freestyle',3,['freestyle'],'115-135','1404 (1505, 2004)',4,[6,2],[3e3,3.8e3,4.2e3],'4S 650 mAh (450-850)',650,'XT30',[20,35],'AIO 25.5 / 20x20','9 mm',[190,265],'~3 (unverified)',3),
C('c3','3" cinewhoop',3,['cine'],'120-145','1804 / 2004 (1404)',4,[6],[3e3,3.5e3,4e3],'4S 850-1300 mAh',1100,'XT30',[30,45],'AIO 25.5 / 20x20','9 / 12 mm',[275,395],'not verified','3-5'),
C('c35','3.5" cinewhoop',3.5,['cine'],'142-167','2004-2106',6,[4],[1.8e3,2.15e3,2.45e3],'6S 1000-1300 mAh',1150,'XT30 / XT60',[30,45],'20x20 / AIO 25.5','12 mm',[415,615],'not verified','3-5'),
C('f35','3.5" freestyle',3.5,['freestyle'],'150-160','1504 / 2004',6,[4],[2.5e3,2.75e3,3e3],'6S 850-1000 mAh',925,'XT30',[30,45],'20x20','9 / 12 mm',[245,445],'not verified',3),
C('f4','4" freestyle',4,['freestyle','cine'],'175-180','2004 (1806, 2005)',6,[4],[1.8e3,2.15e3,2.5e3],'6S 850-1100 mAh',975,'XT30 / XT60',[35,45],'20x20','12 mm',[260,360],'not verified',3),
C('lr4','4" long range (bi-blade)',4,['lr'],'175-180','1404-1604',4,[3],[2.5e3,2.75e3,3e3],'4S Li-ion 2500-3500 mAh',3000,'XT30',[20,30],'20x20 / AIO','9 / 12 mm',[250,420],'not verified',2),
C('f5','5" freestyle',5,['freestyle','racing'],'220-245 (225 typical)','2207 (2306)',6,[4,8],[1750,1850,1950],'6S 1100-1300 mAh (4S 1500)',1200,'XT60',[55,60],'30.5x30.5','16 mm',[580,715],'4.3-4.6 (e.g. 5.1x4.6x3)',3),
C('r5','5" racing',5,['racing'],'210-225','2207 / 2306',6,[4],[1950,2100,2300],'6S 1000-1300 mAh',1150,'XT60',[45,60],'30.5x30.5 / 20x20','16 mm',[415,565],'4.6-5 (e.g. 51466)',3),
C('f6','6"',6,['freestyle'],'255-267','2207-2407',6,[4],[1500,1700,1900],'6S 1300 mAh (1000-1500)',1300,'XT60',[50,65],'30.5x30.5','16 mm',[565,750],'not verified',3),
C('lr7','7" long range',7,['lr','freestyle'],'295-330','2806.5 / 2807 (2809)',6,[4],[1100,1250,1300],'6S Li-ion 3000-4500 or LiPo 3300',3500,'XT60',[45,55],'30.5x30.5','16 / 19 mm',[650,1200],'3.5 (7.5x3.7)',3),
C('lr8','8" long range',8,['lr'],'340-370','2810 / 2812 / 2814',6,[],[900,1100,1200],'6S LiPo 3000-4500 / Li-ion 4000-6000',4500,'XT60',[55,55],'30.5x30.5','19 mm (assumed)',[1050,1600],'~4',3),
C('lr9','9" long range',9,['lr'],'363-405','2809 / 2812 / 3110',6,[],[800,900,1050],'6S 6000-8500 mAh',7000,'XT60',[55,55],'30.5x30.5','19 mm (assumed)',[1350,1650],'4',3),
C('lr10','10" long range',10,['lr'],'400-440 (420 typical)','3110 / 3115 (3214)',6,[],[900,1050,1200],'6S LiPo 5600 / Li-ion 8000',6000,'XT60 / XT90',[55,65],'30.5x30.5','19 mm (assumed)',[1450,2000],'4.5',3)];
// Betaflight slider sets (master,pi,i,d,dmax,ff,pitchD,pitchPI) + filters per class from UAV Tech presets
const BFS={whoop:[160,100,100,140,0,100,100,100,60,120,100,700,70],micro:[150,100,100,90,0,100,100,100,100,120,125,850,100],cine:[160,100,100,140,0,100,100,100,60,120,100,700,100],f5:[135,110,100,100,0,130,100,100,100,120,125,650,100],r5:[100,110,100,100,0,130,100,100,120,120,125,650,100],f7:[150,85,65,130,0,115,110,100,60,120,100,550,80],f9:[170,100,50,140,0,140,120,110,60,100,100,550,60],f10:[80,100,100,170,0,200,100,100,60,100,125,650,70]};
const bfKey=(c)=>({w65:'whoop',w75:'whoop',t2:'micro',c2:'cine',t25:'micro',t3:'micro',c3:'cine',c35:'cine',f35:'micro',f4:'micro',lr4:'micro',f5:'f5',r5:'r5',f6:'f7',lr7:'f7',lr8:'f9',lr9:'f9',lr10:'f10'})[c.id];
const snap=v=>{const st=v<200?5:v<1000?10:v<3000?50:v<10000?100:500;return Math.round(v/st)*st};
const defCls=D=>{const r=defRole(D);const cs=CL.filter(x=>x.roles.includes(r));return cs.reduce((a,b)=>Math.abs(Math.log(b.d/D))<Math.abs(Math.log(a.d/D))?b:a)};
function inferD(s){const m=s.mode;if(m==='prop')return s.val;const v=s.val,S0=s.S>0?s.S:6;let best=5,bs=1e9;
for(const D of STD){let sc;const lf=D>10.8;const c=lf?null:defCls(D);
if(m==='kv'){const pr=lf?150e3/(S0*3.7*D):c.kv[1]*(c.d/D)*Math.pow(c.sd/S0,.71);sc=Math.abs(Math.log(pr/v))+((lf?liftS(D):[c.sd,...c.sa]).includes(S0)?0:1.5)}
else if(m==='esc'){const e=lf?up(1.25*kfun(liftS(D)[0])*D*D/(liftS(D)[0]<=6?4.5:5.3)/(liftS(D)[0]*3.7),ESCS):up((c.esc[0]+c.esc[1])/2,ESCS);sc=Math.abs(Math.log(e/v));if(!lf&&v>=c.esc[0]&&v<=c.esc[1])sc=0}   // inside a class's usual ESC range counts as a match, so 45 A is not read as a 16" camera drone
else if(m==='weight'){const w=lf?s.N*kfun(liftS(D)[0])*D*D/RT[defRole(D)]:(c.auw[0]+c.auw[1])/2*(s.N/4);sc=Math.abs(Math.log(w/v))}
else if(m==='cells'){const o=lf?liftS(D):[c.sd,...c.sa];sc=o.includes(Math.round(v))?Math.abs(Math.log(D/5))+(o[0]===Math.round(v)?0:.3):1e9}
if(sc<bs){bs=sc;best=D}}return best}
const Wof=(D,N)=>{if(N>4)return D*25.4/Math.sin(Math.PI/N)*(D<10?1.15:1.10);if(D<=1.7)return D*25.4/0.5;const k=D<=8?44:D>=13?39.5:44-(D-8)*0.9;return D*k};
const kfun=S=>S<=6?13:S<=12?13+(S-6)*4/6:S<=14?17+(S-12)*1.25:Math.min(21,19.5+(S-14)*.375);
const XI=[[1.2,.28],[3,.334],[5,.41],[7,.45],[10,.51],[15,.53],[22,.548],[32,.55]];
const xi=D=>{if(D<=XI[0][0])return XI[0][1];for(let i=1;i<XI.length;i++)if(D<=XI[i][0]){const[a,b]=XI[i-1],[c,d]=XI[i];return b+(d-b)*(D-a)/(c-a)}return .55};
const liftS=D=>D<=12.5?[4,3,6]:D<=14?[6,4]:D<=19?[6,8,12]:D<=22?[6,12]:D<=28?[12,6,8]:D<=30?[12,14]:D<=36?[14,12,24]:[14,18,24];
const stator=D=>D<=10.8?'22xx-28xx':D<=11?'':D<=12?'28xx-35xx':D<=13?'3510-4012':D<=17?'40xx-41xx':D<=18?'50xx':D<=22?'50xx-62xx':D<=24?'62xx':D<=28?'70xx-80xx':D<=30?'81xx (U8II / U10 / P80 class)':D<=32?'100xx (P80 / U13 class)':D<=36?'96x16-20 mm (Hobbywing X9 class)':'111x15-18 mm (X11 class)';
const roles=D=>{if(D>10.8)return D>=10?['camera','heavy']:['camera'];const r=new Set();CL.forEach(c=>{if(Math.abs(Math.log(c.d/D))<=.26&&(!c.roles.includes('whoop')||D<1.8))c.roles.forEach(x=>r.add(x))});if(!r.size)CL.filter(c=>Math.abs(Math.log(c.d/D))<.5).forEach(c=>c.roles.forEach(x=>r.add(x)));if(D>=7)r.add('camera');if(D>=10)r.add('heavy');return[...r]};
const defRole=D=>D<1.8?'whoop':D<=6.5?'freestyle':D<=10.8?'lr':D<20?'camera':'heavy';
const connLad=[['BT2.0 / A30',3,6],['XT30',15,30],['XT60',30,60],['XT90',45,90],['AS150',75,150],['AS300',150,300]];
const AWG=[[6,13.3],[8,8.37],[10,5.26],[12,3.31],[14,2.08],[16,1.31],[18,.823],[20,.518],[22,.326],[24,.205]];
const awg=(ic,ib)=>{const a=Math.max(ic*1.25/9,ib/50);let r=AWG[0];for(const g of AWG)if(g[1]>=a)r=g;return r[0]};
const r1=(x,n=1)=>+x.toFixed(n);
function compute(s){
const N=s.N,R={w:[]};let D,wbIn=null,po=null;
if(s.mode==='wb'){wbIn=s.val;const fit=STD.filter(x=>Wof(x,N)<=wbIn);const dm=fit.length?fit[fit.length-1]:STD[0];if(!fit.length)R.w.push('That wheelbase is smaller than the smallest prop class: using the smallest.');const i=STD.indexOf(dm);po=[];if(i>0&&fit.length)po.push({d:STD[i-1],tag:'smaller'});po.push({d:dm,tag:'recommended'});const nx=STD[i+1];if(nx&&Wof(nx,N)<=wbIn*1.15)po.push({d:nx,tag:'tight fit'});D=(po.find(o=>o.d===s.prop)||{d:dm}).d}else D=inferD(s);
R.po=po;R.D=D;R.W=wbIn??Wof(D,N);R.N=N;
const av=Object.keys(RN);R.av=av;const rec=roles(D);R.rec=rec;const role=s.role&&RN[s.role]?s.role:(rec.includes(defRole(D))?defRole(D):rec[0]);R.role=role;
const lift=role==='camera'||role==='heavy'||D>10.8;R.lift=lift;if(!rec.includes(role))R.w.push('The '+RN[role]+' use case is unusual at '+D+'" props: results are extrapolated.');
let c=null;if(!lift){const cs=CL.filter(x=>x.roles.includes(role));c=cs.reduce((a,b)=>Math.abs(Math.log(b.d/D))<Math.abs(Math.log(a.d/D))?b:a)}
R.c=c;
const so=lift?liftS(D):[c.sd,...c.sa];R.so=so;const S=s.mode==='cells'?Math.max(1,Math.round(s.val)):s.S>0?s.S:so[0];R.S=S;
const ch=CH[s.chem];R.ch=ch;const Vn=S*ch.nom;R.Vn=Vn;
// KV
let kvs;if(lift){const K=D<=13?[110e3,125e3,140e3]:[125e3,150e3,175e3];kvs=K.map(k=>snap(k/(S*3.7*D)))}else kvs=c.kv.map(v=>snap(v*(c.d/D)*Math.pow(c.sd/S,.71)));
R.kvs=kvs;const kvi=s.kv>=0&&s.kv<3?s.kv:1;const KV=s.kvOv>0?s.kvOv:s.mode==='kv'?s.val:kvs[kvi];R.kv=KV;R.kvi=kvi;
const Kc=KV*3.7*S*D;R.mach=Kc/257900;R.K=Kc;
// thrust & weight
let Tmax,AUW0;const twr0=RT[role];
if(lift){Tmax=kfun(S)*D*D;AUW0=N*Tmax/twr0}else{AUW0=(c.auw[0]+c.auw[1])/2*(N/4);Tmax=AUW0*twr0/N}
// a chosen motor's weight moves the class estimate by N x (its weight - the class's typical motor); not used for heavy-lift sizes, whose weight comes from thrust
R.mgTypical=lift?null:typicalMotorG(c.st);R.mgDelta=0;
if(s.mg>0){
  if(lift)R.w.push('Motor weight is not used for heavy-lift sizes: their weight is set by thrust, so type your total weight instead.');
  else{const tm=R.mgTypical;if(tm!=null){const raw=AUW0+N*(s.mg-tm);const adj=Math.min(AUW0*2,Math.max(AUW0*.5,raw));if(s.mg>tm*2||s.mg<tm/2)R.w.push('A '+s.mg+' g motor is much '+(s.mg>tm?'heavier':'lighter')+' than the '+tm+' g typical for this size, so the weight estimate is rough. Check that the prop size suits the motor.');R.mgDelta=adj-AUW0;AUW0=adj}}
}
// physics cross-check: full-throttle thrust and current from measured static prop coefficients and a typical winding resistance for the class (small props only, see propThrust.ts)
R.phys=null;R.irTypical=lift?null:typicalMotorIr(c.st);
if(!lift&&D<=PHYSICS_MAX_D){const mine=s.ir>0,ir=mine?s.ir:R.irTypical;if(ir!=null){const p=predictFullThrottle({S,kv:KV,D,rm:ir/1000});R.phys={thrustG:p.thrustG,amps:p.amps,rpm:p.rpm,irMohm:ir,irSource:mine?'yours':'typical',classTmax:Tmax}}}
R.auwAuto=AUW0;const AUW=s.auw>0?s.auw:s.mode==='weight'?s.val:AUW0;R.AUW=AUW;R.Tmax=Tmax;R.TWR=N*Tmax/AUW;R.thr=Math.pow(1/R.TWR,1/1.7);
const A=Math.PI*Math.pow(D*.0254/2,2),T1=AUW/N/1000*9.81;
const Pid=N*Math.pow(T1,1.5)/Math.sqrt(2*1.225*A);const Pav=D<2?1:D<4?3:D<10?8:20;
R.Ph=Pid/xi(D)+Pav;R.gw=AUW/R.Ph;R.Ih=R.Ph/Vn;
// ESC & peak
let Imax,esc;if(lift){Imax=Tmax/(S<=6?4.5:5.3)/Vn;esc=up(1.25*Imax,ESCS)}else{esc=up((c.esc[0]+c.esc[1])/2,ESCS);Imax=esc/1.6}
R.escAuto=esc;if(s.mode==='esc')esc=s.val;if(s.escOv>0)esc=s.escOv;if((s.mode==='esc'||s.escOv>0)&&!lift)Imax=esc/1.6
R.Imax=Imax;R.esc=esc;R.Itot=N*Imax;
// battery
let ah;if(s.mahOv>0){ah=s.mahOv/1000;R.bat=`${S}S ${s.mahOv} mAh ${ch.nm} (yours)`}else if(lift||s.ft>0){ah=lift?up(R.Ph*(s.ft||20)/60/(Vn*.8),AH):Math.ceil(R.Ph*s.ft/60/(Vn*.8)*10)/10;R.bat=`${S}S ${ah} Ah ${ch.nm}${S>=12?' (smart pack, often 2 in parallel above ~70 A)':''}`}else{ah=c.mah/1000;R.bat=c.bat.replace(/^\d+S/,S+'S')+(S!==c.sd?' (scaled for '+S+'S)':'')}
R.ah=ah;R.ft=ah*Vn*.8/R.Ph*60;
R.C=up(lift?1.15*R.Itot/ah:Math.max(4,N)*Imax/ah,[5,10,15,20,25,30,40,45,50,60,75,100,120,150]);
const kb=lift?1:2.25,ico=R.Ih*(lift?1.5:1.0),ibu=R.Itot/kb;
let cn=connLad.find(x=>x[1]>=1.25*ico&&x[2]>=ibu);R.conn=lift?(cn?cn[0]:'2x AS300 / QS8')+(S>=8?' (anti-spark type)':''):c.conn;
R.awgB=awg(ico,ibu);R.awgM=awg(lift?R.Ih/N*1.5:Imax*.5,lift?Imax:Imax/2.25);
R.capV=up(1.5*4.2*S,[16,25,35,50,63,80,100]);R.capU=lift?'470-1000 per ESC':Math.min(2200,Math.max(220,Math.round(110*D/10)*10));
// frame/pdb/bec
if(lift||D>10.8){const pm=[['Holybro PM06D',70,6],['Holybro PM07',90,6],['Matek PDB-HEX',140,12],['Holybro PM08-CAN',200,14]].find(m=>m[1]>=1.5*R.Ih*1.25&&m[2]>=S);R.pdb=pm?`${pm[0]} (${pm[1]} A continuous, up to ${pm[2]}S)`:'High-voltage DroneCAN power module, or split across several modules'}else R.pdb=D<2?'None: AIO board':'None needed: 4-in-1 ESC / AIO with current sensor';
R.bec=lift?'5.3 V / 3 A+ for FC and GPS from the power module; servos and payload on their own BEC':D<2?'On the AIO board':'5 V 2-3 A (FC, receiver, GPS); 9-12 V for digital VTX (DJI O4 needs 13.5 W)';
// FC
R.fc=D<2?'AIO (F411 / G473 / AT32) with built-in ESC and receiver':D<3.2?'AIO 25.5x25.5 or 20x20, F405 / F722 / AT32':D<5?'20x20 stack F405 / F722, 35-45 A 4-in-1 ESC':D<7?'30.5x30.5 (or 20x20) F405 / F722 / H743, 4-in-1 ESC '+esc+' A':D<=10.8?'30.5x30.5 H743 stack + M10 GPS with compass':D<=22?'Pixhawk 6C / Matek H743 / CUAV, external power module, GPS on a mast':'Pixhawk 6X / Cube Orange+ (redundant IMUs, CAN), DroneCAN GPS and power module, long-range telemetry';
R.escFw=D<=10.8?(c&&c.id.startsWith('w')?'Bluejay':'AM32 or Bluejay'):'Manufacturer FOC / PWM ESC (T-Motor, Hobbywing) or AM32 with DShot150';
R.stat=lift?stator(D):c.st;R.pitch=lift?`${r1(D*.33)} (0.30-0.37 x D)`:c.pitch;R.bl=lift?'2 (folding / carbon)':c.bl;
const fwA=s.fw==='auto'?(D<=10.8?'bf':'ap'):s.fw;R.fwA=fwA;
if(R.TWR<2)R.w.push(`Thrust-to-weight is ${r1(R.TWR)}:1. Below 2:1 is unsafe: lower the weight or pick bigger motors.`);
if(lift?R.K>190e3:R.K>260e3)R.w.push(`KV x voltage x prop is ${Math.round(R.K/1000)}k, too fast for this prop (tip speed Mach ${r1(R.mach*.8,2)} under load). Choose a lower KV or fewer cells.`);else if(lift?R.K>175e3:R.K>235e3)R.w.push('Tip speed is on the high side for this prop: lower KV is safer and more efficient.');
if(R.ft<4&&lift)R.w.push('Short hover time: increase capacity.');
if(fwA==='bf'&&D>10.8)R.w.push('Betaflight has no GPS waypoint or return-to-home navigation. For camera and heavy-lift builds use ArduPilot or PX4.');
if((fwA==='ap'||fwA==='px4')&&D<5)R.w.push('ArduPilot and PX4 need a 1 MB+ flash board (H743 preferred). Small AIO boards (F411) cannot run them.');
if((fwA==='ap')&&D>=5&&D<=10.8)R.w.push('F405 boards run a reduced ArduPilot build; an H743 board is recommended.');
if(fwA==='inav'&&D>13)R.w.push('INAV is built for small and mid-size multirotors; above ~13 inches use ArduPilot or PX4.');
if(D<2&&fwA!=='bf')R.w.push('Whoop boards (F411) run Betaflight only.');
if(S*4.2>(lift?99:30)&&!lift)R.w.push('Check the ESC voltage rating covers '+S+'S.');
if(esc&&S>=6&&!lift&&c.sd<6)R.w.push('Use an ESC rated for '+S+'S.');
R.s=s;R.flight=flight(s,R,D,N,S,fwA,Vn,ah);return R}
function flight(s,R,D,N,S,fw,Vn,ah){let o='';const ch=s.chem,c=R.c;
const vmaxC=ch==='hv'?4.35:ch==='li'?4.2:4.2;
if(fw==='bf'){const k=c?bfKey(c):'f10',p=BFS[k],n12=s.bf==='2512';const[m,pi,i,d,dm,ff,pd,pp,gm,dtm,nmin,nmax,rpm]=p;const M=m/100,PI=pi/100,I=i/100,Dg=d/100,F=ff/100,sl=dm/100;
const ax=(a)=>{const P=[45,47,45][a],Ii=[80,84,80][a],Fd=[120,125,120][a],Db=[30,34,0][a],Dx=[40,46,0][a];const pit=a===1,ppp=pit?pp/100:1,pdd=pit?pd/100:1;
let b,mx;if(n12){b=Db*M*Dg*pdd;mx=Dx*M*Dg*pdd*(sl+(1-sl)*(Db/Dx||0))}else{b=Db*M*Dg*pdd;mx=Db?Db*M*Dg*pdd*(1+((Dx-Db)/Db)*sl):0}
return[P*M*PI*ppp,Ii*M*PI*I*ppp,Fd*M*ppp*F,b,mx].map(Math.floor)};
const r=ax(0),pt=ax(1),y=ax(2);
o+=`# Betaflight ${n12?'2025.12+':'4.4 / 4.5'} - ${c?c.name:D+'" build'} (${CH[ch].nm} ${S}S)\n# Preset basis: UAV Tech slider set. Paste in CLI, then 'save'.\n`;
o+=`set simplified_master_multiplier = ${m}\nset simplified_pi_gain = ${pi}\nset simplified_i_gain = ${i}\nset simplified_d_gain = ${d}\nset ${n12?'simplified_d_max_gain':'simplified_dmax_gain'} = ${dm}\nset simplified_feedforward_gain = ${ff}\nset simplified_pitch_d_gain = ${pd}\nset simplified_pitch_pi_gain = ${pp}\nset simplified_gyro_filter_multiplier = ${gm}\nset simplified_dterm_filter_multiplier = ${dtm}\n`;
o+=`set dyn_notch_count = ${s.esct==='1'?2:3}\nset dyn_notch_min_hz = ${nmin}\nset dyn_notch_max_hz = ${nmax}\n`;
o+=`set motor_poles = ${D<=2.1?12:14}\nset motor_pwm_protocol = ${D<2?'DSHOT300':'DSHOT600'}\nset dshot_bidir = ${s.esct==='1'?'ON':'OFF'}\n`;
if(s.esct==='1')o+=`set rpm_filter_harmonics = ${D<2?1:2}\nset rpm_filter_min_hz = ${rpm}\n`;
o+=`set thrust_linear = ${D<2?20:0}\nset anti_gravity_gain = ${D<=2?90:D>=10?80:D>=8?100:90}\nset pidsum_limit = 1000\nset pidsum_limit_yaw = 1000\n`;
if(D<2)o+='set vbat_sag_compensation = 100\n';
o+=`set vbat_min_cell_voltage = ${ch==='li'?300:330}\nset vbat_warning_cell_voltage = ${ch==='li'?320:350}\nset vbat_max_cell_voltage = ${ch==='hv'?445:430}\nsimplified_tuning apply\n`;
o+=`\n# Resulting PIDs from the firmware formula (P / I / D / F${n12?' / D-max':' / D-min'}):\n# roll  ${r[0]} / ${r[1]} / ${r[3]}${n12?'':''} / ${r[2]} / ${n12?r[4]:r[3]}\n# pitch ${pt[0]} / ${pt[1]} / ${pt[3]} / ${pt[2]} / ${n12?pt[4]:pt[3]}\n# yaw   ${y[0]} / ${y[1]} / 0 / ${y[2]}\n`;
if(!n12)o=o.replace(/# roll  .*\n# pitch .*\n/,`# roll  ${r[0]} / ${r[1]} / D ${r[4]} (max) / ${r[2]} / D-min ${r[3]}\n# pitch ${pt[0]} / ${pt[1]} / D ${pt[4]} (max) / ${pt[2]} / D-min ${pt[3]}\n`);
else o=o.replace(/# roll  .*\n# pitch .*\n/,`# roll  ${r[0]} / ${r[1]} / D ${r[3]} (base) / ${r[2]} / D-max ${r[4]}\n# pitch ${pt[0]} / ${pt[1]} / D ${pt[3]} (base) / ${pt[2]} / D-max ${pt[4]}\n`);
R.fwName='Betaflight';R.fwNote=n12?'2025.12+: d_roll is the base D and d_max_roll the peak. Sliders let the firmware compute this itself.':'4.4/4.5: d_roll is the maximum D and d_min_roll the floor.'}
else if(fw==='inav'){const p=D<4?{n:'3"',f:90,ar:116,re:71,da:103,st:105,ag:100}:D<6?{n:'5"',f:110,ar:110,re:92,da:108,st:110,ag:80}:{n:'7"',f:90,ar:110,re:101,da:115,st:100,ag:100};
const rp=[40*p.re/100,75*p.st/100,23*p.da/100,100*p.ag/100].map(Math.floor),pr=[rp[0]*p.ar/100,rp[1]*p.ar/100,rp[2]*p.ar/100,rp[3]*p.ar/100].map(Math.floor);
const yw=(b,x)=>Math.floor(b*(1+(x-100)*.005));
o+=`# INAV 8 / 9 - ${p.n} Configurator preset values (EZ Tune). Paste in CLI, then 'save'.\n`;
o+=`set motor_pwm_protocol = DSHOT300\nset ez_enabled = ON\nset ez_filter_hz = ${p.f}\nset ez_axis_ratio = ${p.ar}\nset ez_response = ${p.re}\nset ez_damping = ${p.da}\nset ez_stability = ${p.st}\nset ez_aggressiveness = ${p.ag}\nset ez_rate = 134\nset ez_expo = 118\n`;
o+=`set nav_mc_hover_thr = ${Math.round(1000+1000*R.thr)}\nset throttle_idle = 8\nset failsafe_procedure = ${D>=7?'RTH':'LAND'}\nset nav_mc_bank_angle = ${D>=10?30:35}\nset motor_poles = ${D<=2.1?12:14}\nset vbat_min_cell_voltage = ${ch==='li'?280:330}\nset vbat_warning_cell_voltage = ${ch==='li'?300:350}\nset vbat_max_cell_voltage = ${ch==='hv'?435:420}\nsave\n`;
o+=`\n# Gains EZ Tune computes (P / I / D / FF):\n# roll  ${rp.join(' / ')}\n# pitch ${pr.join(' / ')}\n# yaw   ${yw(45,p.re)} / ${yw(80,p.st)} / 0 / ${yw(100,p.ag)}\n`;
R.fwName='INAV';R.fwNote=D>=8?'INAV has no preset above 7": these are the 7" values. Treat as a starting point.':'Values from the INAV Configurator mini-quad preset.'}
else if(fw==='ap'){const L=Math.max(20,Math.round(289.22*Math.pow(D,-.838))),r100=x=>Math.round(x/100)*100;
const Y=Math.max(8000,r100(-900*D+36000)),RP=Math.max(1e4,r100(-2.613267*D**3+343.39216*D**2-15083.7121*D+235771)),f=Math.max(10,L/2),ex=Math.min(.75,Math.min(Math.round((.15686*Math.log(D)+.23693)*100)/100,.8));
const V={lipo:[4.2,3.8,3.6,3.3,3.2],hv:[4.35,3.9,3.6,3.3,3.2],li:[4.1,3.6,3.1,2.8,2.7]}[ch];
let P,I,Dd,yp,yi,sm='';if(D<5){P=.1;I=.1;Dd=.0025;yp=.18;yi=.018}else if(D<9){P=.12;I=.12;Dd=.003;yp=.18;yi=.018}else if(D<=12.5){P=.135;I=.135;Dd=.0036;yp=.18;yi=.018}else if(D<=22){P=.15;I=.15;Dd=.008;yp=.25;yi=.025}else{P=.25;I=.2;Dd=.013;yp=.5;yi=.05;sm=1}
const hf=1.4*L,esc=s.esct==='1',n47=s.ap!=='46';
o+=`# ArduPilot Copter 4.7 - formulas from Mission Planner / Methodic Configurator (D=${D}", ${S}S)\n# For 4.6 or older: rename ATC_ACC_*_MAX -> ATC_ACCEL_*_MAX and multiply value by 100.\n`;
o+=`FRAME_CLASS,${N===4?1:N===6?2:3}\nFRAME_TYPE,1\nINS_GYRO_FILTER,${L}\nINS_ACCEL_FILTER,10\nATC_ACC_R_MAX,${RP/100}\nATC_ACC_P_MAX,${RP/100}\nATC_ACC_Y_MAX,${Y/100}\nATC_ANG_YAW_P,${r1(.5*Y/3000)}\n`;
o+=`ATC_RAT_RLL_FLTD,${f}\nATC_RAT_RLL_FLTT,${f}\nATC_RAT_RLL_FLTE,0\nATC_RAT_PIT_FLTD,${f}\nATC_RAT_PIT_FLTT,${f}\nATC_RAT_PIT_FLTE,0\nATC_RAT_YAW_FLTT,${f}\nATC_RAT_YAW_FLTD,0\nATC_RAT_YAW_FLTE,2\nATC_THR_MIX_MAN,0.1\n`;
o+=`ATC_RAT_RLL_P,${P}\nATC_RAT_RLL_I,${I}\nATC_RAT_RLL_D,${Dd}\nATC_RAT_PIT_P,${P}\nATC_RAT_PIT_I,${I}\nATC_RAT_PIT_D,${Dd}\nATC_RAT_YAW_P,${yp}\nATC_RAT_YAW_I,${yi}\n`;
if(sm)o+='ATC_RAT_RLL_SMAX,50\nATC_RAT_PIT_SMAX,50\n';
o+=`MOT_THST_EXPO,${ex}\nMOT_THST_HOVER,${r1(Math.min(.6875,Math.max(.125,R.thr)),2)}\nMOT_HOVER_LEARN,2\nMOT_SPIN_ARM,0.10\nMOT_SPIN_MIN,0.15\nMOT_SPIN_MAX,0.95\nMOT_PWM_TYPE,${D<=10.8?6:4}\n`;
o+=`MOT_BAT_VOLT_MAX,${r1(V[0]*S,1)}\nMOT_BAT_VOLT_MIN,${r1(V[4]*S,1)}\nBATT_ARM_VOLT,${r1(V[1]*S,1)}\nBATT_LOW_VOLT,${r1(V[2]*S,1)}\nBATT_CRT_VOLT,${r1(V[3]*S,1)}\nBATT_CAPACITY,${Math.round(R.ah*1000)}\nBATT_FS_LOW_ACT,2\nBATT_FS_CRT_ACT,1\n`;
o+=`INS_HNTCH_ENABLE,1\nINS_HNTCH_MODE,${esc?3:1}\nINS_HNTCH_REF,${esc?1:r1(Math.min(.6875,Math.max(.125,R.thr)),2)}\nINS_HNTCH_FREQ,${Math.round(hf)}\nINS_HNTCH_BW,${Math.round(esc?hf/4:hf/2)}\nINS_HNTCH_FM_RAT,0.75\nINS_HNTCH_HMNCS,1\n${esc?'INS_HNTCH_OPTS,2\nSERVO_BLH_POLES,14\n':''}`;
o+=`AUTOTUNE_AGGR,${D>=26?0.1:0.075}\n`;
R.fwName='ArduPilot';R.fwNote=(D>12.5?'Large vehicles: ArduPilot says defaults suit 9-12" props and bigger craft usually need HIGHER rate gains, but lower filters. P/I/D here are forum-derived starting points: halve them if it oscillates, then AutoTune. ':'')+'Fly in AltHold, then set PSC_D_ACC_P = 0.1 x hover throttle and PSC_D_ACC_I = 0.2 x hover (4.6: PSC_ACCZ_P = hover, PSC_ACCZ_I = 2 x hover). Measure MOT_SPIN_MIN with the motor test.'}
else{o+=`# PX4 1.15 - defaults, adjusted for ${D}" props\nMC_ROLLRATE_P,0.15\nMC_ROLLRATE_I,0.2\nMC_ROLLRATE_D,0.003\nMC_ROLLRATE_K,1.0\nMC_PITCHRATE_P,0.15\nMC_PITCHRATE_I,0.2\nMC_PITCHRATE_D,0.003\nMC_PITCHRATE_K,1.0\nMC_YAWRATE_P,0.2\nMC_YAWRATE_I,0.1\nMC_ROLL_P,6.5\nMC_PITCH_P,6.5\nMC_YAW_P,2.8\nIMU_GYRO_CUTOFF,${D>=20?20:D>=10?30:40}\nIMU_DGYRO_CUTOFF,${D>=20?15:D>=10?20:30}\n${s.esct==='1'?'IMU_GYRO_DNF_EN,1\nIMU_GYRO_DNF_HMC,3\n':''}THR_MDL_FAC,${D>=10?0.5:0.3}\n`;
R.fwName='PX4';R.fwNote='PX4 has no official per-size gain table. These are the stock defaults; for larger frames lower the cutoffs (extrapolated from ArduPilot guidance), then run the PX4 autotuner.'}
return o}
export {STD,ESCS,AH,RT,RN,CH,CL,bfKey,snap,defCls,inferD,Wof,kfun,xi,liftS,stator,roles,defRole,awg,r1,compute,flight};
