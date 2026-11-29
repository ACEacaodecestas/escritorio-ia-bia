import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const C = (hex, rough=.57, metal=0) => new THREE.MeshStandardMaterial({color:hex,roughness:rough,metalness:metal});
const mats = {
  wall:C("#f5f2ea",.85),plaster:C("#e1eaeb",.89),dark:C("#17354e",.34,.28),
  trim:C("#435c68",.3,.58),gold:C("#c6b694",.25,.41),white:C("#fffdfa",.60),
  oak:C("#be9267",.55),wood:C("#e2c59d",.65),metal:C("#30444f",.26,.59),
  chair:C("#294862",.64),black:C("#192b40",.38),rubber:C("#142e3b",.87),
  screen:new THREE.MeshStandardMaterial({color:"#091b2b",emissive:"#0c344a",emissiveIntensity:.55,roughness:.3}),
  neon:new THREE.MeshStandardMaterial({color:"#bdfdec",emissive:"#38d8c3",emissiveIntensity:1.55}),
  foliage:C("#2f6955"),plant:C("#568a5b"),soil:C("#41352d"),
  glass:new THREE.MeshStandardMaterial({color:"#d9f3fc",metalness:.03,roughness:.10,transparent:true,opacity:.14,side:THREE.DoubleSide,depthWrite:false}),
  glassBlue:new THREE.MeshStandardMaterial({color:"#e6f9ff",metalness:.02,roughness:.11,transparent:true,opacity:.23,depthWrite:false,side:THREE.DoubleSide})
};
function pos(o,x,y,z){o.position.set(x,y,z);return o;}
function B(parent,w,h,d,mat,x,y,z,rad=0){
  const g=rad?new RoundedBoxGeometry(w,h,d,2,Math.min(rad,w/2-.005,h/2-.005,d/2-.005)):new THREE.BoxGeometry(w,h,d);
  const o=new THREE.Mesh(g,mat);pos(o,x,y,z);o.castShadow=h>.07&&mat!==mats.glass;o.receiveShadow=true;parent.add(o);return o;
}
function Sphere(parent,rad,mat,x,y,z,s=[1,1,1]){
 const mesh=new THREE.Mesh(new THREE.SphereGeometry(rad,20,14),mat);mesh.scale.set(...s);pos(mesh,x,y,z);mesh.castShadow=true;parent.add(mesh);return mesh;
}
function Cylinder(parent,top,bottom,height,mat,x,y,z,segments=14){
 const m=new THREE.Mesh(new THREE.CylinderGeometry(top,bottom,height,Math.max(segments,20)),mat);pos(m,x,y,z);m.castShadow=true;parent.add(m);return m;
}
function textTexture(text,opts={}){
 const canvas=document.createElement("canvas");canvas.width=opts.width||512;canvas.height=opts.height||128;
 const ctx=canvas.getContext("2d");ctx.clearRect(0,0,canvas.width,canvas.height);
 if(opts.bg){ctx.fillStyle=opts.bg;ctx.fillRect(0,0,canvas.width,canvas.height)}
 ctx.fillStyle=opts.color||"#effffa";ctx.textAlign="center";ctx.textBaseline="middle";
 let size=opts.size||52;ctx.font="800 "+size+"px Arial, sans-serif";
 while(ctx.measureText(text).width>canvas.width-28&&size>15){size-=2;ctx.font="800 "+size+"px Arial, sans-serif"}
 if(opts.stroke){ctx.lineWidth=9;ctx.strokeStyle=opts.stroke;ctx.lineJoin="round";ctx.strokeText(text,canvas.width/2,canvas.height/2+2)}
 ctx.fillText(text,canvas.width/2,canvas.height/2+2);
 const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;return tex;
}
export function billboard(text,w=2.4,h=.55,opts={}){
 const tex=textTexture(text,{width:768,height:160,size:75,...opts});
 const mat=new THREE.SpriteMaterial({map:tex,depthWrite:false,transparent:true});
 const sprite=new THREE.Sprite(mat);sprite.scale.set(w,h,1);return sprite;
}
function rug(parent,x,z,w,h,color,rotation=0){
 const mesh=B(parent,w,.035,h,C(color,.9),x,.025,z,.13);mesh.rotation.y=rotation;
 for(let i=1;i<8;i++){let t=B(parent,w-.14,.004,.009,C("#fff7e4",.9),x,.05,z-h/2+(h/8)*i);t.rotation.y=rotation;t.material.transparent=true;t.material.opacity=.1}
}
function woodTexture(){
 const can=document.createElement("canvas");can.width=512;can.height=512;const ctx=can.getContext("2d");
 ctx.fillStyle="#ba9c74";ctx.fillRect(0,0,512,512);
 for(let i=0;i<46;i++){const y=i*12+Math.sin(i*1.8)*3;ctx.fillStyle=i%4?"#c5a780":"#af8c67";ctx.fillRect(0,y,512,1.6)}
 for(let i=0;i<180;i++){const y=(i*47)%512;ctx.strokeStyle=i%3?"#e3c49b33":"#85654c33";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,y);ctx.bezierCurveTo(130,y+3,310,y-4,512,y+1);ctx.stroke()}
 const tex=new THREE.CanvasTexture(can);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(2,1);tex.colorSpace=THREE.SRGBColorSpace;return tex;
}
function corridorTexture(){
 const can=document.createElement("canvas");can.width=512;can.height=512;const ctx=can.getContext("2d");
 ctx.fillStyle="#b9c8c9";ctx.fillRect(0,0,512,512);
 for(let x=0;x<512;x+=64)for(let z=0;z<512;z+=64){
  ctx.fillStyle=(x+z)%128?"#cbd6d4":"#c1d1cf";ctx.fillRect(x+1,z+1,62,62);
  ctx.fillStyle="#97adae66";ctx.fillRect(x,z,1,64);ctx.fillRect(x,z,64,1);
 }
 const tex=new THREE.CanvasTexture(can);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(4,1);tex.colorSpace=THREE.SRGBColorSpace;return tex;
}
function wall(parent,x,z,w,h,rot=0,mat=mats.wall){
 const p=B(parent,w,h,.16,mat,x,h/2,z,.03);p.rotation.y=rot;
 B(parent,w,.095,.22,mats.gold,x,.085,z).rotation.y=rot;
 B(parent,w,.08,.22,mats.white,x,h-.055,z).rotation.y=rot;
 return p;
}
function glassPanel(parent,x,z,w,h,rot=0){
 const frame=new THREE.Group();pos(frame,x,0,z);frame.rotation.y=rot;parent.add(frame);
 B(frame,w,.065,.095,mats.metal,0,.11,0);
 B(frame,w,.062,.095,mats.metal,0,h,0);
 B(frame,.06,h,.09,mats.metal,-w/2,h/2,0);
 B(frame,.06,h,.09,mats.metal,w/2,h/2,0);
 B(frame,w-.10,h-.2,.026,mats.glass,0,h/2+.03,0);
 B(frame,w,.042,.08,mats.gold,0,1.03,.03);
 return frame;
}
function pot(parent,x,z,scale=1){
 const g=new THREE.Group();pos(g,x,0,z);g.scale.setScalar(scale);parent.add(g);
 Cylinder(g,.32,.24,.55,C("#f0e2d3"),0,.28,0,12);
 Cylinder(g,.25,.25,.045,mats.soil,0,.56,0);
 Cylinder(g,.034,.028,.85,C("#417054"),0,.98,0);
 for(let i=0;i<12;i++){const a=i*2.399,y=.76+(i%5)*.18;
 const leaf=Sphere(g,.26,i%3?mats.plant:mats.foliage,Math.cos(a)*(.22+(i%2)*.12),y,Math.sin(a)*(.2+(i%3)*.07),[.52,1.05,.44]);leaf.rotation.z=Math.cos(a)*.55}
 return g;
}
function coatRack(parent,x,z){
 Cylinder(parent,.05,.06,1.65,mats.metal,x,.83,z);
 Cylinder(parent,.38,.3,.07,mats.metal,x,.06,z);
 for(let i=0;i<4;i++){const a=i*Math.PI/2;const b=B(parent,.36,.045,.045,mats.metal,x+Math.cos(a)*.15,1.56,z+Math.sin(a)*.15);b.rotation.y=-a}
}
const screenRegistry=new Map();
function monitor(parent,x,z,facing=1,agent=""){
 const g=new THREE.Group();
 pos(g,x,.895,z);g.rotation.y=facing===-1?Math.PI:0;g.scale.set(1.10,1.10,1.10);parent.add(g);
 Cylinder(g,.08,.08,.28,mats.metal,0,.14,-.06);
 B(g,.55,.035,.38,mats.metal,0,.025,-.05,.02);
 B(g,1.02,.66,.065,mats.dark,0,.51,0,.06);
 B(g,.94,.56,.015,mats.screen,0,.51,.044,.02);
 const can=document.createElement("canvas");can.width=600;can.height=360;
 const ctx=can.getContext("2d"),tex=new THREE.CanvasTexture(can);tex.colorSpace=THREE.SRGBColorSpace;
 // A imagem aparece somente na frente, voltada ao agente sentado.
 // A parte traseira é opaca, como um monitor real. Nunca espelhar a tela atrás.
 const panel=new THREE.Mesh(new THREE.PlaneGeometry(.87,.51),new THREE.MeshBasicMaterial({map:tex,side:THREE.FrontSide,depthWrite:true,depthTest:true}));
 pos(panel,0,.51,.057);g.add(panel);
 const rear=new THREE.Mesh(new THREE.PlaneGeometry(.87,.51),new THREE.MeshStandardMaterial({color:"#132739",roughness:.78,metalness:.12,side:THREE.FrontSide}));
 rear.rotation.y=Math.PI;pos(rear,0,.51,-.054);g.add(rear);
 const ui={ctx,tex,phase:"idle",query:"",answer:"",agent};
 function redraw(){
  const c=ctx,w=600,h=360,txt=(ui.query||"").toLowerCase();
  const category=/whats\s?app|zap|grupo|aps\s*l[ií]deres/.test(txt)?"whatsapp":
   /e-?mail|gmail|correspond|caixa de entrada|mensagem recebida/.test(txt)?"email":
   /relat|resumo|pdf|excel/.test(txt)?"report":
   /moviment|entrada|sa[ií]da|perda/.test(txt)?"movements":
   /cesta|destino|estoque|distribui|retirada/.test(txt)?"ace":"conversation";
  const colors={
   whatsapp:["#106e57","#e5f8f1","#39d89d"],
   email:["#345b97","#eef5ff","#80beff"],
   report:["#4b5785","#ebf0ff","#b8baff"],
   movements:["#5f4a83","#f8ecff","#d5aef8"],
   ace:["#1d706e","#f0fffa","#80e2cb"],
   conversation:["#285070","#eef8ff","#9fd2e7"]
  };
  const [main,background,accent]=colors[category];
  const round=(x,y,width,height,r,color)=>{
    c.fillStyle=color;c.beginPath();c.roundRect(x,y,width,height,r);c.fill();
  };
  c.fillStyle=background;c.fillRect(0,0,w,h);
  round(0,0,w,56,0,main);
  c.textAlign="left";c.textBaseline="middle";c.fillStyle="#ffffff";
  c.font="bold 24px Arial";
  const titles={whatsapp:"WHATSAPP / GRUPO APS",email:"CORRESPONDÊNCIA",report:"RELATÓRIO ACE",movements:"MOVIMENTAÇÕES",ace:"CESTAS / ESTOQUE",conversation:"ATENDIMENTO"};
  c.fillText(titles[category],25,28);
  round(418,12,160,32,16,ui.phase==="working"?"#d9ad55":ui.phase==="done"?"#3ac59d":"#89a3b9");
  c.font="bold 15px Arial";c.fillStyle="#122d3c";
  c.fillText(ui.phase==="working"?"CONSULTANDO"+(".".repeat(Math.floor(Date.now()/480)%4)):ui.phase==="done"?"CONCLUÍDO":"PRONTO",431,29);
  if(category==="email"){
   round(24,72,552,190,13,"#ffffff");
   c.fillStyle="#556d86";c.font="bold 17px Arial";
   c.fillText("De: Aislan  •  GEPE",44,99);
   c.fillText("Para: destinatário em revisão",44,136);
   round(43,155,510,1,0,"#c7d7e6");
   c.fillStyle="#32587d";c.font="18px Arial";
   c.fillText("Assunto: "+(ui.phase==="working"?"Preparando rascunho":"E-mail preparado"),45,184);
   round(45,210,450,11,5,"#d6e6f5");round(45,231,348,10,5,"#d6e6f5");
  }else if(category==="whatsapp"){
   round(22,72,555,198,14,"#ccebe0");
   round(50,90,230,40,18,"#ffffff");
   c.fillStyle="#276651";c.font="bold 16px Arial";c.fillText("Grupo APS • Conversa",67,110);
   round(218,150,328,52,15,"#a8e4c1");
   c.fillStyle="#184c3c";c.fillText(ui.phase==="working"?"Preparando mensagem...":"Resumo pronto para conferir",231,177);
   round(49,220,270,29,15,"#ffffff");
  }else if(category==="ace"||category==="report"||category==="movements"){
   const labels=category==="movements"?["ENTRADAS","SAÍDAS","PERDAS"]:category==="report"?["CESTAS","DESTINOS","TOTAL"]:["DISPONÍVEIS","DESTINOS","RETIRADAS"];
   for(let i=0;i<3;i++){
    const x=22+i*188;round(x,76,173,89,10,"#ffffff");
    c.fillStyle="#476b78";c.font="bold 15px Arial";c.fillText(labels[i],x+12,102);
    c.fillStyle="#1e6c66";c.font="bold 30px Arial";c.fillText(ui.phase==="working"?"…":"✓",x+12,144);
   }
   round(22,178,555,90,12,"#ffffff");
   const bar=[.80,.44,.91,.63,.56,.71,.32];
   for(let i=0;i<7;i++)round(44+i*73,235-bar[i]*49,42,bar[i]*49,5,i%2?accent:main);
  }else{
   round(22,75,554,185,12,"#ffffff");
   round(46,110,95,95,48,"#7dadaf");
   c.font="bold 56px Arial";c.fillStyle="#ffffff";c.fillText("B",72,164);
   c.fillStyle="#214c60";c.font="bold 23px Arial";c.fillText("Atendimento em andamento",169,138);
   c.font="17px Arial";c.fillText("Assistente de IA • GEPE",169,173);
  }
  round(20,285,558,57,10,main);
  c.font="bold 17px Arial";c.fillStyle="#ffffff";
  const line=String(ui.phase==="done"&&ui.answer?ui.answer:ui.query||"Aguardando solicitação").replace(/\s+/g," ").trim();
  let short=line;
  while(c.measureText(short).width>510&&short.length>14)short=short.slice(0,-2);
  if(short.length<line.length)short=short.trim()+"…";
  c.fillText(short,34,314);
  tex.needsUpdate=true;
 }
 ui.redraw=redraw;
 redraw();
 if(agent)screenRegistry.set(agent,ui);
 return g;
}
function tickMonitors(){
 const now=Date.now();
 for(const ui of screenRegistry.values()){
  if(ui.phase==="working"&&now-(ui.lastPaint||0)>450){
   ui.lastPaint=now;ui.redraw();
  }
 }
}
function getMonitorStatus(agent){const ui=screenRegistry.get(agent);return ui?{phase:ui.phase,query:ui.query,answer:ui.answer}:null;}
function updateMonitor(agent,info={}){
 const ui=screenRegistry.get(agent);if(!ui)return false;
 ui.phase=String(info.phase||"idle");
 ui.query=String(info.query||"").slice(0,220);
 ui.answer=String(info.answer||"").slice(0,220);
 ui.redraw();return true;
}
function chair(parent,x,z,rot=0){
 const g=new THREE.Group();pos(g,x,0,z);g.rotation.y=rot;parent.add(g);
 Cylinder(g,.09,.09,.62,mats.metal,0,.35,0);
 B(g,.8,.13,.76,mats.chair,0,.76,0,.14);
 B(g,.78,.98,.14,mats.chair,0,1.21,-.37,.07);
 B(g,.72,.07,.10,mats.metal,0,1.59,-.33,.03);
 for(const s of [-1,1]){B(g,.05,.08,.45,mats.metal,s*.46,1.00,-.035,.025);B(g,.26,.05,.12,mats.chair,s*.48,1.05,.11,.025)}
 for(let i=0;i<5;i++){const a=i*Math.PI*2/5;let leg=B(g,.48,.055,.07,mats.metal,Math.cos(a)*.21,.14,Math.sin(a)*.21);leg.rotation.y=-a;Sphere(g,.09,mats.rubber,Math.cos(a)*.47,.08,Math.sin(a)*.47)}
 return g;
}
function desk(parent,x,z,flip=1,variant="work",agent=""){
 const g=new THREE.Group();pos(g,x,0,z);g.rotation.y=flip<0?Math.PI:0;parent.add(g);
 const isCounter=variant==="counter",wide=isCounter?3.75:3.28;
 B(g,wide,.13,1.45,mats.oak,0,.83,0,.065);
 B(g,wide-.1,.075,1.35,mats.gold,0,.74,0);
 for(const side of [-1,1])B(g,.12,.74,1.10,mats.metal,side*(wide/2-.17),.41,0,.03);
 for(const side of [-1,1])B(g,1.18,.50,.06,mats.dark,side*wide/4,.43,-.52,.015);
 // Monitor de 21'' visível e apoiado, inclusive na recepção da Bia.
 const mainMonitor=monitor(g,isCounter?.12:-.42,-.20,1,agent);
 if(isCounter){mainMonitor.scale.set(1.24,1.24,1.24);mainMonitor.rotation.y=-.10}
 if(variant==="analysis"||variant==="automation")monitor(g,.67,-.17,1,"");
 B(g,1.05,.025,.34,C("#b6c4c8"),.02,.91,.47,.016);
 for(let i=0;i<8;i++)B(g,.075,.012,.1,mats.dark,-.37+i*.105,.928,.47,.005);
 Sphere(g,.07,C("#dbe5e5"),.75,.92,.43,[.75,.3,1.1]);
 if(isCounter){
  // Bloco de notas e vaso de recepção, ambos apoiados no tampo.
  B(g,.46,.024,.36,mats.white,-1.14,.908,.36,.012);
  Cylinder(g,.12,.10,.19,C("#f5eee4"),1.27,1.00,-.21);
  B(g,wide,.38,.09,mats.white,0,.65,-.69,.032);
 }
 return g;
}
function couch(parent,x,z,r=0){
 const g=new THREE.Group();pos(g,x,0,z);g.rotation.y=r;parent.add(g);
 const up=C("#294c70",.76);
 B(g,2.30,.32,.87,up,0,.52,0,.18);
 B(g,2.27,.78,.19,up,0,.88,-.43,.10);
 for(const s of [-1,1]) B(g,.23,.65,.92,up,s*1.13,.69,0,.09);
 B(g,.9,.23,.78,C("#e7e2d8"),-.54,.68,.02,.10);
 B(g,.9,.23,.78,C("#9ab4b3"),.48,.68,.02,.10);
 for(const s of [-1,1]) for(const f of [-1,1])B(g,.1,.19,.11,mats.dark,s*1,.16,f*.33,.02);
}
function shelf(parent,x,z,rotation=0){
 const g=new THREE.Group();pos(g,x,0,z);g.rotation.y=rotation;parent.add(g);
 B(g,2.55,2.26,.53,mats.wood,0,1.15,0,.05);
 B(g,2.38,2.08,.48,mats.dark,0,1.17,.03);
 for(let j=0;j<4;j++){
   B(g,2.42,.095,.59,mats.wood,0,.18+j*.61,.03,.015);
   for(let i=0;i<8;i++){
    const hue=["#cfb28a","#e9eddb","#4f909e","#c5dcd5","#c1a587","#5d8993"];
    const h=.24+(i%3)*.07;
    B(g,.15,h,.34,C(hue[(i+j)%hue.length]),-.98+i*.27,.23+j*.61+h/2,.04,.012);
   }
 }
}
function board(parent,x,z,rot=0,type="notes"){
 const g=new THREE.Group();pos(g,x,1.75,z);g.rotation.y=rot;parent.add(g);
 B(g,2.36,1.2,.09,mats.wood,0,0,0,.04);
 B(g,2.23,1.08,.02,type==="notes"?C("#214b57"):C("#e8eee9"),0,0,.06);
 const tex=textTexture(type==="notes"?"GEPE  •  ACE":"PAINEL DE METAS",{width:512,height:128,size:42,color:type==="notes"?"#baf5df":"#264950"});
 const p=new THREE.Mesh(new THREE.PlaneGeometry(2.04,.49),new THREE.MeshBasicMaterial({map:tex,transparent:true,side:THREE.DoubleSide}));pos(p,0,.25,.08);g.add(p);
 if(type!=="notes")for(let i=0;i<5;i++)B(g,.19,.14+i*.1,.03,C(i%2?"#48a89d":"#91b2c1"),-.7+i*.33,-.35+i*.05,.095,.01);
}
function signage(parent,x,z,text,size=2.6){
 // Placa sempre legível A PARTIR DO CORREDOR. O lado com salas z>0 fica voltado a -Z.
 const front=z>=0?-1:1;
 const mat=new THREE.MeshBasicMaterial({map:textTexture(text,{width:768,height:160,size:65,color:"#effffa"}),transparent:true,side:THREE.FrontSide,depthWrite:false});
 for(const side of [-1,1])B(parent,.045,2.50,.095,mats.metal,x+side*size*.445,1.25,z,.015);
 B(parent,size*.91,.43,.09,mats.dark,x,2.56,z,.035);
 B(parent,size*.85,.018,.10,mats.neon,x,2.36,z);
 const frontFace=new THREE.Mesh(new THREE.PlaneGeometry(size*.82,.34),mat);
 pos(frontFace,x,2.56,z+front*.052);
 frontFace.rotation.y=front===1?0:Math.PI;
 parent.add(frontFace);
 return frontFace;
}
function cooler(parent,x,z){
 const g=new THREE.Group();pos(g,x,0,z);parent.add(g);
 B(g,.78,1.48,.71,mats.white,0,.79,0,.12);
 B(g,.75,.34,.70,mats.dark,0,1.43,.03,.10);
 B(g,.62,.23,.12,C("#277db1",.22),0,1.40,.39,.04);
 B(g,.54,.06,.04,mats.neon,0,1.14,.37,.02);
 for(let i=0;i<2;i++)Sphere(g,.07,i?C("#db6d5d"):C("#47b8d6"),-.18+i*.36,1.14,.39);
 const bottle=new THREE.Mesh(new THREE.CylinderGeometry(.19,.28,.62,16,1),new THREE.MeshStandardMaterial({color:"#75d9f4",transparent:true,opacity:.61,metalness:.05,roughness:.24}));pos(bottle,0,1.90,-.08);g.add(bottle);
 Cylinder(g,.13,.13,.12,mats.white,0,2.22,-.08);
 B(g,.62,.16,.012,C("#1c6c90"),0,.86,.363,.022);return g;
}
function lamp(parent,x,z){
 // Luminária de teto compacta: sem disco branco grande sobre a cabeça dos personagens.
 const g=new THREE.Group();pos(g,x,2.72,z);parent.add(g);
 Cylinder(g,.16,.16,.035,mats.metal,0,0,0,18);
 const surface=new THREE.MeshStandardMaterial({color:"#dacbb1",emissive:"#ffe5ae",emissiveIntensity:.05,roughness:.5});
 Cylinder(g,.11,.11,.009,surface,0,-.024,0,18);
 const light=new THREE.PointLight("#ffe5b0",0,7,1.5);pos(light,0,-.22,0);g.add(light);
 return {light,surface};
}
function createScene() {
 const scene=new THREE.Scene();scene.background=new THREE.Color("#bdd0db");scene.fog=new THREE.Fog("#bdd0db",40,80);return scene;
}
function solarAltitudeFortaleza(date=new Date()){
 const lat=-3.7319*Math.PI/180, lon=-38.5267;
 const n=Math.floor((Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),date.getUTCDate())-Date.UTC(date.getUTCFullYear(),0,0))/86400000);
 const h=date.getUTCHours()+date.getUTCMinutes()/60;
 const g=2*Math.PI/365*(n-1+(h-12)/24);
 const eq=229.18*(.000075+.001868*Math.cos(g)-.032077*Math.sin(g)-.014615*Math.cos(2*g)-.040849*Math.sin(2*g));
 const dec=.006918-.399912*Math.cos(g)+.070257*Math.sin(g)-.006758*Math.cos(2*g)+.000907*Math.sin(2*g)-.002697*Math.cos(3*g)+.00148*Math.sin(3*g);
 const mins=date.getUTCHours()*60+date.getUTCMinutes()+date.getUTCSeconds()/60;
 const tst=((mins+eq+4*lon)%1440+1440)%1440;
 const ha=(tst/4-180)*Math.PI/180;
 const angle=Math.sin(lat)*Math.sin(dec)+Math.cos(lat)*Math.cos(dec)*Math.cos(ha);
 return Math.asin(Math.max(-1,Math.min(1,angle)))*180/Math.PI;
}
export function buildWorld(scene){
 const building=new THREE.Group();scene.add(building);
 const wood=new THREE.MeshStandardMaterial({map:woodTexture(),roughness:.82});
 const tile=new THREE.MeshStandardMaterial({map:corridorTexture(),roughness:.69});
 B(building,26.4,.38,21.1,mats.dark,0,-.28,0,.17);
 B(building,25.8,.13,20.6,mats.white,0,-.06,0,.1);
 for(let side of [-1,1]){
   B(building,25.1,.025,6.90,wood,0,0,side*6.06);
   B(building,25.1,.027,5.22,tile,0,.006,0);
   B(building,25.2,.04,.13,mats.gold,0,.034,side*2.56);
 }
 for(let i=0;i<10;i++){
   const x=-11.75+i*2.6;
   B(building,.025,.013,4.68,mats.white,x,.042,0);
 }
 for(let j=0;j<2;j++){
   B(building,24.7,.016,.027,mats.neon,0,.055,-1.50+j*3.0);
 }
 const xs=[-8.30,0,8.30];
 // Fachada envidraçada: a tela e os personagens ficam visíveis da câmera.
 wall(building,0,-9.58,25.2,2.55);
 for(let x of [-10.05,-5.02,0,5.02,10.05])glassPanel(building,x,9.58,5.05,2.55);
 for(let x of [-12.55,12.55]){
    wall(building,x,0,19.30,2.55,Math.PI/2);
 }
 for(let x of [-4.18,4.18]){
   for(let z of [-6.07,6.07])glassPanel(building,x,z,6.96,2.5,Math.PI/2);
 }
 const indoorLights=[];
  const cfg=[
   ["analista","INDICADORES ACE",-8.30,-6.16,"#d8e4e6"],
   ["recepcao","BIA · GEPE ACE",0,-6.16,"#e0e7e2"],
   ["estoque","ESTOQUE",6.55,-6.16,"#e9e4dc"],
   ["automacao","AUTOMAÇÃO",-8.30,6.16,"#e3e7e8"],
   ["coordenador","COORDENADORA",0,6.16,"#e3e8e5"],
   ["secretaria","SECRETARIA",8.30,6.16,"#e4e7ea"]
 ];
 const stations={};
 cfg.forEach(([key,title,x,z,col],i)=>{
  const front=z<0?-2.59:2.59;
  const behind=z<0?-9.60:9.60;
  const small=key==="estoque";
   const floor=B(building,small?4.70:8.14,.025,6.82,C(col,.95),x,.018,z,.025);
  floor.material.transparent=true;floor.material.opacity=.40;
  if(small){
     glassPanel(building,5.05,front,1.74,2.5);glassPanel(building,8.03,front,1.74,2.5);
     for(const dx of [-.72,.72])B(building,.075,2.55,.10,mats.metal,x+dx,1.28,front,.02);
   }else{
     for(const dx of [-1,1])glassPanel(building,x+dx*2.59,front,3.05,2.5);
     for(const dx of [-1,1])B(building,.085,2.6,.1,mats.metal,x+dx*1.11,1.3,front,.02);
   }
  rug(building,x,z+(z<0?-.2:.2),small?3:4.7,4.6,i===0?"#a5b8a9":i===2?"#c1ac83":i===4?"#9bb4c5":"#b7a99c");
  const labelX=x;signage(building,labelX,front,key==="recepcao"?"BIA • RECEPÇÃO":title,key==="coordenador"?2.7:2.6);
  const deskZ=z<0?-7.12:7.12;
  const flip=z<0?1:-1;
  if(key==="recepcao") desk(building,x,deskZ,flip,"counter",key);
  else desk(building,x,deskZ,flip,key==="analista"?"analysis":key==="automacao"?"automation":"work",key);
  const seatZ=z<0?-5.88:5.88;
   chair(building,x,seatZ,z<0?Math.PI:0);
   if(small){pot(building,4.67,-8.96,.49);pot(building,8.55,-3.36,.45);}
   else{pot(building,x-3.42,z<0?-8.3:8.3,.76);pot(building,x+3.31,z<0?-3.28:3.28,.64);}
   B(building,small?4.50:8.05,.08,.10,mats.metal,x,2.66,z,.02);
   indoorLights.push(lamp(building,x,z));
  board(building,x,behind+(z<0?.17:-.17),z<0?0:Math.PI,key==="analista"||key==="coordenador"?"goals":"notes");
  if(key==="estoque") shelf(building,4.72,-8.14,Math.PI/2);
  if(key==="secretaria") shelf(building,x-2.7,7.85,Math.PI/2);
  if(key==="automacao") {
   const g=new THREE.Group();pos(g,-5.67,0,7.9);building.add(g);
   B(g,1.08,1.62,.56,mats.dark,0,.83,0,.07);
   for(let j=0;j<4;j++){B(g,.74,.22,.04,mats.screen,0,.37+j*.34,.31,.015);B(g,.33,.026,.024,mats.neon,0,.39+j*.34,.34)}
  }
  if(key==="coordenador"){
   B(building,1.18,1.72,.56,mats.wood,x+2.88,.86,8.25,.12);
   for(let k=0;k<3;k++)B(building,.98,.04,.47,mats.dark,x+2.88,.33+k*.53,8.52,.02);
  }
  stations[key]={key,name:title,x,z:seatZ,deskZ,doorZ:z<0?-2.35:2.35,lane:z<0?-.82:.82,homeAngle:z<0?Math.PI:0};
 });
 // COPA: sala própria, dividida do estoque por vidro e entrada pelo corredor.
 B(building,3.44,.028,6.82,C("#c6e0da",.83),10.78,.018,-6.10,.03);
 glassPanel(building,9.04,-6.11,6.91,2.55,Math.PI/2);
 // Entrada de 1,25 m; não bloquear passagem.
 glassPanel(building,9.66,-2.59,1.24,2.55);
 glassPanel(building,11.96,-2.59,1.14,2.55);
 signage(building,10.79,-2.59,"COPA",1.95);
 cooler(building,11.70,-6.52);
 B(building,2.76,.14,.77,mats.oak,10.77,.86,-8.92,.05);
 for(const x of [9.52,12.02])B(building,.11,.77,.60,mats.metal,x,.42,-8.92,.02);
 // Frigobar apoiado no piso e xícaras apoiadas no tampo y=.93.
 B(building,.85,1.45,.70,mats.white,9.57,.745,-7.47,.05);
 B(building,.55,.035,.045,mats.metal,9.57,1.07,-7.10,.012);
 for(let i=0;i<4;i++)Cylinder(building,.08,.064,.17,C("#e9f3f2"),10.04+i*.36,1.015,-8.88,12);
 B(building,.42,.24,.32,mats.dark,11.75,1.045,-8.92,.05);
 B(building,.42,.04,.34,mats.white,11.75,.95,-8.92,.012);
 B(building,3.25,.08,.10,mats.metal,10.80,2.66,-5.42,.02);
 indoorLights.push(lamp(building,10.80,-5.42));
 // Sofá de repouso: encosto para a parede oeste, assentos voltados ao corredor.
 // Mantemos um espaço frontal para Bia se aproximar e deitar, sem atravessar paredes.
 const restSofa={x:-11.50,z:.80,rotation:Math.PI/2,approachX:-10.20,approachZ:1.70,footX:-11.46,footZ:1.78,seatY:.76};
 B(building,2.8,.045,2.04,C("#7c9b9a"),-10.25,.055,.8,.20);
 couch(building,restSofa.x,restSofa.z,restSofa.rotation);
 B(building,.84,.36,.84,mats.oak,-9.35,.25,1.26,.12);
 pot(building,-11.90,-1.85,.70);
 const hallLights=[];
 for(const x of [-9.7,-3.3,3.3,9.7]){
   B(building,1.40,.09,.12,mats.dark,x,2.60,0,.02);
   for(const dx of [-.42,0,.42])Cylinder(building,.16,.16,.04,mats.white,x+dx,2.53,0,18);
   const light=new THREE.PointLight("#ffe2b2",0,10,1.9);
   pos(light,x,2.36,0);building.add(light);hallLights.push(light);
 }
 // Área externa pequena para emoldurar a arquitetura.
 const outer=new THREE.Group();scene.add(outer);
 B(outer,32,.28,30,C("#a5b5b3",.85),0,-.63,0);
 for(const x of [-14.15,14.15])for(const z of [-10.7,10.7]){
  B(outer,1.1,.47,1.1,mats.white,x,-.1,z,.12);
  Cylinder(outer,.04,.06,.76,C("#706950"),x,.48,z);
  for(let i=0;i<8;i++)Sphere(outer,.27,i%2?mats.plant:mats.foliage,x+Math.cos(i*2.1)*.22,.85+i%3*.13,z+Math.sin(i*2.1)*.19,[.95,.7,.9]);
 }
 // Lounge moderno em frente à fachada, fora das rotas dos personagens.
 const lounge=new THREE.Group();scene.add(lounge);
 B(lounge,10.4,.027,4.2,C("#d9cbb8",.91),0,-.015,12.55,.12);
 couch(lounge,-2.25,12.55,Math.PI);
 couch(lounge,2.28,12.55,Math.PI);
 Cylinder(lounge,.76,.76,.105,C("#b38964",.28,.18),0,.53,12.48,28);
 Cylinder(lounge,.065,.065,.45,mats.metal,0,.29,12.48,12);
 Cylinder(lounge,.38,.39,.06,mats.dark,0,.058,12.48,20);
 pot(lounge,-5.35,13.05,.78);pot(lounge,5.35,13.05,.78);
 B(building,25.0,.045,.07,mats.neon,0,.06,10.0,.015);
 // Iluminação conectada ao nascer e pôr do sol de Fortaleza (UTC de relógio real).
 const hemi=new THREE.HemisphereLight("#f9fbff","#859cad",2.40);scene.add(hemi);
 const sun=new THREE.DirectionalLight("#fff4e1",3.25);sun.position.set(-12,22,12);
 sun.castShadow=true;const shadowRes=window.innerWidth<850?1024:1536;sun.shadow.mapSize.set(shadowRes,shadowRes);
 sun.shadow.camera.left=-21;sun.shadow.camera.right=21;sun.shadow.camera.top=20;sun.shadow.camera.bottom=-20;
 sun.shadow.camera.near=.5;sun.shadow.camera.far=60;sun.shadow.bias=-.00032;sun.shadow.normalBias=.025;scene.add(sun);
 const rim=new THREE.DirectionalLight("#b3dafa",1.55);rim.position.set(15,12,-11);scene.add(rim);
 const skyDay=new THREE.Color("#d5e4ec"),skyNight=new THREE.Color("#738ca4");
 function updateLighting(now=new Date()){
   const altitude=solarAltitudeFortaleza(now);
   const daylight=THREE.MathUtils.smoothstep(altitude,-6,6);
   const lampsOn=1-daylight;
   hemi.intensity=1.12+1.35*daylight;sun.intensity=3.15*daylight;
   sun.castShadow=daylight>.04;rim.intensity=.95+.65*daylight;
   indoorLights.forEach(({light,surface})=>{light.intensity=1.3+4.6*lampsOn;surface.emissiveIntensity=.36+1.55*lampsOn;});
   hallLights.forEach(l=>l.intensity=.85+3.9*lampsOn);
   scene.background.copy(skyNight).lerp(skyDay,daylight);
   scene.fog.color.copy(scene.background);
   return {night:altitude<-.5,mode:altitude<-.5?"NOITE · LUZES LIGADAS":"DIA · LUZ NATURAL",altitude:+altitude.toFixed(1),lamps:indoorLights.length+hallLights.length};
 }
 const lighting=updateLighting();
 return {updateMonitor,getMonitorStatus,tickMonitors,stations,water:{x:11.39,z:-5.60},copa:{doorX:10.80,doorZ:-2.59,waterX:11.39,waterZ:-5.60},restSofa,meeting:{x:2.9,z:0},scene,building,lighting,updateLighting};
}