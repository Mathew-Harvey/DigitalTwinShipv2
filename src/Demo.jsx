import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import * as THREE from "three";

const LOA=120,BEAM=20,DRAFT=7,HL=LOA/2,HB=BEAM/2;

const CC={
  Hull:          {color:0x5c6e82,m:.02,r:.68,ex:.5, bg:"#5a7a9a"},
  Propulsion:    {color:0xb07828,m:.55,r:.32,ex:1.2,bg:"#b87333"},
  Steering:      {color:0x7a5828,m:.25,r:.52,ex:1.0,bg:"#8b5e3c"},
  Appendage:     {color:0x3a6070,m:.08,r:.58,ex:.9, bg:"#4a7a8a"},
  Niche:         {color:0x287868,m:.08,r:.62,ex:.7, bg:"#2a8a6a"},
  Sensor:        {color:0xb09028,m:.30,r:.42,ex:.8, bg:"#b89a22"},
  Protection:    {color:0x90a0b0,m:.45,r:.42,ex:.6, bg:"#8a9aaa"},
  Marking:       {color:0xcc2222,m:.02,r:.78,ex:.4, bg:"#cc3333"},
  Superstructure:{color:0xc8d4e0,m:.02,r:.62,ex:1.4,bg:"#8899aa"},
  Deck:          {color:0x6a7a88,m:.02,r:.72,ex:.8, bg:"#607080"},
};

export const GA=[
  {id:"hull_fwd",n:"Hull Plate — Forward",c:"Hull",p:"Bow Section"},
  {id:"hull_mid",n:"Hull Plate — Midships",c:"Hull",p:"Parallel Midbody"},
  {id:"hull_aft",n:"Hull Plate — Aft",c:"Hull",p:"Stern Section"},
  {id:"bulbous_bow",n:"Bulbous Bow",c:"Hull",p:"Bow, Below WL"},
  {id:"transom",n:"Transom",c:"Hull",p:"Stern"},
  {id:"skeg",n:"Skeg",c:"Hull",p:"Stern Centreline"},
  {id:"prop_p",n:"Propeller — Port",c:"Propulsion",p:"Stern Port"},
  {id:"prop_s",n:"Propeller — Stbd",c:"Propulsion",p:"Stern Starboard"},
  {id:"shaft_p",n:"Shaft & Bracket — Port",c:"Propulsion",p:"Stern Port"},
  {id:"shaft_s",n:"Shaft & Bracket — Stbd",c:"Propulsion",p:"Stern Starboard"},
  {id:"rudder",n:"Rudder",c:"Steering",p:"Stern Centreline"},
  {id:"bk_p",n:"Bilge Keel — Port",c:"Appendage",p:"Port Hull Turn"},
  {id:"bk_s",n:"Bilge Keel — Stbd",c:"Appendage",p:"Stbd Hull Turn"},
  {id:"sf_p",n:"Stabiliser Fin — Port",c:"Appendage",p:"Port Midships"},
  {id:"sf_s",n:"Stabiliser Fin — Stbd",c:"Appendage",p:"Stbd Midships"},
  {id:"sc1",n:"Sea Chest — Fwd Port",c:"Niche",p:"Fwd Port Side"},
  {id:"sc2",n:"Sea Chest — Mid Port",c:"Niche",p:"Mid Port Side"},
  {id:"sc3",n:"Sea Chest — Aft Stbd",c:"Niche",p:"Aft Stbd Side"},
  {id:"bt",n:"Bow Thruster",c:"Niche",p:"Fwd Athwartships"},
  {id:"obd",n:"Overboard Discharges",c:"Niche",p:"Various Hull Sides"},
  {id:"echo",n:"Echo Sounder",c:"Sensor",p:"Fwd Hull Bottom"},
  {id:"slog",n:"Speed Log",c:"Sensor",p:"Mid Hull Bottom"},
  {id:"sonar",n:"Sonar Dome",c:"Sensor",p:"Bow Hull Bottom"},
  {id:"anodes",n:"Sacrificial Anodes",c:"Protection",p:"Along Keel"},
  {id:"iccp",n:"ICCP Anodes",c:"Protection",p:"Hull Bottom"},
  {id:"dm",n:"Draft Marks",c:"Marking",p:"Bow/Stern P&S"},
  {id:"dbm",n:"Dock Block Marks",c:"Marking",p:"Hull Bottom CL"},
  {id:"wlb",n:"Waterline / Boot Top",c:"Marking",p:"At DWL"},
  {id:"deck",n:"Main Deck",c:"Deck",p:"Top of Hull"},
  {id:"ss",n:"Superstructure",c:"Superstructure",p:"65% LOA from FP"},
  {id:"br",n:"Bridge / Wheelhouse",c:"Superstructure",p:"Top of Superstructure"},
  {id:"fn",n:"Funnel / Exhaust",c:"Superstructure",p:"Aft of Bridge"},
  {id:"mast",n:"Mast & Antenna",c:"Superstructure",p:"Bridge Roof"},
  {id:"fc",n:"Forecastle Deck",c:"Superstructure",p:"Forward"},
];

export const CATEGORY_COLORS = CC;

// Fouling rating 0-5 mapped to colours (IMO scale)
const FOULING_COLORS = [
  0x22c55e, // 0 — clean (green)
  0x84cc16, // 1 — light slime (lime)
  0xeab308, // 2 — heavy slime (yellow)
  0xf97316, // 3 — light fouling (orange)
  0xef4444, // 4 — heavy fouling (red)
  0x7f1d1d, // 5 — severe fouling (dark red)
];

export const FOULING_LABELS = ["Clean","Light Slime","Heavy Slime","Light Fouling","Heavy Fouling","Severe"];

