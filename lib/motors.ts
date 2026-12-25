export interface MotorTest { m: string; prop: string; d: number; S: number; max: [number | null, number | null]; p50: [number | null, number | null] | null; src: string; note?: string }
// Published motor test rows (moves to the Supabase `motors` / `motor_tests` tables in step 6).
// Published motor test rows only. d=prop inches, S=cells, max=[thrust g, A] at 100%, p50=[thrust g, A] at 50% (null if unpublished)
const TH='https://thingbits.in/products/iflight-xing2-2207-unibell-fpv-brushless-motor',LG='https://www.ligpower.com/jp/product/mn3508-motor-navigator-type.html',HW='https://www.hobbywingdirect.com/pages/x-series-comparison';
export const MDB: MotorTest[]=[
{m:'iFlight XING2 2207 1855KV',prop:'GF51466',d:5.1,S:6,max:[1685,35.08],p50:[864,null],src:TH},
{m:'iFlight XING2 2207 1855KV',prop:'5140',d:5.1,S:6,max:[1436,33.53],p50:[713,null],src:TH},
{m:'iFlight XING2 2207 2755KV',prop:'GF51466',d:5.1,S:4,max:[1576,40.35],p50:[650,null],src:TH},
{m:'iFlight XING2 2207 2755KV',prop:'5140',d:5.1,S:4,max:[1321,39.11],p50:[640,null],src:TH},
{m:'T-Motor Velox V2207 V3 1950KV',prop:'T-HOBBY P49436-3',d:4.9,S:6,max:[1582,39.5],p50:null,src:'https://www.ligpower.com/product/v2207-v3-kv1950-fpv-motor.html'},
{m:'T-Motor Velox V2207 V3 1750KV',prop:'T-HOBBY P49436-3',d:4.9,S:6,max:[1371,30.2],p50:null,src:'https://www.ligpower.com/product/v2207-v3-kv1750-fpv-motor.html'},
{m:'BetaFPV 1102 18000KV',prop:'GF-1635-3B (40 mm)',d:1.6,S:1,max:[40.6,null],p50:null,src:'https://betafpv.com/products/1102-13500kv-brushless-motors'},
{m:'BetaFPV 1102 22000KV',prop:'GF-1635-3B (40 mm)',d:1.6,S:1,max:[46.3,null],p50:null,src:'https://betafpv.com/products/1102-13500kv-brushless-motors'},
{m:'T-Motor MN3508 KV700',prop:'12x4 CF',d:12,S:4,max:[1360,16.1],p50:[460,null],src:LG},
{m:'T-Motor MN3508 KV700',prop:'12x4 CF',d:12,S:3,max:[860,10.2],p50:[280,null],src:LG},
{m:'T-Motor MN3508 KV580',prop:'13x4.4 CF',d:13,S:4,max:[1230,11.3],p50:[450,null],src:LG},
{m:'T-Motor MN3508 KV580',prop:'14x4.8 CF',d:14,S:4,max:[1520,15.2],p50:[600,null],src:LG},
{m:'T-Motor MN3508 KV380',prop:'13x4.4 CF',d:13,S:4,max:[1380,8.4],p50:[550,null],src:LG},
{m:'T-Motor MN3508 KV380',prop:'15x5 CF',d:15,S:4,max:[1100,7.5],p50:[430,null],src:LG},
{m:'T-Motor MN3508 KV380',prop:'16x5.4 CF',d:16,S:4,max:[1220,9],p50:[440,null],src:LG},
{m:'T-Motor MN501-S KV240',prop:'P15',d:15,S:12,max:[4660,null],p50:[1605,5.3],src:'https://store.tmotor.com/product/mn501-s-kv360-motor-navigator-type.html'},
{m:'T-Motor MN501-S KV360',prop:'P18',d:18,S:6,max:[4640,null],p50:[1450,7.09],src:'https://store.tmotor.com/product/mn501-s-kv360-motor-navigator-type.html'},
{m:'T-Motor MN501-S KV300',prop:'20" prop',d:20,S:6,max:[4280,null],p50:null,src:'https://store.tmotor.com/product/mn501-s-kv360-motor-navigator-type.html'},
{m:'T-Motor MN605-S KV170',prop:'P22',d:22,S:12,max:[8630,null],p50:[2892,6.9],src:'https://store.tmotor.com/product/mn605-s-kv170-motor-navigator-type.html'},
{m:'Hobbywing X6 Plus (150KV)',prop:'24x8.0',d:24,S:12,max:[11800,null],p50:null,src:'https://hobbywing.com/en/products/xrotor-x6-plus269',note:'max at 46 V; recommended load 3.5-5.5 kg/axis'},
{m:'T-Motor MN705-S KV125',prop:'G27',d:27,S:12,max:[10980,null],p50:null,src:'https://store.tmotor.com/product/mn705-s-motor-navigator-type.html'},
{m:'T-Motor MN705-S KV140',prop:'G26',d:26,S:12,max:[null,null],p50:[3416,7.63],src:'https://store.tmotor.com/product/mn705-s-motor-navigator-type.html'},
{m:'T-Motor MN705-S KV140',prop:'G27',d:27,S:12,max:[13460,null],p50:[3797,8.42],src:'https://store.tmotor.com/product/mn705-s-motor-navigator-type.html'},
{m:'Hobbywing X8 G2',prop:'30x11',d:30,S:12,max:[17500,null],p50:null,src:'https://www.hobbywing.com/en/products/xrotor-x8-g2',note:'hover 6.0 kg = 14.6 A at 12S, 12.7 A at 14S; recommended 5-7.5 kg/axis'},
{m:'Hobbywing X9 Plus',prop:'36x19',d:36,S:12,max:[27000,null],p50:null,src:'https://hobbywing.com/en/products/xrotor-x9-plus112',note:'recommended 11-13 kg/axis, 12-14S'},
{m:'Hobbywing X11 Plus (85KV)',prop:'43x14',d:43,S:14,max:[37000,null],p50:null,src:'https://hobbywing.com/en/products/xrotor-x11-plus270',note:'recommended 15-18 kg/axis'}];

export const mref=(D: number,S: number,list: MotorTest[]=MDB): MotorTest[]=>list.filter(r=>Math.abs(Math.log(r.d/D))<=.16).sort((a,b)=>(Number(b.S===S)-Number(a.S===S))||Math.abs(Math.log(a.d/D))-Math.abs(Math.log(b.d/D))).slice(0,6);
