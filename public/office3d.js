import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { buildWorld } from "./office3d-world.js?v=45";
import { createPeople, updatePose, setMessage } from "./office3d-people.js?v=51";

const stage=document.getElementById("office3d");
const canvas=document.getElementById("office3dCanvas");
const loading=document.getElementById("sceneLoading");
const $=id=>document.getElementById(id);
const agentEmoji={recepcao:"👩🏻‍💼",analista:"👩🏻‍💻",estoque:"👩🏾‍🔧",secretaria:"👩🏻‍💼",automacao:"🤖",coordenador:"👩🏽‍💼"};
const labelState={sit:"Sentado · trabalhando no setor",work:"Sentado · trabalhando no setor",walk:"Caminhando pelo escritório",talk:"Conversando com colega",drink:"Bebendo água",lying:"Deitando no sofá do repouso",rest:"Deitada · descansando no sofá",gettingup:"Levantando do sofá"};
let renderer,scene,camera,controls,people,selected,world;
let follow=false,tour=false,paused=false,elapsed=0,autoTimer=48,autoIndex=0,animationFrame=0;
let focusPos=null,focusTarget=null,lastFrame=0,lightTimer=0,initialAgentSelectionPending=true;
const mouse=new THREE.Vector2(),raycaster=new THREE.Raycaster(),clock=new THREE.Clock();
const view={
  iso:{pos:new THREE.Vector3(20,34,28),target:new THREE.Vector3(0,0,0)},
  top:{pos:new THREE.Vector3(0.02,35,0.03),target:new THREE.Vector3(0,0,0)},
  front:{pos:new THREE.Vector3(0,11,30),target:new THREE.Vector3(0,0,0)}
};
function overviewPosition(){
 const aspect=(stage?.clientWidth||window.innerWidth||600)/(stage?.clientHeight||600);
 const factor=Math.max(1,Math.min(1.34,.85/Math.max(.52,aspect)));
 return view.iso.pos.clone().multiplyScalar(factor);
}
function activeCam(id){document.querySelectorAll(".scene-camera button").forEach(b=>b.classList.toggle("selected",b.id===id))}
function cameraMove(which){
 follow=false;controls.autoRotate=false;tour=false;$("sceneTour").classList.remove("active");
 const v=view[which];focusPos=(which==="iso"?overviewPosition():v.pos.clone());focusTarget=v.target.clone();
 camera.zoom=which==="iso"?1.30:1;camera.updateProjectionMatrix();activeCam(which==="iso"?"camIso":which==="top"?"camTop":"camFront");
}
function updateCard(){
 if(!selected)return;
 $("sceneAgentIcon").textContent=agentEmoji[selected.key]||"👤";
 $("sceneAgentIcon").classList.toggle("bia-portrait",selected.key==="recepcao");
 $("sceneAgentName").textContent=selected.name;
 const modeLabel=labelState[selected.mode]||"Na estação de trabalho";
 $("sceneAgentStatus").textContent=(["recepcao","estoque","secretaria","analista","coordenador"].includes(selected.key)?modeLabel.replace(/^Sentado\b/,"Sentada"):modeLabel);
}
function pick(p,openChat=true){
 if(!p)return;
 if(selected)selected.selected.visible=false;
 selected=p;p.selected.visible=true;updateCard();focusAgent(p);
 if(openChat){
  const nav=document.querySelector('.agent-link[data-agent="'+p.key+'"]');
  if(nav)nav.click();
 }
}
function focusAgent(p){
 if(!p)return;
 follow=false;tour=false;controls.autoRotate=false;
 camera.zoom=1;camera.updateProjectionMatrix();
 $("sceneTour")?.classList.remove("active");
 $("sceneTour").textContent="▶ Passeio";
 const here=p.root.position;
 const zFront=p.station.z<0?-1:1;
 const target=new THREE.Vector3(here.x,1.48,here.z);
 // Personagens humanos: câmera no nível dos olhos, sem vigas na frente do rosto.
 // Nexo mantém seu enquadramento original, sem alteração.
 const destination=target.clone().add(p.key==="automacao"?new THREE.Vector3(2.55,3.20,zFront*3.15):new THREE.Vector3(2.28,1.42,zFront*2.60));
 focusPos=destination;focusTarget=target;
 // Aproximação instantânea parcial; o restante é interpolado para não parecer um salto.
 camera.position.lerp(destination,.48);
 controls.target.lerp(target,.48);
 controls.update();
 activeCam("camFollow");
 if(stage.classList.contains("menu-open")){stage.classList.remove("menu-open");$("sceneControlsToggle")?.setAttribute("aria-expanded","false")}
 if(window.matchMedia("(max-width:670px)").matches)stage.classList.add("agent-visible");
 p.attentionUntil=elapsed+6;
 if(!p.attentionLight){
  const lamp=new THREE.PointLight("#56f0cd",0,3.8,2);lamp.position.set(0,2.1,.55);p.root.add(lamp);p.attentionLight=lamp;
 }
}
function zoomBy(factor){
 follow=false;focusPos=null;focusTarget=null;
 const diff=camera.position.clone().sub(controls.target);
 const length=THREE.MathUtils.clamp(diff.length()*factor,controls.minDistance,controls.maxDistance);
 camera.position.copy(controls.target).add(diff.normalize().multiplyScalar(length));
 controls.update();
}
function renderTaskCard(info){
 const el=$("sceneTaskCard");if(!el)return;
 if(!info){el.classList.add("hidden");return}
 const title=$("sceneTaskTitle"),status=$("sceneTaskStatus");
 if(title)title.textContent=String(info.query||"").slice(0,80);
 if(status)status.textContent=info.phase==="working"?"● Consultando…":"✓ Resposta disponível no chat";
 const result=$("sceneTaskResult");if(result)result.textContent=info.phase==="done"?String(info.answer||"").slice(0,148):"";
 el.classList.remove("hidden");
 clearTimeout(renderTaskCard.timer);
 if(info.phase==="done")renderTaskCard.timer=setTimeout(()=>el.classList.add("hidden"),7000);
}