// ═══ HULL PARAMETRICS ═══════════════════════════════════════════
function bF(t){
  if(t<.03)return Math.pow(t/.03,.7)*.08;
  if(t<.08)return .08+.32*Math.pow((t-.03)/.05,.55);
  if(t<.15)return .40+.40*Math.pow((t-.08)/.07,.7);
  if(t<.25)return .80+.17*Math.pow((t-.15)/.10,.8);
  if(t<.60)return .97+.03*Math.sin(((t-.25)/.35)*Math.PI);
  if(t<.80)return 1-.08*Math.pow((t-.60)/.20,1.1);
  if(t<.92)return .92-.22*Math.pow((t-.80)/.12,1);
  return .70-.38*Math.pow((t-.92)/.08,.85);
}
function dF(t){
  if(t<.05)return .45+.35*Math.pow(t/.05,.5);
  if(t<.15)return .80+.15*Math.pow((t-.05)/.10,.7);
  if(t<.55)return .95+.05*Math.sin(((t-.15)/.40)*Math.PI);
  if(t<.80)return 1-.08*Math.pow((t-.55)/.25,1.2);
  return .92-.28*Math.pow((t-.80)/.20,.9);
}
function fF(t){
  if(t<.08)return 1.3+(.828-1.3)*Math.pow(t/.08,.4);
  if(t<.25)return .778+.15*Math.pow((t-.08)/.17,.6);
  if(t<.60)return .978;
  if(t<.85)return .978+.15*Math.pow((t-.60)/.25,.7);
  return 1.128+.10*Math.pow((t-.85)/.15,.5);
}

function hp(t,angle){
  const bf=bF(t),df=dF(t),ff=fF(t);
  const hB=HB*bf,dep=DRAFT*df,ex=Math.max(.4,2/Math.max(ff,.5));
  const sh=t<.15?.6*(1-t/.15):(t>.85?.3*((t-.85)/.15):0);
  const ca=Math.cos(angle),sa=Math.sin(angle);
  return new THREE.Vector3(
    Math.sign(ca)*Math.pow(Math.abs(ca),ex)*hB,
    -Math.pow(Math.abs(sa),ex)*dep+sh,
    -(t-.5)*LOA
  );
}
function tToZ(t){ return -(t-.5)*LOA; }

function mkHull(tS,tE,nS,nR){
  const pos=[],idx=[];
  for(let si=0;si<=nS;si++){
    const t=tS+(tE-tS)*(si/nS);
    for(let ri=0;ri<=nR;ri++){
      const v=hp(t,(ri/nR)*Math.PI);
      pos.push(v.x,v.y,v.z);
    }
  }
  const rv=nR+1;
  for(let si=0;si<nS;si++)for(let ri=0;ri<nR;ri++){
    const a=si*rv+ri,b=a+1,c=(si+1)*rv+ri,d=c+1;
    idx.push(a,c,b,b,c,d);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
  g.setIndex(idx);g.computeVertexNormals();
  return g;
}

function mt(cat,color,opts={}){
  return new THREE.MeshStandardMaterial({
    color:color||CC[cat].color,metalness:CC[cat].m,roughness:CC[cat].r,
    side:THREE.DoubleSide,...opts
  });
}

function mkProp(r,s){
  const g=new THREE.Group();
  const m=()=>mt("Propulsion",0xb07828);
  const hub=new THREE.Mesh(new THREE.CylinderGeometry(r*.15,r*.17,r*.3,16),m());
  hub.rotation.x=Math.PI/2;g.add(hub);
  for(let i=0;i<4;i++){
    const sh=new THREE.Shape();
    sh.moveTo(0,r*.06);
    sh.bezierCurveTo(r*.25,r*.15,r*.35,r*.55,r*.18,r*.9);
    sh.bezierCurveTo(r*.08,r*1.0,0,r*.98,-r*.02,r*.88);
    sh.bezierCurveTo(-r*.08,r*.6,-r*.06,r*.25,0,r*.06);
    const bl=new THREE.Mesh(new THREE.ShapeGeometry(sh,16),m());
    bl.rotation.z=(i/4)*Math.PI*2+(s<0?.1:-.1);
    bl.rotation.y=.22*s;g.add(bl);
  }
  g.position.set(s*BEAM*.155,-DRAFT*.42,-HL*.90);
  return g;
}

function mkOcean(){
  const m=new THREE.Mesh(new THREE.PlaneGeometry(900,900,55,55),
    new THREE.MeshStandardMaterial({color:0x1a6888,metalness:.06,roughness:.3,transparent:true,opacity:.68}));
  m.rotation.x=-Math.PI/2;m.position.y=-.2;return m;
}
function waveO(o,t){
  const p=o.geometry.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i);
    p.setY(i,Math.sin(x*.011+t*.6)*.22+Math.sin(z*.009+t*.45)*.16+Math.cos((x+z)*.007+t*.8)*.10);
  }
  p.needsUpdate=true;o.geometry.computeVertexNormals();
}

function mkSky(){
  return new THREE.Mesh(new THREE.SphereGeometry(490,32,24),
    new THREE.ShaderMaterial({
      vertexShader:`varying vec3 vP;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec3 vP;void main(){float h=normalize(vP).y;vec3 top=vec3(.38,.58,.85);vec3 mid=vec3(.65,.80,.94);vec3 hor=vec3(.84,.89,.94);vec3 col=h>.08?mix(mid,top,clamp((h-.08)*2.5,0.,1.)):mix(hor,mid,clamp(h*12.,0.,1.));gl_FragColor=vec4(col,1.);}`,
      side:THREE.BackSide
    }));
}

