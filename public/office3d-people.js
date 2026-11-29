import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { billboard } from "./office3d-world.js?v=45";

const skins=["#c89277","#ae7864","#7c5139","#e1b59c","#aec2d0","#966952"];
const configs=[
  {key:"recepcao",name:"Bia",female:true,skin:"#e8b79b",hair:"#3f2a25",shirt:"#177c93",pants:"#354f64",accent:"#59e6ba",style:"waves",outfit:"polo",eyeColor:"#74442e",faceWidth:1.00},
  {key:"analista",name:"Clara",female:true,skin:"#d8a286",hair:"#2c242b",shirt:"#354b70",pants:"#2b394f",accent:"#ddc5aa",style:"bob",outfit:"blazer",eyeColor:"#76513c",faceWidth:.98,glasses:true},
  {key:"estoque",name:"Nina",female:true,skin:"#946047",hair:"#252026",shirt:"#538d78",pants:"#384853",accent:"#e1bb8e",style:"curly",outfit:"utility",eyeColor:"#482923",faceWidth:1.05},
  {key:"secretaria",name:"Lia",female:true,skin:"#c79378",hair:"#382525",shirt:"#ba6c83",pants:"#3c435c",accent:"#f6d9b7",style:"pony",outfit:"blouse",eyeColor:"#6b4630",faceWidth:.96},
  // NEXO: preserve o modelo do robô, as cores e a função originais.
  {key:"automacao",name:"Nexo",robot:true,skin:"#dce8e6",hair:"#ffffff",shirt:"#d6e6e9",pants:"#46677b",accent:"#38d9bf"},
  {key:"coordenador",name:"Helena",female:true,skin:"#bd886b",hair:"#4f3c36",shirt:"#285269",pants:"#30465c",accent:"#d8c0a4",style:"updo",outfit:"executive",eyeColor:"#62402b",faceWidth:1.02}
];
function M(col,rough=.7,metal=0){return new THREE.MeshStandardMaterial({color:col,roughness:rough,metalness:metal})}
function mesh(parent,geo,material,x=0,y=0,z=0){const m=new THREE.Mesh(geo,material);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m}
function sphere(parent,r,mat,x,y,z,s=[1,1,1]){const o=mesh(parent,new THREE.SphereGeometry(r,26,18),mat,x,y,z);o.scale.set(...s);return o}
function box(parent,w,h,d,mat,x,y,z,round=0){const g=round?new RoundedBoxGeometry(w,h,d,3,Math.min(round,w/2-.003,h/2-.003,d/2-.003)):new THREE.BoxGeometry(w,h,d);return mesh(parent,g,mat,x,y,z)}
function cylinder(parent,rTop,rBottom,h,mat,x,y,z){return mesh(parent,new THREE.CylinderGeometry(rTop,rBottom,h,18),mat,x,y,z)}
function line(parent,points,color,thick=.015){const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));parent.add(mesh(new THREE.Group(),new THREE.TubeGeometry(curve,16,thick,5,false),M(color)));return null}
function arm(parent,side,skin,shirt,pants){
 // Ombro discreto integrado ao tórax, sem "bola" exposta.
 const pivot=new THREE.Group();pivot.position.set(side*.438,1.87,0);parent.add(pivot);
 sphere(pivot,.124,shirt,side*.012,-.105,0,[.74,.70,.86]);
 const upper=box(pivot,.248,.47,.255,shirt,side*.023,-.318,0,.115);
 upper.rotation.z=-side*.07;
 const elbow=new THREE.Group();elbow.position.set(side*.028,-.52,0);pivot.add(elbow);
 sphere(elbow,.088,skin,0,0,0,[.84,.82,.85]);
 const sleeve=box(elbow,.201,.31,.200,skin,0,-.190,0,.095);
 sphere(elbow,.109,skin,0,-.388,.013,[.87,.58,.75]);
 for(let i=0;i<4;i++){
   const finger=sphere(elbow,.024,skin,(i-1.5)*.042,-.463,.062,[.74,1.53,.87]);
   finger.rotation.z=(i-1.5)*.03;
 }
 sphere(elbow,.040,skin,-side*.098,-.388,.018,[.76,1.10,.85]);
 return {pivot,elbow};
}
function leg(parent,side,pants,shoes){
 const hip=new THREE.Group();hip.position.set(side*.22,1.11,0);parent.add(hip);
 cylinder(hip,.21,.17,.52,pants,0,-.275,0);
 sphere(hip,.172,pants,0,-.54,0);
 const knee=new THREE.Group();knee.position.set(0,-.52,0);hip.add(knee);
 cylinder(knee,.165,.125,.51,pants,0,-.26,0);
 const shoe=sphere(knee,.19,shoes,0,-.56,.13,[1.02,.49,1.49]);
 box(knee,.34,.045,.40,M("#e6d5c3"),0,-.64,.14,.016);
 return {hip,knee};
}
function curveLine(parent, pts, color, thickness=.008){
 const points=pts.map(v=>new THREE.Vector3(...v));
 const path=new THREE.CatmullRomCurve3(points);
 return mesh(parent,new THREE.TubeGeometry(path,26,thickness,6,false),M(color,.55));
}
function shapeEye(parent,side,skin,hair,glasses=false,cfg={}){
 const eye=new THREE.Group();
 eye.position.set(side*.132,.071,.279);parent.add(eye);
 const eyeSize=cfg.key==="recepcao"?1.04:cfg.key==="coordenador"?0.95:1;
 eye.scale.setScalar(eyeSize);
 const cream=M("#fffdf8",.33),iris=M(cfg.eyeColor||"#724532",.26),pupil=M("#251a19",.22),spark=M("#ffffff",.16);
 // Baixo relevo, não olhos redondos de boneco saindo da cabeça.
 sphere(eye,.072,cream,0,0,.003,[1.02,.91,.29]);
 sphere(eye,.040,iris,side*.005,-.004,.026,[1,1,.35]);
 sphere(eye,.024,pupil,side*.006,-.004,.037,[1,1,.37]);
 sphere(eye,.009,spark,-.015,.011,.047,[1,1,.7]);
 sphere(eye,.004,spark,.017,-.016,.045,[1,1,.65]);
 curveLine(parent,[[side*.055,.121,.281],[side*.132,.138,.292],[side*.205,.118,.270]],"#4b3029",.009);
 curveLine(parent,[[side*.052,.182,.257],[side*.112,.195,.272],[side*.181,.185,.264],[side*.218,.164,.241]],cfg.hair,.013);
 if(glasses){
   const frame=new THREE.Mesh(new THREE.TorusGeometry(.089,.007,8,38),M("#8c7869",.35,.24));
   frame.position.set(side*.132,.073,.314);frame.scale.y=.90;parent.add(frame);
 }
 return eye;
}
function eyes(face,skin,hair,glasses=false,cfg={}){
 const eyes3d=[
   shapeEye(face,-1,skin,hair,glasses,cfg),
   shapeEye(face,1,skin,hair,glasses,cfg)
 ];
 if(glasses){
   box(face,.097,.012,.013,M("#8c7869",.35,.24),0,.083,.317,.004);
   for(const side of [-1,1])box(face,.085,.009,.009,M("#8c7869",.35,.24),side*.25,.074,.223,.004);
 }
 // Pequeno nariz de perfil suave com ponta sutil e narinas discretas.
 sphere(face,.032,skin,0,-.039,.294,[.58,1.34,.43]);
 sphere(face,.033,skin,0,-.087,.302,[.88,.56,.53]);
 const nostril=M("#9e705f",.92);
 for(const side of [-1,1])sphere(face,.009,nostril,side*.022,-.097,.316,[.85,.45,.30]);
 // Boca com cantos levemente erguidos, sorriso delicado como na referência.
 curveLine(face,[[-.114,-.148,.250],[-.071,-.165,.284],[0,-.173,.293],[.071,-.165,.284],[.114,-.148,.250]],"#92594e",.008);
 curveLine(face,[[-.067,-.172,.281],[0,-.180,.288],[.067,-.172,.281]],"#cd877a",.004);
 const cheeks=new THREE.MeshStandardMaterial({color:"#e99a8a",roughness:.95,transparent:true,opacity:.16,depthWrite:false});
 for(const side of [-1,1])sphere(face,.073,cheeks,side*.241,-.069,.233,[.94,.42,.17]);
 return eyes3d;
}
function makeFaceDetails(cfg){
 const canvas=document.createElement("canvas");canvas.width=768;canvas.height=768;
 const c=canvas.getContext("2d");const dark=cfg.eyeColor||"#5c4233";
 const left=cfg.key==="recepcao"?218:220,right=550;
 // Sombra discreta e realista das cavidades oculares, sem globos externos.
 for(const cx of [left,right]){
  const shadow=c.createRadialGradient(cx,300,16,cx,300,108);
  shadow.addColorStop(0,"rgba(105,53,45,.22)");shadow.addColorStop(.55,"rgba(139,81,73,.055)");shadow.addColorStop(1,"rgba(139,81,73,0)");
  c.fillStyle=shadow;c.beginPath();c.ellipse(cx,300,108,78,0,0,Math.PI*2);c.fill();
  // White-of-eye slightly almond shaped, with lashes.
  c.save();c.beginPath();c.moveTo(cx-76,303);c.bezierCurveTo(cx-40,265,cx+38,265,cx+76,304);c.bezierCurveTo(cx+42,334,cx-37,336,cx-76,303);c.closePath();c.clip();
  c.fillStyle="#fff7f1";c.fillRect(cx-85,260,170,90);
  const iris=c.createRadialGradient(cx+4,303,8,cx+3,303,38);
  iris.addColorStop(0,"#1d1515");iris.addColorStop(.34,dark);iris.addColorStop(.75,"#92654d");iris.addColorStop(1,"#352923");
  c.fillStyle=iris;c.beginPath();c.ellipse(cx+3,305,33,37,0,0,Math.PI*2);c.fill();
  c.fillStyle="#1d1818";c.beginPath();c.ellipse(cx+5,306,19,26,0,0,Math.PI*2);c.fill();
  c.fillStyle="rgba(255,255,255,.9)";c.beginPath();c.ellipse(cx-7,289,11,9,0,0,Math.PI*2);c.fill();
  c.fillStyle="rgba(255,255,255,.65)";c.beginPath();c.ellipse(cx+16,321,5,5,0,0,Math.PI*2);c.fill();
  c.restore();
  c.strokeStyle="#452e2b";c.lineWidth=13;c.lineCap="round";c.beginPath();c.moveTo(cx-76,302);c.bezierCurveTo(cx-40,267,cx+28,268,cx+76,301);c.stroke();
  c.strokeStyle="rgba(67,39,34,.34)";c.lineWidth=6;c.beginPath();c.moveTo(cx-64,324);c.quadraticCurveTo(cx,344,cx+68,325);c.stroke();
  c.strokeStyle=cfg.hair;c.lineWidth=21;c.lineCap="round";c.beginPath();c.moveTo(cx-73,230);c.quadraticCurveTo(cx-15,203,cx+76,231);c.stroke();
 }
 // Nose bridge and nostrils as warm shaded paint, no bead/sphere nose.
 const ng=c.createLinearGradient(345,300,418,420);
 ng.addColorStop(0,"rgba(137,77,68,0)");ng.addColorStop(.53,"rgba(133,70,57,.15)");ng.addColorStop(1,"rgba(143,76,67,.02)");
 c.fillStyle=ng;c.beginPath();c.ellipse(388,385,36,76,.04,0,Math.PI*2);c.fill();
 c.strokeStyle="rgba(130,71,61,.37)";c.lineWidth=7;c.lineCap="round";
 c.beginPath();c.moveTo(384,392);c.bezierCurveTo(368,423,384,438,405,437);c.stroke();
 c.fillStyle="rgba(123,64,57,.32)";
 for(const x of [370,408]){c.beginPath();c.ellipse(x,447,13,5,0,0,Math.PI*2);c.fill();}
 // Smile: real lip shapes with restrained corner elevation.
 c.strokeStyle="rgba(126,62,59,.50)";c.lineWidth=7;
 c.beginPath();c.moveTo(304,520);c.bezierCurveTo(347,548,429,548,472,517);c.stroke();
 c.fillStyle="rgba(170,86,87,.40)";
 c.beginPath();c.moveTo(321,525);c.bezierCurveTo(352,539,373,541,387,536);c.bezierCurveTo(413,546,439,531,455,525);
 c.bezierCurveTo(418,562,362,569,321,525);c.fill();
 c.strokeStyle="rgba(255,220,208,.57)";c.lineWidth=4;c.beginPath();c.moveTo(361,554);c.quadraticCurveTo(400,560,432,547);c.stroke();
 // Blush and gentle cheek contour.
 for(const x of [177,592]){
  const blush=c.createRadialGradient(x,431,5,x,431,98);
  blush.addColorStop(0,"rgba(229,106,101,.19)");blush.addColorStop(1,"rgba(221,105,108,0)");
  c.fillStyle=blush;c.beginPath();c.arc(x,431,98,0,Math.PI*2);c.fill();
 }
 if(cfg.glasses){
  c.strokeStyle="rgba(79,61,58,.9)";c.lineWidth=10;
  for(const x of [left,right]){c.beginPath();c.roundRect(x-85,269,170,85,27);c.stroke();}
  c.beginPath();c.moveTo(305,285);c.quadraticCurveTo(385,269,465,286);c.stroke();
 }
 const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=8;
 const geo=new THREE.PlaneGeometry(.62,.61,32,24),pos=geo.attributes.position;
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i);
  pos.setZ(i,.010-.056*Math.pow(x/.31,2)-.009*Math.pow(y/.305,2));
 }
 geo.computeVertexNormals();
 const mat=new THREE.MeshBasicMaterial({map:tex,transparent:true,alphaTest:.015,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
 const overlay=new THREE.Mesh(geo,mat);overlay.position.set(0,-.019,.317);
 return overlay;
}
function hairRibbon(face,points,radius,material){
 const p=points.map(a=>new THREE.Vector3(...a));
 const path=new THREE.CatmullRomCurve3(p,false,"catmullrom",.33);
 const segments=24, sides=9, frames=path.computeFrenetFrames(segments,false),verts=[],normals=[],indices=[];
 for(let i=0;i<=segments;i++){
   const u=i/segments,point=path.getPointAt(u);
   const taper=.70+.30*Math.sin(Math.PI*Math.min(.98,u+.10)),r=radius*taper*(1-.45*u*u);
   for(let k=0;k<sides;k++){
    const theta=2*Math.PI*k/sides;
    const normal=frames.normals[i].clone().multiplyScalar(Math.cos(theta)).addScaledVector(frames.binormals[i],Math.sin(theta));
    const point3=point.clone().addScaledVector(normal,r);
    verts.push(point3.x,point3.y,point3.z);normals.push(normal.x,normal.y,normal.z);
    if(i<segments){const a=i*sides+k,b=i*sides+(k+1)%sides,c=(i+1)*sides+k,d=(i+1)*sides+(k+1)%sides;indices.push(a,c,b,b,c,d)}
   }
 }
 const geo=new THREE.BufferGeometry();
 geo.setAttribute("position",new THREE.Float32BufferAttribute(verts,3));
 geo.setAttribute("normal",new THREE.Float32BufferAttribute(normals,3));geo.setIndex(indices);geo.computeVertexNormals();
 return mesh(face,geo,material);
}
function sculptHair(face,cfg,hair){
 // Cabelo em camadas contínuas ao redor do crânio, sem as antigas bolas sobrepostas.
 // O couro cabeludo é raso; o rosto inteiro permanece visível.
 const style=cfg.style;
 sphere(face,.34,hair,0,style==="waves"?.205:.235,-.070,[1.11,style==="waves"?.64:.70,1.00]);
 if(style==="waves"){
   // BIA: castanho escuro, volume lateral, franja lateral e ondas até os ombros.
   sphere(face,.31,hair,0,-.082,-.187,[1.13,1.18,.58]);
   for(const side of [-1,1]){
     for(let k=0;k<5;k++){
       const back=k*.052;
       const x=side*(.287+.013*Math.sin(k));
       hairRibbon(face,[
        [x*.85,.295,-.04-back],[x,.20,-.045-back],
        [x+side*.035,.045,-.045-back],[x-side*.017,-.097,-.02-back],
        [x+side*.023,-.237,-.055-back],[x-side*.018,-.365,-.095-back]
       ],.054+(4-k)*.004,hair);
     }
   }
   // Franja baixa e lateral, mantida acima das sobrancelhas.
   for(let k=0;k<3;k++){
     const x=-.24+k*.12;
     hairRibbon(face,[[x-.06,.372,.035],[x,.347,.133],[x+.09,.316,.173]],.053,hair);
   }
   // Ondas laterais mais próximas da frente, para não parecer um capacete liso.
   for(const side of [-1,1]){
     for(let k=0;k<4;k++){
       const z=.045-k*.045;
       hairRibbon(face,[
         [side*.295,.255,z],[side*.335,.095,z+.018],
         [side*.312,-.075,z+.032],[side*.350,-.190,z+.018],
         [side*.310,-.330,z-.006]
       ],.046+k*.004,hair);
     }
   }
 }else if(style==="bob"){
   // CLARA: bob liso e elegante, na linha do queixo, com risca lateral.
   sphere(face,.29,hair,0,-.02,-.195,[1.18,1.06,.54]);
   for(const side of [-1,1]){
     for(let k=0;k<5;k++){
       const z=-.04-k*.055;
       hairRibbon(face,[[side*.29,.26,z],[side*.335,.08,z],[side*.335,-.12,z],[side*.315,-.29,z-.02]],.060,hair);
     }
   }
   for(let k=0;k<5;k++){
     const x=-.27+k*.1;
     hairRibbon(face,[[x,.32,.035],[x+.06,.275,.147],[x+.075,.225,.135]],.037,hair);
   }
 }else if(style==="curly"){
   // NINA: cachos bem definidos, textura volumosa com fios curtos naturais.
   sphere(face,.33,hair,0,.20,-.12,[1.27,.89,1.07]);
   for(let row=0;row<4;row++){
     const y=.40-row*.105,rad=.25+row*.032;
     for(let j=0;j<12;j++){
       const ang=(j/12)*Math.PI*2+row*.35;
       const x=rad*Math.cos(ang),z=-.09+rad*.73*Math.sin(ang);
       sphere(face,.071,hair,x,y,z,[1,.94,1]);
     }
   }
   for(const side of [-1,1]){
     for(let k=0;k<5;k++){
       hairRibbon(face,[
        [side*.28,.15,-.09-k*.035],[side*.35,.035,-.055-k*.03],
        [side*.305,-.115,-.04-k*.02],[side*.34,-.28,-.12-k*.02]
       ],.045,hair);
     }
   }
 }else if(style==="pony"){
   // LIA: cabelo longo preso num rabo de cavalo, com franja lateral fina.
   sphere(face,.285,hair,0,.035,-.15,[1.13,1.05,.80]);
   hairRibbon(face,[[0,.245,-.30],[.10,.04,-.41],[.12,-.19,-.47],[.09,-.48,-.45]],.131,hair);
   for(const side of [-1,1])for(let k=0;k<3;k++){
     hairRibbon(face,[[side*.27,.22,-.05-k*.05],[side*.31,.06,-.04-k*.045],
      [side*.29,-.125,-.06-k*.04]],.052,hair);
   }
   hairRibbon(face,[[-.20,.337,.060],[-.09,.275,.158],[.04,.230,.175],[.18,.248,.119]],.052,hair);
 }else if(style==="updo"){
   // HELENA: coque baixo elegante com fios curtos junto às orelhas.
   sphere(face,.29,hair,0,.03,-.18,[1.10,1.12,.73]);
   sphere(face,.165,hair,0,-.075,-.335,[1.25,1,.77]);
   for(const side of [-1,1])for(let k=0;k<3;k++){
     hairRibbon(face,[[side*.27,.25,-.045-k*.06],[side*.32,.11,-.055-k*.06],
       [side*.30,-.10,-.10-k*.05]],.049,hair);
   }
   for(let k=0;k<5;k++){
     const x=-.25+k*.112;
     hairRibbon(face,[[x,.34,.043],[x*.80,.287,.151],[x*.65,.245,.148]],.042,hair);
   }
 }
}
function createCharacter(cfg,station){
 const root=new THREE.Group();root.position.set(station.x,-.14,station.z);root.rotation.y=station.homeAngle;root.scale.setScalar(.88);
 const skin=M(cfg.skin,cfg.robot?.8:.68), shirt=M(cfg.shirt,cfg.robot?.67:.56), pants=M(cfg.pants,.76),
  accent=M(cfg.accent,.38,.18),hair=M(cfg.hair,cfg.robot?.9:.82),shoes=M("#28323b",.72),metal=M("#e6f6f6",.33,.4);
 const robot=!!cfg.robot;
 // feet, legs and hips.
 const leftLeg=leg(root,-1,pants,shoes),rightLeg=leg(root,1,pants,shoes);
 sphere(root,.405,pants,0,1.07,0,[1.07,.38,.78]);
 // Torso não cônico, com cintura e caixa torácica proporcional.
 const torso=new THREE.Group();torso.position.set(0,1.40,0);root.add(torso);
 const jacket=box(torso,.77,.73,.53,shirt,0,.06,-.025,.095);
 // Ombros e cintura anatômicos, sem tronco feito de bolas.
 const chest=box(torso,.80,.25,.56,shirt,0,.28,-.021,.085);
 chest.rotation.x=-.015;
 box(torso,.66,.045,.47,shirt,0,-.363,0,.02);

 // Roupas femininas individualizadas sem alterar a carcaça do Nexo.
 if(!robot){
   const outfit=cfg.outfit;
   const ivory=M("#f4eee4",.64),seam=M("#d9e3e4",.7),shirtDark=M(cfg.shirt,.62);
   if(outfit==="polo"){
      const inner=M("#0a5164",.66);
      for(const side of [-1,1]){
        const c=box(torso,.19,.19,.066,inner,side*.103,.393,.314,.024);
        c.rotation.z=side*.21;
      }
      for(let i=0;i<3;i++)sphere(torso,.018,ivory,0,.215-i*.112,.329,[1,1,.25]);
      box(torso,.175,.10,.016,shirtDark,-.22,.16,.333,.028);
      box(torso,.19,.025,.015,accent,-.22,.12,.346,.005);
   }else if(outfit==="blazer"||outfit==="executive"){
      const light=outfit==="executive"?M("#f3e9db",.58):M("#eaf1f2",.59);
      box(torso,.245,.54,.038,light,0,.082,.328,.035);
      for(const side of [-1,1]){
        const lapel=box(torso,.125,.38,.035,shirtDark,side*.148,.19,.351,.032);
        lapel.rotation.z=-side*.23;
      }
      sphere(torso,.020,outfit==="executive"?accent:M("#d1e2e9"),0,-.13,.358,[.88,1,.28]);
      if(outfit==="executive"){
        sphere(torso,.028,accent,.25,.245,.334,[.91,.98,.30]);
        box(torso,.13,.021,.015,accent,.225,.178,.348,.004);
      }else{
        box(torso,.19,.026,.024,ivory,-.20,.17,.347,.006);
      }
   }else if(outfit==="utility"){
      const trim=M("#c9e2cc",.71),pocket=M(cfg.shirt,.62);
      box(torso,.20,.17,.036,pocket,-.20,.035,.348,.025);
      box(torso,.20,.17,.036,pocket,.20,.035,.348,.025);
      for(const side of [-1,1])box(torso,.195,.023,.022,trim,side*.20,.12,.371,.007);
      box(torso,.045,.33,.018,trim,0,.085,.328,.012);
   }else if(outfit==="blouse"){
      const lining=M("#f7e6e0",.62);
      box(torso,.18,.35,.033,lining,0,.16,.34,.035);
      for(const side of [-1,1]){
        const leaf=box(torso,.13,.22,.028,lining,side*.10,.345,.336,.028);
        leaf.rotation.z=side*.34;
      }
      box(torso,.14,.035,.012,accent,0,.08,.365,.008);
   }
   // Identificação do setor junto à roupa.
   box(torso,.255,.095,.028,accent,.205,.16,.344,.018);
   box(torso,.17,.016,.012,ivory,.215,.165,.367,.005);
   // Crachá alinhado ao peito como no desenho aprovado.
 }else{
   box(torso,.71,.51,.1,M("#294b60",.36,.5),0,.085,.328,.12);
   box(torso,.54,.28,.04,new THREE.MeshStandardMaterial({color:"#6ef0d9",emissive:"#26c6c4",emissiveIntensity:1.3}),0,.10,.387,.07);
   for(const s of [-1,1])sphere(torso,.07,accent,s*.3,.36,.365);
 }
 const leftArm=arm(root,-1,skin,shirt,pants),rightArm=arm(root,1,skin,shirt,pants);
 if(robot){
   for(const a of [leftArm,rightArm]){
    box(a.pivot,.17,.24,.18,accent,0,-.27,.075,.025);
   }
 }
 cylinder(root,.145,.18,.23,skin,0,2.00,0);
 const face=new THREE.Group();face.position.set(0,2.30,.04);root.add(face);
 const headMat=robot?M("#e5eaea",.24,.44):skin;
 if(robot){
   box(face,.70,.59,.54,headMat,0,.0,0,.15);
   box(face,.62,.32,.05,M("#1b3547",.15,.4),0,.015,.284,.09);
   const glow=new THREE.MeshStandardMaterial({color:"#9cfff5",emissive:"#45e7d2",emissiveIntensity:1.7});
   for(const s of [-1,1])box(face,.14,.065,.014,glow,s*.18,.037,.319,.03);
   box(face,.25,.025,.023,glow,0,-.11,.324,.01);
   cylinder(face,.10,.13,.15,headMat,0,.37,0);
   sphere(face,.073,glow,0,.47,0);
 }else{
   // Rosto esculpido: testa suave, maçãs do rosto e mandíbula com queixo natural.
   const geometry=new THREE.SphereGeometry(1,48,36);
   const attr=geometry.attributes.position;
   const faceWidth=Number(cfg.faceWidth)||1;
   for(let i=0;i<attr.count;i++){
     const x=attr.getX(i),y=attr.getY(i),z=attr.getZ(i);
     const jaw=Math.pow(Math.max(0,-y-.06),1.45);
     const cheek=.020*Math.exp(-Math.pow((y+.12)/.34,2));
     const temple=.045*Math.max(0,y);
     const width=(.354+temple+cheek-.148*jaw)*faceWidth;
     const depth=.287-.038*jaw;
     attr.setXYZ(i,x*width,y*.410,z*depth);
   }
   geometry.computeVertexNormals();
   mesh(face,geometry,skin,0,.006,-.01);
   for(const side of [-1,1]){
     sphere(face,.064,skin,side*.317,-.012,-.039,[.39,.90,.52]);
   }
   // Traços faciais desenhados em alta resolução sobre o rosto 3D curvo.
   // Não modificar a face do Nexo.
   face.add(makeFaceDetails(cfg));
   face.userData.eyeParts=[];
   sculptHair(face,cfg,hair);
 }
 // Nameplate and thought bubble are spatial and raycast selectable.
 const name=billboard(cfg.name.toUpperCase(),1.45,.40,{color:"#102c4d",stroke:"#eaf8fb",size:88});
 name.position.set(0,2.94,.03);root.add(name);
 const bubble=billboard("OLÁ!",1.5,.36,{bg:"#f8f8f1",color:"#1c4959",size:70});
 bubble.position.set(.40,3.38,.1);bubble.visible=false;root.add(bubble);
 const cup=new THREE.Group();
 const body=cylinder(cup,.10,.083,.18,M("#edfcfb",.5),0,0,0);
 const rim=cylinder(cup,.105,.105,.03,M("#bddce1",.38),0,.095,0);
 const handle=new THREE.Mesh(new THREE.TorusGeometry(.06,.016,5,16),M("#edfcfb"));handle.position.set(.108,0,0);cup.add(handle);
 cup.position.set(0,-.48,.08);rightArm.elbow.add(cup);cup.visible=false;
 const badge=box(root,.185,.055,.028,accent,.17,1.56,.339,.012);
 if(cfg.key==="recepcao"){
   box(root,.137,.173,.018,M("#ecfff7",.44),.17,1.485,.369,.010);
   box(root,.078,.025,.010,accent,.17,1.505,.385,.006);
   const tag=billboard("BIA",.136,.057,{color:"#133d52",bg:"#edfff7",size:70});
   tag.position.set(.17,1.441,.391);root.add(tag);
 }
 const selected=new THREE.Mesh(new THREE.RingGeometry(.66,.74,42),new THREE.MeshBasicMaterial({color:"#5af1c5",side:THREE.DoubleSide,transparent:true,opacity:.85,depthWrite:false}));
 selected.rotation.x=-Math.PI/2;selected.position.y=.056;root.add(selected);selected.visible=false;
 root.traverse(o=>{o.userData.agent=cfg.key});
 const person={key:cfg.key,name:cfg.name,attentive:false,avatar:cfg.robot?"🤖":"👩🏻‍💼",station,root,face,torso,leftLeg,rightLeg,leftArm,rightArm,nameTag:name,bubble,cup,selected,eyes:face.userData.eyeParts||[],mode:"sit",sitBlend:1,clock:Math.random()*3,poseOffset:Math.random()*6,speechTimer:0,restProgress:0,restFrom:null,restTarget:null,restYaw:0,restAfterRoute:false};
 for(const limb of [leftLeg,rightLeg]){limb.hip.rotation.x=-1.32;limb.knee.rotation.x=1.32;}
 for(const limb of [leftArm,rightArm]){limb.pivot.rotation.x=-.62;limb.elbow.rotation.x=-.94;}
 return person;
}

export function createPeople(scene,stations){
 const persons=configs.map(c=>createCharacter(c,stations[c.key]));
 persons.forEach(p=>scene.add(p.root));
 return persons;
}
export function setMessage(person,phrase,duration=2.4){
 if(person.bubble.material.map)person.bubble.material.map.dispose();
 const msg=billboard(String(phrase).slice(0,15),2.15,.48,{bg:"#fefdf8",color:"#14394b",size:68});
 person.bubble.material.map=msg.material.map;
 person.bubble.scale.copy(msg.scale);
 person.bubble.visible=true;person.speechTimer=duration;
}
export function updatePose(p,t,dt){
 const state=p.mode,walk=state==="walk",talk=state==="talk",drink=state==="drink";
 const resting=state==="lying"||state==="rest"||state==="gettingup";
 const seated=state==="sit"||state==="work";
 const wave=t*8+p.poseOffset;
 const alpha=1-Math.exp(-Math.max(0,dt)*5);
 p.sitBlend+=(Number(seated)-p.sitBlend)*alpha;
 const sit=p.sitBlend;
 p.torso.rotation.set(.012*Math.sin(t*1.3+p.poseOffset),0,.006*Math.sin(t*1.6+p.poseOffset));
 p.face.rotation.y=(talk?.13:.035)*Math.sin(t*(talk?2.6:1.0)+p.poseOffset);
 p.face.rotation.z=.012*Math.sin(t*1.1+p.poseOffset);
 if(!resting)p.root.position.y=-.14*sit+(walk?.032*Math.abs(Math.sin(wave)):0);
 for(const [idx,leg] of [p.leftLeg,p.rightLeg].entries()){
  const side=idx?-1:1;
  leg.hip.rotation.x=-1.32*sit+(walk?.44*Math.sin(wave+idx*Math.PI):0);
  leg.knee.rotation.x=1.32*sit+(walk?Math.max(0,-.46*Math.sin(wave+idx*Math.PI)):0);
  leg.hip.rotation.z=side*(walk?.023:.008);
 }
 for(const [idx,arm] of [p.leftArm,p.rightArm].entries()){
  const side=idx?-1:1;
  const typing=.029*Math.sin(t*5.2+idx*2+p.poseOffset);
  const angle=walk?.35*Math.sin(wave+idx*Math.PI)
   :drink&&idx===1?-1.52
   :talk?-.25+.09*Math.sin(t*3+idx)
   :-.69+typing;
  arm.pivot.rotation.set(angle,0,side*(walk?.035:.05));
  arm.elbow.rotation.x=drink&&idx===1?-1.05:seated?-.94:-.28;
 }
 p.face.rotation.x=drink?-.10+Math.sin(t*3)*.035:talk?Math.sin(t*2)*.028:0;
 if(p.eyes.length){
   // Piscar rápido e orgânico, em intervalos distintos para cada personagem.
   const beat=Math.sin(t*1.27+p.poseOffset*1.8);
   const blink=Math.pow(Math.max(0,beat),32);
   for(const eye of p.eyes)eye.scale.y=1-.91*blink;
 }
 p.cup.visible=drink;
 // Transição suave de pé -> deitado -> levantando, apoiado no assento do sofá.
 if(state==="lying"&&p.restFrom&&p.restTarget){
   p.restProgress=Math.min(1,p.restProgress+Math.max(0,dt)/1.55);
   const ease=p.restProgress*p.restProgress*(3-2*p.restProgress);
   p.root.position.copy(p.restFrom).lerp(p.restTarget,ease);
   p.root.rotation.set(-Math.PI/2*ease,p.restYaw*(1-ease),0,"XYZ");
   p.cup.visible=false;p.nameTag.visible=p.restProgress<.60;p.selected.visible=false;
   if(p.restProgress>=1){p.mode="rest";p.root.position.copy(p.restTarget);p.root.rotation.set(-Math.PI/2,0,0,"XYZ");}
 }else if(state==="rest"&&p.restTarget){
   p.root.position.copy(p.restTarget);p.root.rotation.set(-Math.PI/2,0,0,"XYZ");
   p.nameTag.visible=false;p.selected.visible=false;p.cup.visible=false;
   p.torso.rotation.x=.012*Math.sin(t*.8+p.poseOffset);
   p.leftArm.pivot.rotation.x=-.14;p.rightArm.pivot.rotation.x=-.14;
 }else if(state==="gettingup"&&p.restTarget&&p.riseTarget){
   p.restProgress=Math.min(1,p.restProgress+Math.max(0,dt)/1.50);
   const ease=p.restProgress*p.restProgress*(3-2*p.restProgress);
   p.root.position.copy(p.getUpFrom||p.restTarget).lerp(p.riseTarget,ease);
   p.root.rotation.set((p.getUpRotationX??(-Math.PI/2))*(1-ease),0,0,"XYZ");
   p.nameTag.visible=p.restProgress>.55;p.cup.visible=false;
   if(p.restProgress>=1){
     p.root.rotation.set(0,0,0);p.root.position.copy(p.riseTarget);
     p.nameTag.visible=true;
     p.mode="walk";const resume=p.afterStanding;p.afterStanding=null;
     if(typeof resume==="function")resume();
   }
 }
 if(p.speechTimer>0){p.speechTimer-=dt;if(p.speechTimer<=0)p.bubble.visible=false}
 p.selected.material.opacity=.6+Math.sin(t*3)*.25;
}