function routePoint(x,z,extra={}){return {x,z,...extra}}
function deployRoute(p,points){
 p.path=points;p.index=0;p.wait=0;p.mode="walk";p.savedAngle=p.station.homeAngle;
}
function makeRoute(p,companion=false){
 const h=p.station,l=h.lane;
 const start=[
  routePoint(h.x,h.doorZ),
  routePoint(h.x,l),
  routePoint(h.x,l>0?.58:-.58,{hold:3.0,action:"talk",say:companion?"Tudo bem?":"Bom trabalho!"}),
  routePoint(h.x,l)
 ];
 const back=[routePoint(h.x,h.doorZ),routePoint(h.x,h.z,{finish:true})];
 if(companion)return start.concat(back);
 const water=world.copa;
 return start.concat([
   routePoint(9.6,l),
   routePoint(water.doorX,l),
   routePoint(water.doorX,-.74),
   routePoint(water.doorX,-2.34),
   routePoint(water.doorX,-4.42),
   routePoint(water.waterX,water.waterZ,{hold:3.4,action:"drink",say:"Uma água! 💧"}),
   routePoint(water.doorX,-4.42),
   routePoint(water.doorX,-2.34),
   routePoint(water.doorX,-.74),
   routePoint(water.doorX,l),
   routePoint(h.x,l),
   ...back
 ]);
}
function beginRoutine(p){
 if(!p||p.path||p.mode==="rest"||p.mode==="lying"||p.mode==="gettingup"||people.some(q=>q.path&&q!==p))return false;
 const colleague=people.find(q=>q!==p&&Math.abs(q.station.x-p.station.x)<.1&&!q.path);
 if(colleague&&Math.random()<.75){
   deployRoute(colleague,makeRoute(colleague,true));
   setMessage(colleague,"Olá!",2);
 }
 deployRoute(p,makeRoute(p,false));
 setMessage(p,"Vou à copa",2);
 updateCard();return true;
}
function endRoute(p){
 p.mode="sit";p.path=null;p.index=0;p.wait=0;
 p.root.position.set(p.station.x,0,p.station.z);
 p.root.rotation.set(0,p.station.homeAngle,0);
 p.cup.visible=false;p.nameTag.visible=true;
 if(p===selected){p.selected.visible=true;updateCard();}
 if(p.restAfterRoute){p.restAfterRoute=false;beginBiaRest(p);}
}
function beginBiaRest(p){
 if(!p||p.key!=="recepcao"||!world?.restSofa)return false;
 if(p.mode==="lying"||p.mode==="rest"||p.mode==="gettingup")return true;
 if(p.path){p.restAfterRoute=true;setMessage(p,"Vou descansar após a rotina",3);return true;}
 p.restAfterRoute=false;
 const sofa=world.restSofa,h=p.station,l=h.lane;
 // Saída pela porta, depois corredor: evita atravessar mesas, vidros e paredes.
 deployRoute(p,[
  routePoint(h.x,h.doorZ),
  routePoint(h.x,l),
  routePoint(sofa.approachX,l),
  routePoint(sofa.approachX,sofa.approachZ,{rest:true})
 ]);
 setMessage(p,"Vou descansar",2.8);
 if(p===selected){follow=true;controls.autoRotate=false;tour=false;focusPos=null;focusTarget=null;updateCard();}
 return true;
}
function wakeBia(p){
 if(!p||p.key!=="recepcao"||!world?.restSofa)return false;
 const sofa=world.restSofa,h=p.station,l=h.lane;
 p.restAfterRoute=false;
 // Não recomeça uma animação que já está levando Bia de volta.
 if(p.mode==="gettingup")return true;
 if(p.path&&p.path.some(step=>step.finish&&step.x===h.x&&step.z===h.z))return true;
 // "Saia do repouso" deve funcionar ANTES de Bia alcançar o sofá.
 if(p.path){
   const last=p.index||0,returnPath=p.path.slice(0,last).reverse().map(step=>routePoint(step.x,step.z));
   // Se estava em rota de outro setor, a inversão da rota respeita as portas.
   returnPath.push(routePoint(h.x,h.z,{finish:true}));
   deployRoute(p,returnPath);
   setMessage(p,"Já estou voltando à recepção",3.5);
   if(p===selected){follow=true;updateCard();}
   return true;
 }
 if(p.mode!=="rest"&&p.mode!=="lying")return false;
 // Pode interromper inclusive a transição DEITANDO, sem salto de posição.
 const from=p.root.position.clone(),fromAngle=p.root.rotation.x||0;
 p.restProgress=0;
 p.getUpFrom=from;
 p.getUpRotationX=fromAngle;
 p.riseTarget=new THREE.Vector3(sofa.approachX,0,sofa.approachZ);
 p.mode="gettingup";p.restAfterRoute=false;
 p.afterStanding=()=>{
   deployRoute(p,[
     routePoint(sofa.approachX,l),
     routePoint(h.x,l),
     routePoint(h.x,h.doorZ),
     routePoint(h.x,h.z,{finish:true})
   ]);
   p.root.rotation.y=Math.PI;
   if(p===selected){p.selected.visible=true;updateCard();}
 };
 setMessage(p,"Claro! Já estou levantando",3.5);
 if(p===selected){follow=true;updateCard();}
 return true;
}
function handleRestCommand(question,agent="recepcao"){
 const q=String(question||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
 const namedBia=/\bbia\b/.test(q);
 if(agent!=="recepcao"&&!namedBia)return null;
 const wantsReturn=/(?:sai(?:r|a|u)?|saia|volta(?:r|e)?|retorn(?:ar|e|a)|levant(?:ar|e|a)|acord(?:ar|e)|regress(?:ar|e|a)|venha|vem|reassum(?:ir|a)|deixe|deixar|interromp(?:a|er))/.test(q);
 const targetReturn=/(?:repous|sofa|descans|deitad|trabalh|recepc|mesa|setor|sala|posto|atividade|descanso)/.test(q);
 const shortReturn=/^(?:(?:bia|por favor)[\s,]*)?(?:volta|volte|retorne|venha|levante|acorde|saia|vem)(?:\s+(?:agora|por favor))?[!?.]*$/.test(q);
 const wantsRest=/(?:va|vai|ir|deite|deitar|descans|repousar|tire uma soneca|faca uma pausa)/.test(q)&&/(?:repous|sofa|descans|deit|soneca)/.test(q);
 const bia=people?.find(p=>p.key==="recepcao");
 if(!((wantsReturn&&targetReturn)||shortReturn||wantsRest))return null;
 const command=q.replace(/^(?:(?:bia|por favor|agora|voce pode|pode|quero que voce|peco que voce)[,\s]+)+/,"");
 if(!/^(?:va|vai|vamos|ir|descans\w*|repous\w*|deit\w*|tire|faca|sai\w*|volt\w*|retorn\w*|levant\w*|acord\w*|regress\w*|venha|vem|reassum\w*|deix\w*|interromp\w*)\b/.test(command))return null;
 if(bia){
   if(selected!==bia)pick(bia,false);
   follow=true;tour=false;controls.autoRotate=false;focusPos=null;focusTarget=null;activeCam("camFollow");
   if(paused)$("scenePause")?.click();
 }
 if((wantsReturn&&targetReturn)||shortReturn){
  if(!bia)return "Aislan, estou inicializando o escritório. Assim que abrir, consigo voltar.";
  if(bia.mode==="gettingup"||bia.path?.some(step=>step.finish&&step.x===bia.station.x&&step.z===bia.station.z)){
   return "Aislan, já estou voltando para minha mesa. Estou a caminho!";
  }
  if(!wakeBia(bia))return "Aislan, já estou na recepção, à disposição! O que você precisa?";
  return "Claro, Aislan! Já estou saindo do repouso e voltando para minha mesa.";
 }
 if(!wantsRest)return null;
 if(!bia)return "Aislan, ainda estou iniciando o escritório 3D.";
 if(bia.mode==="rest")return "Aislan, estou descansando no sofá. É só me chamar quando precisar!";
 if(bia.mode==="lying")return "Aislan, estou me deitando. Posso voltar se precisar de mim.";
 if(bia.mode==="gettingup")return "Aislan, já estou me levantando para voltar ao trabalho.";
 if(!beginBiaRest(bia))return "Aislan, não consegui iniciar a caminhada até o repouso.";
 return "Claro, Aislan! Vou caminhar pelo corredor e descansar no sofá. Quando me chamar, volto para a recepção.";
}
function updateMovement(p,dt){
 if(!p.path)return;
 if(p.wait>0){
   p.wait-=dt;
   if(p.wait<=0){
     p.index++;p.mode="walk";if(p===selected)updateCard();
   }
   return;
 }
 const step=p.path[p.index];
 if(!step){endRoute(p);return;}
 const current=p.root.position;
 const dx=step.x-current.x,dz=step.z-current.z;
 const dist=Math.hypot(dx,dz);
 if(dist<.08){
   current.set(step.x,current.y,step.z);
   if(step.rest){
     // Chegou ao sofá pelo corredor: iniciar movimento gradual de deitar.
     const sofa=world.restSofa;
     p.path=null;p.index=0;p.wait=0;p.mode="lying";p.restProgress=0;
     p.restFrom=p.root.position.clone();
     p.restYaw=p.root.rotation.y;
     p.restTarget=new THREE.Vector3(sofa.footX,sofa.seatY,sofa.footZ);
     setMessage(p,"Hora de descansar",2.4);
     if(p===selected)updateCard();
     return;
   }
   if(step.finish){endRoute(p);return;}
   if(step.hold){
     p.wait=step.hold;
     p.mode=step.action||"work";
     if(step.action==="talk"){p.root.rotation.y=p.station.lane>0?Math.PI:0;}
     else if(step.action==="drink"){p.root.rotation.y=Math.PI/2;}
     if(step.say)setMessage(p,step.say,step.hold);
     if(p===selected)updateCard();
   }else{p.index++;}
   return;
 }
 const speed=step.action==="drink"?1.5:1.85;
 const travel=Math.min(dist,speed*dt);
 current.x+=(dx/dist)*travel;current.z+=(dz/dist)*travel;
 const targetAngle=Math.atan2(dx,dz);
 let diff=((targetAngle-p.root.rotation.y+Math.PI*3)%(Math.PI*2))-Math.PI;
 p.root.rotation.y+=diff*Math.min(1,dt*7);
 p.mode="walk";
}
function clickAgent(evt){
 const rect=canvas.getBoundingClientRect();mouse.x=(evt.clientX-rect.left)/rect.width*2-1;mouse.y=-((evt.clientY-rect.top)/rect.height*2-1);
 raycaster.setFromCamera(mouse,camera);
 const roots=people.map(p=>p.root);
 const hits=raycaster.intersectObjects(roots,true);
 for(const hit of hits){
  let obj=hit.object;
  while(obj&&!obj.userData.agent)obj=obj.parent;
  const key=obj?.userData?.agent;
  const person=people.find(p=>p.key===key);
  if(person){pick(person,true);return;}
 }
}
let downX=0,downY=0;
function bind(){
 window.addEventListener("bia:microphone",event=>{
  const p=people.find(person=>person.key==="recepcao");if(!p)return;
  p.attentive=!!event.detail?.active;
  if(p.attentive){setMessage(p,"Estou ouvindo",2.2);p.attentionUntil=elapsed+3;}
  else if(event.detail?.phase==="processing"){setMessage(p,"Vou preparar",2);}
 });
 window.addEventListener("office:activity-closed",()=>{
  renderTaskCard(null);cameraMove("iso");
  stage.classList.remove("menu-open");
  $("sceneControlsToggle")?.setAttribute("aria-expanded","false");
 });
 window.addEventListener("office:agent-selected",ev=>{
  const p=people.find(q=>q.key===ev.detail?.agent);if(!p)return;
  if(initialAgentSelectionPending){
    // Na abertura, mostra o escritório todo; só aproxima depois de um clique real.
    initialAgentSelectionPending=false;
    if(selected)selected.selected.visible=false;
    selected=p;selected.selected.visible=true;updateCard();
  }else pick(p,false);
 });
 window.addEventListener("office:task",ev=>{
  const task=ev.detail||{};
  if(task.phase==="working"){
    const speaker=people.find(p=>p.key===(task.agent||"recepcao"));
    if(speaker)pick(speaker,false);
    if(speaker)setMessage(speaker,"Consultando...",1.6);
  }
  world.updateMonitor("recepcao",task);
  if(task.agent&&task.agent!=="recepcao")world.updateMonitor(task.agent,task);
  if(task.phase==="done"){
    const speaker=people.find(p=>p.key===(task.agent||"recepcao"));
    if(speaker)setMessage(speaker,speaker.key==="automacao"?"Pronto!":"Pronta!",2.5);
  }
  renderTaskCard(task);
 });
 $("sceneControlsToggle")?.addEventListener("click",()=>{
  const visible=stage.classList.toggle("menu-open");
  $("sceneControlsToggle").setAttribute("aria-expanded",String(visible));
 });
 $("sceneFocus")?.addEventListener("click",()=>{
  const on=stage.classList.toggle("focus-mode");
  $("sceneFocus").setAttribute("aria-pressed",String(on));
  $("sceneFocus").textContent=on?"◉ Mostrar interface":"◎ Modo foco";
  if(on)stage.classList.remove("menu-open");
 });
 $("sceneZoomIn")?.addEventListener("click",()=>zoomBy(.78));
 $("sceneZoomOut")?.addEventListener("click",()=>zoomBy(1.25));
 $("sceneTourMobile")?.addEventListener("click",()=>{
  $("sceneTour").click();
  $("sceneTourMobile").querySelector("span").textContent=tour?"Parar passeio":"Passeio";
 });
 $("scenePauseMobile")?.addEventListener("click",()=>{
  $("scenePause").click();
  $("scenePauseMobile").querySelector("span").textContent=paused?"Retomar":"Pausar";
 });
 $("sceneFullscreen")?.addEventListener("click",async()=>{
  try{
   if(document.fullscreenElement)await document.exitFullscreen();
   else if(stage.requestFullscreen)await stage.requestFullscreen();
  }catch(e){console.warn("Tela cheia indisponível",e)}
  stage.classList.remove("menu-open");
 });

 $("sceneAgentClose")?.addEventListener("click",()=>stage.classList.remove("agent-visible"));
 $("sceneFree")?.addEventListener("click",()=>{follow=false;controls.autoRotate=false;focusPos=null;focusTarget=null;stage.classList.remove("menu-open");activeCam("camIso")});
 controls.addEventListener("start",()=>{focusPos=null;focusTarget=null;if(follow){follow=false;activeCam("camIso")}});

 canvas.addEventListener("pointerdown",e=>{downX=e.clientX;downY=e.clientY});
 canvas.addEventListener("pointerup",e=>{if(Math.hypot(e.clientX-downX,e.clientY-downY)<7)clickAgent(e)});
 $("camIso").onclick=()=>cameraMove("iso");
 $("camTop").onclick=()=>cameraMove("top");
 $("camFront").onclick=()=>cameraMove("front");
 $("camFollow").onclick=()=>{
  if(!selected)return;
  follow=!follow;controls.autoRotate=false;tour=false;
  focusPos=null;focusTarget=null;activeCam(follow?"camFollow":"camIso");
  if(!follow)cameraMove("iso");
 };
 $("sceneChat").onclick=()=>{if(!selected)return;const nav=document.querySelector('.agent-link[data-agent="'+selected.key+'"]');if(nav)nav.click();document.getElementById("chatInput")?.focus()};
 $("sceneRoutine").onclick=()=>{
   if(!selected)return;
   if(beginRoutine(selected)){
      $("sceneRoutine").textContent="☕ Em andamento";
      window.setTimeout(()=>{$("sceneRoutine").textContent="☕ Ver rotina"},2300);
   }else{
      $("sceneRoutine").textContent="↻ Já está passeando";
      window.setTimeout(()=>{$("sceneRoutine").textContent="☕ Ver rotina"},1700);
   }
 };
 $("scenePause").onclick=()=>{
   paused=!paused;const el=$("scenePause");el.textContent=paused?"▶ Retomar":"Ⅱ Pausar";el.classList.toggle("active",paused);
 };
 $("sceneTour").onclick=()=>{
  tour=!tour;
  $("sceneTour").classList.toggle("active",tour);$("sceneTour").textContent=tour?"■ Parar passeio":"▶ Passeio";
  if(tour){follow=false;focusPos=overviewPosition();focusTarget=view.iso.target.clone();camera.zoom=1.30;camera.updateProjectionMatrix();controls.autoRotate=true;controls.autoRotateSpeed=.40;activeCam("camIso")}
  else controls.autoRotate=false;
 };
 window.addEventListener("keydown",e=>{
   if(e.target instanceof HTMLElement&&/INPUT|TEXTAREA/.test(e.target.tagName))return;
   if(e.key==="Escape"&&follow){cameraMove("iso");}
 });
}
function resize(){
 if(!renderer||!camera)return;
 const width=Math.max(1,stage.clientWidth),height=Math.max(1,stage.clientHeight);
 renderer.setSize(width,height,false);
 camera.aspect=width/height;camera.updateProjectionMatrix();
}
function animate(){
 animationFrame=requestAnimationFrame(animate);
 const now=performance.now();
 const elapsedMs=now-lastFrame;
 if(elapsedMs<33)return;
 lastFrame=now;
 const realDelta=Math.min(.25,elapsedMs/1000);
 const delta=Math.min(.055,clock.getDelta());
 if(!paused){
  elapsed+=delta;
  for(const p of people){
   updateMovement(p,delta);updatePose(p,elapsed,delta);
   if(p.attentive&&p.mode!=="walk"){
    // Cabeça acompanha a câmera durante a escuta e volta naturalmente a digitar depois.
    const heading=Math.atan2(camera.position.x-p.root.position.x,camera.position.z-p.root.position.z);
    const relative=((heading-p.root.rotation.y+Math.PI*3)%(Math.PI*2))-Math.PI;
    p.face.rotation.y=THREE.MathUtils.lerp(p.face.rotation.y,THREE.MathUtils.clamp(relative,-.65,.65),.10);
    p.face.rotation.x=THREE.MathUtils.lerp(p.face.rotation.x,-.08,.10);
    p.leftArm.pivot.rotation.x=THREE.MathUtils.lerp(p.leftArm.pivot.rotation.x,-.46,.08);
    p.rightArm.pivot.rotation.x=THREE.MathUtils.lerp(p.rightArm.pivot.rotation.x,-.46,.08);
   }
  }
  autoTimer-=delta;
  if(autoTimer<=0){
   const free=people.filter(p=>!p.path&&p.mode!=="rest"&&p.mode!=="lying"&&p.mode!=="gettingup");
   if(free.length>=5){
     const p=people[autoIndex%people.length];autoIndex++;
     if(p&&!p.path)beginRoutine(p);
   }
   autoTimer=100+Math.random()*80;
  }
 }
 lightTimer+=delta;
  if(lightTimer>60){
    lightTimer=0;
    world.lighting=world.updateLighting(new Date());
    const badge=document.getElementById("sceneLightingStatus");
    if(badge)badge.textContent=(world.lighting.night?"🌙 ":"☀️ ")+world.lighting.mode;
  }
  if(focusPos){
   const ease=1-Math.exp(-4.5*Math.max(delta,realDelta));
   camera.position.lerp(focusPos,ease);controls.target.lerp(focusTarget,ease);
   if(camera.position.distanceTo(focusPos)<.08){focusPos=null;focusTarget=null}
  }
 if(follow&&selected){
   const target=new THREE.Vector3(selected.root.position.x,1.0,selected.root.position.z);
   const pos=target.clone().add(new THREE.Vector3(6.6,7.5,8.4));
   controls.target.lerp(target,.04);camera.position.lerp(pos,.036);
 }
 for(const person of people){
  if(person.attentionLight){
    const remaining=(person.attentionUntil||0)-elapsed;
    person.attentionLight.intensity=remaining>0?(person.key==="automacao"?3.5:.68)*(.65+.35*Math.sin(elapsed*5)**2):0;
  }
 }
 controls.target.x=THREE.MathUtils.clamp(controls.target.x,-15.5,15.5);
 controls.target.z=THREE.MathUtils.clamp(controls.target.z,-12.5,12.5);
 controls.target.y=THREE.MathUtils.clamp(controls.target.y,.30,5.5);
 // Pan e órbita nunca podem colocar a câmera abaixo do piso.
 camera.position.y=Math.max(1.30,camera.position.y);
 controls.update();
 world.tickMonitors?.();
 renderer.render(scene,camera);
}
try{
  if(!stage||!canvas)throw Error("Área 3D não encontrada.");
  renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:"high-performance",alpha:false,stencil:false});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,window.innerWidth<850?1:1.3));
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.38;
  scene=new THREE.Scene();
  scene.background=new THREE.Color("#bfd4dc");scene.fog=new THREE.Fog("#bfd4dc",120,250);
  camera=new THREE.PerspectiveCamera(43,1,.10,200);camera.position.copy(overviewPosition());camera.zoom=1.30;camera.updateProjectionMatrix();
  controls=new OrbitControls(camera,canvas);
  controls.target.set(0,0,0);controls.enableDamping=true;controls.dampingFactor=.067;
  controls.maxPolarAngle=Math.PI*.46;controls.minPolarAngle=.06;
  controls.minDistance=2.6;controls.maxDistance=110;controls.enablePan=true;controls.panSpeed=1.0;controls.zoomSpeed=1.05;controls.screenSpacePanning=true;
  controls.update();
  world=buildWorld(scene);
  const lightTag=document.getElementById("sceneLightingStatus");
  if(lightTag)lightTag.textContent=(world.lighting.night?"🌙 ":"☀️ ")+world.lighting.mode;
  people=createPeople(scene,world.stations);
  selected=people.find(p=>p.key==="recepcao");selected.selected.visible=true;
  updateCard();
  // Cartão da Bia visível ao entrar, com opção de fechar para deixar o 3D livre.
  stage.classList.add("agent-visible");
  bind();resize();
  if(window.ResizeObserver){const observer=new ResizeObserver(resize);observer.observe(stage)}
  window.addEventListener("resize",resize);
  document.addEventListener("fullscreenchange",()=>{resize();$("sceneControlsToggle")?.setAttribute("aria-expanded","false")});
  document.addEventListener("webkitfullscreenchange",resize);
  clock.start();animate();
  loading.remove();
  stage.dataset.ready="true";
  window.__OFFICE_3D__={ready:true,people,world,handleRestCommand,restBia:()=>beginBiaRest(people.find(p=>p.key==="recepcao")),wakeBia:()=>wakeBia(people.find(p=>p.key==="recepcao")),focus:key=>{const p=people.find(q=>q.key===key);if(p)pick(p,false)},zoom:zoomBy,select:key=>{const p=people.find(q=>q.key===key);if(p)pick(p,true)},routine:key=>{const p=people.find(q=>q.key===key);return p&&beginRoutine(p)},camera:cameraMove,monitorStatus:key=>world.getMonitorStatus(key),lightingState:()=>world.lighting,stats:()=>people.map(p=>({agent:p.name,status:p.mode,seated:p.mode==="sit",x:+p.root.position.x.toFixed(2),z:+p.root.position.z.toFixed(2)}))};
  document.getElementById("agentLinks")?.addEventListener("click",e=>{const btn=e.target.closest(".agent-link");if(!btn)return;const p=people.find(q=>q.key===btn.dataset.agent);if(p)pick(p,false)});
}catch(error){
 console.error("Falha no escritório 3D",error);
 if(loading){
  loading.classList.add("scene-compatibility");
  const fallback=[
   ["recepcao","RECEPÇÃO","Bia","👩🏻‍💼"],["analista","ANÁLISE ACE","Clara","👩🏻‍💻"],["estoque","ESTOQUE","Nina","👩🏾‍🔧"],
   ["secretaria","SECRETARIA","Lia","👩🏽‍💼"],["automacao","AUTOMAÇÃO","Nexo","🤖"],["coordenador","COORDENAÇÃO","Helena","👩🏽‍💼"]
  ];
  loading.innerHTML='<div class="compat-header"><strong>ESCRITÓRIO GEPE</strong><span>Visualização alternativa · ambiente 3D indisponível neste navegador</span></div>'+
   '<div class="compat-layout">'+fallback.map((r,i)=>'<button class="compat-room" data-agent="'+r[0]+'"><small>'+r[1]+'</small><span>'+r[3]+'</span><b>'+r[2]+'</b><i class="compat-desk"></i></button>').slice(0,3).join('')+
   '<div class="compat-hall">✦ CORREDOR CENTRAL <span>☕ COPA / ÁGUA</span></div>'+
   fallback.map((r,i)=>'<button class="compat-room" data-agent="'+r[0]+'"><small>'+r[1]+'</small><span>'+r[3]+'</span><b>'+r[2]+'</b><i class="compat-desk"></i></button>').slice(3).join('')+'</div>'+
   '<div class="compat-footer"><span>Os agentes e o ACE continuam acessíveis. Use Chrome, Edge ou Opera com WebGL para ver o 3D.</span><button id="sceneRetry" type="button">↻ Tentar 3D novamente</button></div>';
  loading.querySelectorAll(".compat-room").forEach(b=>b.addEventListener("click",()=>document.querySelector('.agent-link[data-agent="'+b.dataset.agent+'"]')?.click()));
  loading.querySelector("#sceneRetry").onclick=()=>location.reload();
 }
 stage.dataset.error=String(error.message||"Falha 3D").slice(0,180);
}