// ═══ BUILD — ALL POSITIONS QUERIED FROM HULL SURFACE ════════════
function build(){
  const P={};
  const hm=c=>mt("Hull",c);

  P.hull_fwd=new THREE.Mesh(mkHull(0,.35,32,36),hm(0x5e7080));
  P.hull_mid=new THREE.Mesh(mkHull(.35,.65,30,36),hm(0x607282));
  P.hull_aft=new THREE.Mesh(mkHull(.65,1,32,36),hm(0x5c6e7e));

  P.bulbous_bow=new THREE.Mesh(new THREE.SphereGeometry(BEAM*.10,24,16),hm(0x586878));
  P.bulbous_bow.scale.set(.9,.6,2.0);
  P.bulbous_bow.position.copy(hp(.01,Math.PI/2)).setX(0);

  P.transom=new THREE.Mesh(new THREE.BoxGeometry(BEAM*.48,DRAFT*.45,.4),mt("Hull",0x566676));
  P.transom.position.set(0,-DRAFT*.20,tToZ(.995));

  const skegPt=hp(.85,Math.PI/2);
  P.skeg=new THREE.Mesh(new THREE.BoxGeometry(.8,DRAFT*.25,LOA*.06),mt("Hull",0x4a5a68));
  P.skeg.position.set(0,skegPt.y+DRAFT*.05,skegPt.z);

  P.prop_p=mkProp(DRAFT*.34,-1);
  P.prop_s=mkProp(DRAFT*.34,1);

  [-1,1].forEach(s=>{
    const id=s<0?"shaft_p":"shaft_s";
    const sternPt=hp(.88,s<0?Math.PI*.25:Math.PI*.75);
    P[id]=new THREE.Mesh(new THREE.CylinderGeometry(.18,.18,BEAM*.18,10),mt("Propulsion"));
    P[id].rotation.z=Math.PI/2;
    P[id].position.set(sternPt.x*.7,sternPt.y*.6,tToZ(.85));
  });

  const rudPt=hp(.96,Math.PI/2);
  P.rudder=new THREE.Mesh(new THREE.BoxGeometry(.35,DRAFT*.48,DRAFT*.3),mt("Steering"));
  P.rudder.position.set(0,rudPt.y*.55,rudPt.z);

  [-1,1].forEach(s=>{
    const id=s<0?"bk_p":"bk_s";
    const ang=s<0?Math.PI*.30:Math.PI*.70;
    const midPt=hp(.40,ang);
    P[id]=new THREE.Mesh(new THREE.BoxGeometry(.15,.8,LOA*.26),mt("Appendage"));
    P[id].rotation.z=s*25*Math.PI/180;
    P[id].position.set(midPt.x,midPt.y,tToZ(.40));
  });

  [-1,1].forEach(s=>{
    const id=s<0?"sf_p":"sf_s";
    const ang=s<0?Math.PI*.18:Math.PI*.82;
    const pt=hp(.45,ang);
    P[id]=new THREE.Mesh(new THREE.BoxGeometry(BEAM*.10,.12,2.0),mt("Appendage"));
    P[id].position.set(pt.x,pt.y,pt.z);
  });

  const scGeo=new THREE.BoxGeometry(.6,.5,1.2);
  [[.22,Math.PI*.30,"sc1"],[.45,Math.PI*.28,"sc2"],[.68,Math.PI*.72,"sc3"]].forEach(([t,ang,id])=>{
    const pt=hp(t,ang);
    P[id]=new THREE.Mesh(scGeo.clone(),mt("Niche"));
    P[id].position.set(pt.x*.93,pt.y,pt.z);
  });

  const btPt=hp(.12,Math.PI/2);
  P.bt=new THREE.Mesh(new THREE.CylinderGeometry(.8,.8,BEAM*.45,16,1,true),mt("Niche",0x287060));
  P.bt.rotation.z=Math.PI/2;
  P.bt.position.set(0,btPt.y*.55,btPt.z);

  const obG=new THREE.Group(),obGeo=new THREE.CylinderGeometry(.08,.08,.25,6);
  [[.25,Math.PI*.12],[.50,Math.PI*.10],[.60,Math.PI*.88]].forEach(([t,ang])=>{
    const pt=hp(t,ang);
    const m=new THREE.Mesh(obGeo,mt("Niche",0x307868));
    m.rotation.z=Math.PI/2;
    m.position.set(pt.x*.98,pt.y,pt.z);
    obG.add(m);
  });
  P.obd=obG;

  const echoPt=hp(.25,Math.PI/2);
  P.echo=new THREE.Mesh(new THREE.CylinderGeometry(.25,.25,.25,10),mt("Sensor"));
  P.echo.position.set(0,echoPt.y,echoPt.z);

  const slogPt=hp(.50,Math.PI/2);
  P.slog=new THREE.Mesh(new THREE.CylinderGeometry(.20,.20,.20,10),mt("Sensor"));
  P.slog.position.set(0,slogPt.y,slogPt.z);

  const sonPt=hp(.08,Math.PI/2);
  P.sonar=new THREE.Mesh(new THREE.SphereGeometry(1.1,20,12,0,Math.PI*2,0,Math.PI*.5),mt("Sensor"));
  P.sonar.rotation.x=Math.PI;
  P.sonar.position.set(0,sonPt.y*.95,sonPt.z);

  const anG=new THREE.Group(),anGeo=new THREE.BoxGeometry(.16,.08,.45);
  for(let i=0;i<10;i++){
    const t=.10+i*.08;
    const pt=hp(t,Math.PI/2);
    const m=new THREE.Mesh(anGeo,mt("Protection"));
    m.position.set(0,pt.y,pt.z);
    anG.add(m);
  }
  P.anodes=anG;

  const icG=new THREE.Group(),icGeo=new THREE.CylinderGeometry(.20,.20,.03,10);
  [.20,.45,.65].forEach(t=>{
    const pt=hp(t,Math.PI/2);
    const m=new THREE.Mesh(icGeo,mt("Protection",0xb0c0d0));
    m.position.set(0,pt.y,pt.z);
    icG.add(m);
  });
  P.iccp=icG;

  const dmG=new THREE.Group();
  [[.06,Math.PI*.05],[.06,Math.PI*.95],[.92,Math.PI*.05],[.92,Math.PI*.95]].forEach(([t,ang])=>{
    const pt=hp(t,ang);
    const m=new THREE.Mesh(new THREE.PlaneGeometry(.5,.7),mt("Marking"));
    m.position.set(pt.x*.99,pt.y,pt.z);
    m.rotation.y=pt.x>0?-Math.PI/2:Math.PI/2;
    dmG.add(m);
  });
  P.dm=dmG;

  const dbG=new THREE.Group();
  for(let i=0;i<6;i++){
    const t=.15+i*.12;
    const pt=hp(t,Math.PI/2);
    const m=new THREE.Mesh(new THREE.PlaneGeometry(.3,.3),mt("Marking",0xdd3333));
    m.rotation.x=-Math.PI/2;
    m.position.set(0,pt.y-.02,pt.z);
    dbG.add(m);
  }
  P.dbm=dbG;

  const wV=[],wI=[],wN=80,bH=.5;
  for(let i=0;i<=wN;i++){
    const t=i/wN;
    const ptP=hp(t,.01);
    const ptS=hp(t,Math.PI-.01);
    wV.push(ptP.x*.998,bH/2,ptP.z, ptP.x*.998,-bH/2,ptP.z,
            ptS.x*.998,bH/2,ptS.z, ptS.x*.998,-bH/2,ptS.z);
  }
  for(let i=0;i<wN;i++){const b=i*4;wI.push(b,b+1,b+4,b+1,b+5,b+4,b+2,b+6,b+3,b+3,b+6,b+7);}
  const wG=new THREE.BufferGeometry();
  wG.setAttribute("position",new THREE.Float32BufferAttribute(wV,3));
  wG.setIndex(wI);wG.computeVertexNormals();
  P.wlb=new THREE.Mesh(wG,mt("Marking",0xbb1818));

  const dS=new THREE.Shape(),dP=[];
  for(let i=0;i<=60;i++){const t=i/60;const pt=hp(t,.01);dP.push(new THREE.Vector2(pt.x*.88,(t-.5)*LOA));}
  for(let i=60;i>=0;i--){const t=i/60;const pt=hp(t,Math.PI-.01);dP.push(new THREE.Vector2(pt.x*.88,(t-.5)*LOA));}
  dS.setFromPoints(dP);
  P.deck=new THREE.Mesh(new THREE.ShapeGeometry(dS),mt("Deck"));
  P.deck.rotation.x=-Math.PI/2;P.deck.position.y=.2;

  const ssH=LOA*.050,ssZ=tToZ(.65);
  P.ss=new THREE.Mesh(new THREE.BoxGeometry(BEAM*.46,ssH,LOA*.14),mt("Superstructure",0xd0dae4));
  P.ss.position.set(0,ssH/2+.25,ssZ);

  const brH=LOA*.028;
  P.br=new THREE.Mesh(new THREE.BoxGeometry(BEAM*.42,brH,LOA*.06),
    new THREE.MeshStandardMaterial({color:0xd8e8f4,metalness:.02,roughness:.4,transparent:true,opacity:.80,side:THREE.DoubleSide}));
  P.br.position.set(0,ssH+brH/2+.25,ssZ+LOA*.01);

  const fnH=LOA*.04;
  P.fn=new THREE.Mesh(new THREE.CylinderGeometry(BEAM*.035,BEAM*.055,fnH,12),mt("Superstructure",0x8090a0));
  P.fn.position.set(0,ssH+fnH/2+.25,ssZ-LOA*.06);
  const fTop=new THREE.Mesh(new THREE.CylinderGeometry(BEAM*.037,BEAM*.035,fnH*.12,12),
    new THREE.MeshStandardMaterial({color:0x181818,roughness:.85,side:THREE.DoubleSide}));
  fTop.position.y=fnH*.44;P.fn.add(fTop);

  const mG=new THREE.Group(),mMat=mt("Superstructure",0x90a0b0);
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(.08,.11,LOA*.045,6),mMat);
  pole.position.y=LOA*.0225;mG.add(pole);
  const xb=new THREE.Mesh(new THREE.CylinderGeometry(.04,.04,BEAM*.12,4),mt("Superstructure",0x90a0b0));
  xb.rotation.z=Math.PI/2;xb.position.y=LOA*.043;mG.add(xb);
  const radar=new THREE.Mesh(new THREE.BoxGeometry(BEAM*.10,.2,.1),mt("Sensor",0xc0a828));
  radar.position.y=LOA*.043;mG.add(radar);
  mG.position.set(0,ssH+brH+.25,ssZ+LOA*.015);
  P.mast=mG;

  P.fc=new THREE.Mesh(new THREE.BoxGeometry(BEAM*.44,1.4,LOA*.065),mt("Superstructure",0xb8c4d0));
  P.fc.position.set(0,1.0,tToZ(.10));

  Object.entries(P).forEach(([id,o])=>{o.userData.partId=id;o.traverse(c=>{if(c.isMesh)c.userData.partId=id;});});
  return P;
}

// ═══ REACT COMPONENT ════════════════════════════════════════════
export default function ShipDigitalTwin({ foulingData, selectedId, onSelect, embedded } = {}){
  const mntR=useRef(null),rndR=useRef(null),camR=useRef(null),scnR=useRef(null);
  const ptsR=useRef({}),oriR=useRef({}),mshR=useRef([]),rafR=useRef(null);
  const rcR=useRef(new THREE.Raycaster()),mvR=useRef(new THREE.Vector2());
  const ocnR=useRef(null),clkR=useRef(new THREE.Clock());
  const [sel,setSel]=useState(null),[hov,setHov]=useState(null);
  const [exp,setExp]=useState(0),[sbO,setSbO]=useState(false);
  const [coll,setColl]=useState({});
  const [mob,setMob]=useState(false);
  const expRef=useRef(0),selRef=useRef(null),hovRef=useRef(null);
  const orbR=useRef({dn:false,rt:false,mv:false,lx:0,ly:0,rY:.6,rX:-.22,d:140,pX:0,pY:1,pZ:0,tRY:.6,tRX:-.22,tD:140,tPX:0,tPY:1,tPZ:0});
  const flyRef=useRef(null),tchRef=useRef({d:0,t:0,sx:0,sy:0});
  const cats=useMemo(()=>{const m={};GA.forEach(p=>(m[p.c]||(m[p.c]=[])).push(p));return m;},[]);
  const baseMaterialsRef=useRef({});
  const onSelectRef=useRef(onSelect);

  useEffect(()=>{onSelectRef.current=onSelect;},[onSelect]);

  // Sync external selectedId prop
  useEffect(()=>{
    if(selectedId!==undefined && selectedId!==selRef.current){
      doS(selectedId);
      if(selectedId)fly(selectedId);
    }
  },[selectedId]);

  useEffect(()=>{const c=()=>setMob(window.innerWidth<768);c();window.addEventListener("resize",c);return()=>window.removeEventListener("resize",c);},[]);
  useEffect(()=>{const l=document.createElement("link");l.href="https://fonts.googleapis.com/css2?family=Exo+2:wght@400;500;600;700&family=IBM+Plex+Mono:wght@300;400;500&display=swap";l.rel="stylesheet";document.head.appendChild(l);},[]);

  useEffect(()=>{
    const ctr=mntR.current;if(!ctr)return;
    let w=ctr.clientWidth,h=ctr.clientHeight;
    const scn=new THREE.Scene();scnR.current=scn;scn.add(mkSky());
    const cam=new THREE.PerspectiveCamera(42,w/h,.5,1200);camR.current=cam;
    const rnd=new THREE.WebGLRenderer({antialias:true,powerPreference:"high-performance"});
    rnd.setSize(w,h);rnd.setPixelRatio(Math.min(window.devicePixelRatio,2));
    rnd.toneMapping=THREE.ACESFilmicToneMapping;rnd.toneMappingExposure=1.35;
    ctr.appendChild(rnd.domElement);rndR.current=rnd;

    scn.add(new THREE.HemisphereLight(0x8abbdd,0x404838,.5));
    const sun=new THREE.DirectionalLight(0xfff6e8,.95);sun.position.set(50,80,40);scn.add(sun);
    const fill=new THREE.DirectionalLight(0x88aacc,.25);fill.position.set(-40,25,-15);scn.add(fill);
    const rim=new THREE.DirectionalLight(0xddaa77,.15);rim.position.set(-15,12,-50);scn.add(rim);
    const bot=new THREE.DirectionalLight(0x5577aa,.10);bot.position.set(0,-35,0);scn.add(bot);

    const ocn=mkOcean();scn.add(ocn);ocnR.current=ocn;
    const parts=build();ptsR.current=parts;
    const allM=[],oriP={};
    const baseMats={};
    Object.entries(parts).forEach(([id,o])=>{
      scn.add(o);oriP[id]=o.position.clone();
      const colors=[];
      o.traverse(c=>{
        if(c.isMesh){
          allM.push(c);
          colors.push(c.material.color.getHex());
        }
      });
      baseMats[id]=colors;
    });
    oriR.current=oriP;mshR.current=allM;clkR.current.start();
    baseMaterialsRef.current=baseMats;

    const epi=new THREE.Vector3(0,LOA*.012,0),tv=new THREE.Vector3(),tb=new THREE.Box3();
    const loop=()=>{
      rafR.current=requestAnimationFrame(loop);
      const time=clkR.current.getElapsedTime(),o=orbR.current;
      o.rY+=(o.tRY-o.rY)*.08;o.rX+=(o.tRX-o.rX)*.08;o.d+=(o.tD-o.d)*.08;
      o.pX+=(o.tPX-o.pX)*.08;o.pY+=(o.tPY-o.pY)*.08;o.pZ+=(o.tPZ-o.pZ)*.08;
      const f=flyRef.current;
      if(f&&f.p<1){f.p=Math.min(f.p+.02,1);const e=f.p<.5?2*f.p*f.p:-1+(4-2*f.p)*f.p;
        o.tRY=f.a+(f.b-f.a)*e;o.tRX=f.c+(f.d2-f.c)*e;o.tD=f.e+(f.f-f.e)*e;
        o.tPX=f.g+(f.h-f.g)*e;o.tPY=f.i+(f.j-f.i)*e;o.tPZ=f.k+(f.l-f.k)*e;}
      cam.position.x=o.pX+o.d*Math.sin(o.rY)*Math.cos(o.rX);
      cam.position.y=o.pY+o.d*Math.sin(o.rX);
      cam.position.z=o.pZ+o.d*Math.cos(o.rY)*Math.cos(o.rX);
      cam.lookAt(o.pX,o.pY,o.pZ);
      if(ocnR.current)waveO(ocnR.current,time);
      const ev=expRef.current/100;
      Object.entries(ptsR.current).forEach(([id,obj])=>{
        const orig=oriR.current[id];if(!orig)return;
        const ga=GA.find(p=>p.id===id);if(!ga)return;
        tb.setFromObject(obj);tb.getCenter(tv);
        const dir=tv.clone().sub(epi),dl=dir.length();
        if(dl>.01)dir.normalize();else dir.set(0,1,0);
        obj.position.lerp(orig.clone().add(dir.multiplyScalar(dl*(CC[ga.c]?.ex||.8)*ev*2.0)),.07);
      });
      rnd.render(scn,cam);
    };
    loop();
    const onR=()=>{w=ctr.clientWidth;h=ctr.clientHeight;cam.aspect=w/h;cam.updateProjectionMatrix();rnd.setSize(w,h);};
    window.addEventListener("resize",onR);
    return()=>{window.removeEventListener("resize",onR);cancelAnimationFrame(rafR.current);rnd.dispose();if(ctr.contains(rnd.domElement))ctr.removeChild(rnd.domElement);};
  },[]);

  // Apply fouling colours whenever foulingData changes
  useEffect(()=>{
    if(!ptsR.current)return;
    const parts=ptsR.current;
    const bases=baseMaterialsRef.current;
    Object.keys(parts).forEach(id=>{
      const obj=parts[id];
      const fd=foulingData?.[id];
      if(fd && fd.foulingRating!=null && fd.foulingRating>=0 && fd.foulingRating<=5){
        const col=FOULING_COLORS[fd.foulingRating];
        obj.traverse(c=>{
          if(c.isMesh) c.material.color.setHex(col);
        });
      } else if(bases[id]) {
        let ci=0;
        obj.traverse(c=>{
          if(c.isMesh && bases[id]){
            c.material.color.setHex(bases[id][ci]||CC[GA.find(p=>p.id===id)?.c]?.color||0x888888);
            ci++;
          }
        });
      }
    });
  },[foulingData]);

  useEffect(()=>{expRef.current=exp},[exp]);
  useEffect(()=>{selRef.current=sel},[sel]);
  useEffect(()=>{hovRef.current=hov},[hov]);

  const ray=useCallback((cx,cy)=>{
    const cv=rndR.current?.domElement;if(!cv||!camR.current)return null;
    const r=cv.getBoundingClientRect();
    mvR.current.x=((cx-r.left)/r.width)*2-1;mvR.current.y=-((cy-r.top)/r.height)*2+1;
    rcR.current.setFromCamera(mvR.current,camR.current);
    const h=rcR.current.intersectObjects(mshR.current,false);
    if(h.length>0){let o=h[0].object;while(o&&!GA.find(p=>p.id===o.userData.partId))o=o.parent;return o?.userData?.partId||null;}
    return null;
  },[]);

  const glo=useCallback((pid,col,int)=>{const o=ptsR.current[pid];if(!o)return;o.traverse(c=>{if(c.isMesh&&c.material?.emissive){c.material.emissive.set(col);c.material.emissiveIntensity=int;}});},[]);
  const unG=useCallback(pid=>{if(!pid)return;glo(pid,selRef.current===pid?0x00aaff:0x000000,selRef.current===pid ? .3 : 0);},[glo]);
  const doS=useCallback(id=>{
    const prev=selRef.current;
    if(prev)glo(prev,0x000000,0);
    setSel(id);
    if(id)glo(id,0x00aaff,.3);
    if(onSelectRef.current)onSelectRef.current(id);
  },[glo]);
  const fly=useCallback(pid=>{
    const obj=ptsR.current[pid];if(!obj)return;
    const bx=new THREE.Box3().setFromObject(obj),cen=bx.getCenter(new THREE.Vector3()),sz=bx.getSize(new THREE.Vector3()).length();
    const dist=Math.max(sz*4.5,25),o=orbR.current;
    flyRef.current={p:0,a:o.tRY,b:Math.atan2(cen.x-o.tPX,cen.z-o.tPZ)+.35,c:o.tRX,d2:-.18,e:o.tD,f:dist,g:o.tPX,h:cen.x,i:o.tPY,j:cen.y,k:o.tPZ,l:cen.z};
  },[]);

  const onD=useCallback(e=>{const o=orbR.current;o.dn=true;o.rt=e.button===2;o.lx=e.clientX;o.ly=e.clientY;o.mv=false;},[]);
  const onM=useCallback(e=>{
    const o=orbR.current;
    if(o.dn){const dx=e.clientX-o.lx,dy=e.clientY-o.ly;if(Math.abs(dx)>1||Math.abs(dy)>1)o.mv=true;
      if(o.rt){const sp=o.d*.0015;o.tPX-=dx*Math.cos(o.rY)*sp;o.tPZ+=dx*Math.sin(o.rY)*sp;o.tPY+=dy*sp;}
      else{o.tRY-=dx*.004;o.tRX=Math.max(-1.3,Math.min(1.3,o.tRX+dy*.004));}
      o.lx=e.clientX;o.ly=e.clientY;
    }else{const id=ray(e.clientX,e.clientY),prev=hovRef.current;if(prev!==id){if(prev)unG(prev);if(id)glo(id,0x44bbdd,.15);setHov(id);}}
  },[ray,unG,glo]);
  const onU=useCallback(e=>{const o=orbR.current;if(!o.mv&&!o.rt)doS(ray(e.clientX,e.clientY));o.dn=false;},[ray,doS]);
  const onDb=useCallback(e=>{const id=ray(e.clientX,e.clientY);if(id){doS(id);fly(id);}},[ray,doS,fly]);
  const onW=useCallback(e=>{orbR.current.tD=Math.max(10,Math.min(500,orbR.current.tD+e.deltaY*.07));},[]);
  const onTS=useCallback(e=>{const t=e.touches;if(t.length===1){const o=orbR.current;o.dn=true;o.rt=false;o.mv=false;o.lx=t[0].clientX;o.ly=t[0].clientY;tchRef.current.t=Date.now();tchRef.current.sx=t[0].clientX;tchRef.current.sy=t[0].clientY;}else if(t.length===2){const dx=t[0].clientX-t[1].clientX,dy=t[0].clientY-t[1].clientY;tchRef.current.d=Math.sqrt(dx*dx+dy*dy);orbR.current.dn=false;}},[]);
  const onTM=useCallback(e=>{e.preventDefault();const t=e.touches,o=orbR.current;if(t.length===1&&o.dn){const dx=t[0].clientX-o.lx,dy=t[0].clientY-o.ly;if(Math.abs(dx)>2||Math.abs(dy)>2)o.mv=true;o.tRY-=dx*.004;o.tRX=Math.max(-1.3,Math.min(1.3,o.tRX+dy*.004));o.lx=t[0].clientX;o.ly=t[0].clientY;}else if(t.length===2){const dx=t[0].clientX-t[1].clientX,dy=t[0].clientY-t[1].clientY,d=Math.sqrt(dx*dx+dy*dy);o.tD=Math.max(10,Math.min(500,o.tD*(1+(tchRef.current.d/d-1)*.06)));tchRef.current.d=d;}},[]);
  const onTE=useCallback(()=>{const o=orbR.current;if(!o.mv&&Date.now()-tchRef.current.t<350){doS(ray(tchRef.current.sx,tchRef.current.sy)||null);}o.dn=false;},[ray,doS]);
  const rst=useCallback(()=>{const o=orbR.current;flyRef.current={p:0,a:o.tRY,b:.6,c:o.tRX,d2:-.22,e:o.tD,f:140,g:o.tPX,h:0,i:o.tPY,j:1,k:o.tPZ,l:0};doS(null);},[doS]);

  const sG=GA.find(p=>p.id===sel);
  const F="'Exo 2',sans-serif",M="'IBM Plex Mono',monospace";

  const getFoulingLabel=(id)=>{
    if(!foulingData?.[id])return null;
    const r=foulingData[id].foulingRating;
    if(r==null)return null;
    return { rating: r, label: FOULING_LABELS[r]||"Unknown" };
  };

  return(
    <div style={{width:"100%",height:embedded?"100%":"100vh",display:"flex",flexDirection:"column",background:"#e4eaf0",color:"#1e293b",fontFamily:F,overflow:"hidden",position:"relative"}}>
      {!embedded&&<div style={{height:mob?40:46,minHeight:mob?40:46,display:"flex",alignItems:"center",justifyContent:"space-between",padding:mob?"0 10px":"0 18px",background:"rgba(255,255,255,.90)",borderBottom:"1px solid #c0cad6",backdropFilter:"blur(10px)",zIndex:20}}>
        <div style={{display:"flex",alignItems:"center",gap:mob?6:10}}>
          <div style={{width:7,height:7,borderRadius:"50%",background:"#0088bb",boxShadow:"0 0 5px rgba(0,136,187,.5)"}}/>
          <span style={{fontSize:mob?12:15,fontWeight:700,letterSpacing:1}}>SHIP DIGITAL TWIN</span>
        </div>
        <div style={{display:"flex",gap:5,alignItems:"center"}}>
          {!mob&&<span style={{fontSize:9,color:"#8898a8",fontFamily:M}}>LOA {LOA}m · B {BEAM}m · T {DRAFT}m</span>}
          <button onClick={rst} style={{background:"rgba(248,250,252,.8)",border:"1px solid #c0cad6",color:"#475569",padding:mob?"3px 8px":"4px 12px",borderRadius:5,cursor:"pointer",fontFamily:M,fontSize:mob?9:10}}
            onMouseEnter={e=>{e.target.style.background="#0088bb";e.target.style.color="#fff"}} onMouseLeave={e=>{e.target.style.background="rgba(248,250,252,.8)";e.target.style.color="#475569"}}>Reset</button>
          <button onClick={()=>setSbO(!sbO)} style={{background:sbO?"#0088bb":"rgba(248,250,252,.8)",border:"1px solid "+(sbO?"#0088bb":"#c0cad6"),color:sbO?"#fff":"#475569",padding:mob?"3px 7px":"4px 9px",borderRadius:5,cursor:"pointer",fontFamily:M,fontSize:12}}>☰</button>
        </div>
      </div>}

      <div style={{flex:1,display:"flex",overflow:"hidden",position:"relative"}}>
        <div style={{flex:1,position:"relative"}}>
          <div ref={mntR} style={{width:"100%",height:"100%",cursor:hov?"pointer":"grab",touchAction:"none"}}
            onMouseDown={onD} onMouseMove={onM} onMouseUp={onU} onDoubleClick={onDb}
            onWheel={onW} onContextMenu={e=>e.preventDefault()}
            onTouchStart={onTS} onTouchMove={onTM} onTouchEnd={onTE}/>
          {hov&&!mob&&(()=>{const h=GA.find(p=>p.id===hov);const fl=getFoulingLabel(hov);return h?<div style={{position:"absolute",top:12,left:12,background:"rgba(255,255,255,.92)",border:"1px solid #c0cad6",padding:"5px 12px",borderRadius:5,pointerEvents:"none",fontFamily:M,fontSize:10,color:"#0077aa",boxShadow:"0 2px 10px rgba(0,0,0,.08)"}}>
            <span style={{color:"#6a7a8a",marginRight:5}}>{h.c} ›</span>{h.n}
            {fl&&<span style={{marginLeft:8,color:fl.rating>=3?"#dc2626":fl.rating>=2?"#ca8a04":"#16a34a",fontWeight:500}}>FR {fl.rating} — {fl.label}</span>}
          </div>:null})()}
          {sel&&sG&&<div style={{position:"absolute",top:mob?6:12,left:mob?6:undefined,right:mob?6:12,background:"rgba(255,255,255,.94)",border:"2px solid #0088bb",padding:mob?"7px 10px":"8px 14px",borderRadius:7,fontFamily:M,fontSize:11,color:"#0077aa",boxShadow:"0 3px 14px rgba(0,0,0,.10)",display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,zIndex:5,maxWidth:mob?"none":300}}>
            <div>
              <span style={{color:"#6a7a8a",fontSize:9}}>{sG.c} › </span><strong style={{fontSize:mob?12:13}}>{sG.n}</strong><br/>
              <span style={{color:"#6a7a8a",fontSize:9}}>{sG.p}</span>
              {(()=>{const fl=getFoulingLabel(sel);return fl?<><br/><span style={{fontSize:10,fontWeight:600,color:fl.rating>=3?"#dc2626":fl.rating>=2?"#ca8a04":"#16a34a"}}>Fouling: {fl.rating}/5 — {fl.label}</span></>:null;})()}
            </div>
            <button onClick={()=>fly(sG.id)} style={{background:"#0088bb",color:"#fff",border:"none",borderRadius:4,padding:"5px 10px",fontFamily:M,fontSize:9,cursor:"pointer",whiteSpace:"nowrap",fontWeight:500}}>⌖ Zoom</button>
          </div>}
          <div style={{position:"absolute",bottom:0,left:0,right:0,background:"linear-gradient(0deg,rgba(228,234,240,.95) 55%,rgba(228,234,240,0) 100%)",padding:mob?"18px 12px 8px":"24px 20px 12px"}}>
            <div style={{display:"flex",alignItems:"center",gap:mob?8:12}}>
              <span style={{fontFamily:M,fontSize:8,color:"#6a7a8a",letterSpacing:1.2,textTransform:"uppercase",minWidth:mob?36:50,fontWeight:500}}>Explode</span>
              <input type="range" min={0} max={100} value={exp} onChange={e=>setExp(+e.target.value)} style={{flex:1,height:3,accentColor:"#0088bb",cursor:"pointer"}}/>
              <span style={{fontFamily:M,fontSize:10,color:"#0088bb",minWidth:28,textAlign:"right",fontWeight:500}}>{exp}%</span>
              {embedded&&<button onClick={rst} style={{background:"rgba(248,250,252,.8)",border:"1px solid #c0cad6",color:"#475569",padding:"3px 10px",borderRadius:5,cursor:"pointer",fontFamily:M,fontSize:9}}
                onMouseEnter={e=>{e.target.style.background="#0088bb";e.target.style.color="#fff"}} onMouseLeave={e=>{e.target.style.background="rgba(248,250,252,.8)";e.target.style.color="#475569"}}>Reset</button>}
            </div>
            {!mob&&<div style={{fontFamily:M,fontSize:8,color:"#8898a8",marginTop:5}}>Drag orbit · Scroll zoom · Right-drag pan · Click select · Dbl-click zoom</div>}
          </div>
          {foulingData&&<div style={{position:"absolute",top:mob?48:12,left:12,background:"rgba(255,255,255,.92)",border:"1px solid #c0cad6",padding:"6px 10px",borderRadius:5,fontFamily:M,fontSize:9,zIndex:4,pointerEvents:"none"}}>
            <div style={{fontWeight:600,marginBottom:3,color:"#334155",fontSize:8,letterSpacing:1,textTransform:"uppercase"}}>Fouling Rating</div>
            {FOULING_LABELS.map((l,i)=>(
              <div key={i} style={{display:"flex",alignItems:"center",gap:5,marginTop:2}}>
                <div style={{width:10,height:10,borderRadius:2,background:"#"+FOULING_COLORS[i].toString(16).padStart(6,"0")}}/>
                <span style={{color:"#475569"}}>{i} — {l}</span>
              </div>
            ))}
            <div style={{display:"flex",alignItems:"center",gap:5,marginTop:2}}>
              <div style={{width:10,height:10,borderRadius:2,background:"#888",border:"1px dashed #aaa"}}/>
              <span style={{color:"#94a3b8"}}>No data</span>
            </div>
          </div>}
        </div>
        {sbO&&<div style={{width:mob?"82%":270,minWidth:mob?0:270,position:mob?"absolute":"relative",top:0,right:0,bottom:0,background:"rgba(255,255,255,.96)",borderLeft:"1px solid #c0cad6",display:"flex",flexDirection:"column",overflow:"hidden",backdropFilter:"blur(10px)",boxShadow:mob?"-3px 0 16px rgba(0,0,0,.12)":"none",zIndex:15}}>
          {mob&&<div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"8px 14px",borderBottom:"1px solid #dde4ec"}}><span style={{fontFamily:M,fontSize:10,fontWeight:500,color:"#334155"}}>GENERAL ARRANGEMENT</span><button onClick={()=>setSbO(false)} style={{background:"none",border:"none",fontSize:16,color:"#6a7a8a",cursor:"pointer"}}>✕</button></div>}
          <div style={{flex:1,overflowY:"auto",padding:"4px 0",WebkitOverflowScrolling:"touch"}}>
            {!mob&&<div style={{padding:"8px 16px 6px",fontFamily:M,fontSize:9,color:"#8898a8",letterSpacing:1.5,textTransform:"uppercase",fontWeight:500}}>GA · {GA.length} components</div>}
            {Object.entries(cats).map(([cat,items])=>(
              <div key={cat}>
                <div onClick={()=>setColl(p=>({...p,[cat]:!p[cat]}))} style={{display:"flex",alignItems:"center",gap:7,padding:mob?"8px 14px":"6px 16px",cursor:"pointer",borderLeft:"3px solid transparent"}}
                  onMouseEnter={e=>e.currentTarget.style.background="rgba(0,136,187,.03)"} onMouseLeave={e=>e.currentTarget.style.background="transparent"}>
                  <span style={{fontSize:8,color:"#8898a8",fontFamily:M,width:8}}>{coll[cat]?"▸":"▾"}</span>
                  <div style={{width:9,height:9,borderRadius:2,background:CC[cat]?.bg||"#888"}}/>
                  <span style={{fontSize:mob?13:12,fontWeight:600,color:"#2a3a4a"}}>{cat}</span>
                  <span style={{fontSize:9,color:"#8898a8",fontFamily:M,marginLeft:"auto"}}>{items.length}</span>
                </div>
                {!coll[cat]&&items.map(pt=>{const iS=sel===pt.id;const fl=getFoulingLabel(pt.id);
                  return <div key={pt.id} onClick={()=>{doS(pt.id);fly(pt.id);if(mob)setSbO(false);}}
                    style={{padding:mob?"7px 14px 7px 38px":"3px 16px 3px 38px",cursor:"pointer",background:iS?"rgba(0,136,187,.08)":"transparent",borderLeft:iS?"3px solid #0088bb":"3px solid transparent",display:"flex",alignItems:"center",justifyContent:"space-between"}}
                    onMouseEnter={e=>{if(!iS)e.currentTarget.style.background="rgba(0,136,187,.03)";glo(pt.id,0x44bbdd,.15)}}
                    onMouseLeave={e=>{if(!iS)e.currentTarget.style.background="transparent";unG(pt.id)}}>
                    <span style={{fontSize:mob?12:11,fontFamily:M,color:iS?"#0077aa":"#5a6a7a",fontWeight:iS?500:400}}>{pt.n}</span>
                    {fl&&<span style={{fontSize:9,fontWeight:600,color:fl.rating>=3?"#dc2626":fl.rating>=2?"#ca8a04":"#16a34a",marginLeft:6,flexShrink:0}}>FR{fl.rating}</span>}
                  </div>;})}
              </div>))}
          </div>
        </div>}
      </div>
      <style>{`
        input[type="range"]{appearance:none;background:#c0cad6;border-radius:2px;height:3px}
        input[type="range"]::-webkit-slider-thumb{appearance:none;width:16px;height:16px;border-radius:50%;background:linear-gradient(135deg,#0088bb,#00aadd);border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.18);cursor:pointer}
        input[type="range"]::-moz-range-thumb{width:16px;height:16px;border-radius:50%;background:#0088bb;border:2px solid #fff;cursor:pointer}
        ::-webkit-scrollbar{width:4px}::-webkit-scrollbar-track{background:transparent}::-webkit-scrollbar-thumb{background:#c0cad6;border-radius:2px}
        *{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
      `}</style>
    </div>
  );
}
