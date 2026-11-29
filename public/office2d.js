/* Escritório ilustrado 2D — interface interativa sobre as funções originais do ACE e dos agentes. */
(function(){
"use strict";
const $=id=>document.getElementById(id);
const stage=$("office3d");
if(!stage)return;
const staff=[
 {key:"recepcao",name:"Bia",role:"Recepção e correspondência",desc:"Consultas do ACE, e-mails e atendimento por voz",icon:"✉",accent:"#27cfa5"},
 {key:"analista",name:"Clara",role:"Indicadores ACE",desc:"Entradas, saídas, perdas e indicadores",icon:"▥",accent:"#849ce7",skin:"#d8a78d",hair:"#2c2029",shirt:"#405885",style:"bob",bg:"#d7e5ee"},
 {key:"estoque",name:"Nina",role:"Estoque e alimentos",desc:"Alimentos, cestas, inventário e destinos",icon:"▣",accent:"#80d5ab",skin:"#94614c",hair:"#251f26",shirt:"#387b6d",style:"curly",bg:"#d5e7dc"},
 {key:"secretaria",name:"Lia",role:"Secretaria",desc:"Registros, presença e documentação",icon:"▤",accent:"#e8a4ba",skin:"#c68d71",hair:"#392524",shirt:"#c37388",style:"pony",bg:"#eedde6"},
 {key:"automacao",name:"Nexo",role:"Automação",desc:"Rotinas, integrações e fluxos",icon:"⚙",accent:"#46dbcf",robot:true,bg:"#e3ebf3"},
 {key:"coordenador",name:"Helena",role:"Coordenação",desc:"Supervisão da equipe e planejamento",icon:"◈",accent:"#dcb88c",skin:"#b98167",hair:"#47322e",shirt:"#31576d",style:"updo",bg:"#e2e5e5"}
];
const escapeHtml=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function portrait(person){
 if(person.robot)return '<svg viewBox="0 0 230 250" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><linearGradient id="r" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#e6fbfc"/><stop offset="1" stop-color="#b8d8e5"/></linearGradient></defs><rect width="230" height="250" fill="url(#r)"/><ellipse cx="115" cy="247" rx="87" ry="76" fill="#385a72"/><rect x="63" y="47" width="103" height="119" rx="25" fill="#819eaa" stroke="#f9ffff" stroke-width="5"/><rect x="76" y="63" width="77" height="69" rx="17" fill="#19374c"/><path d="M86 93h18M126 93h18" stroke="#5bf3d3" stroke-width="10" stroke-linecap="round"/><path d="M102 116q14 10 28 0" stroke="#c4fff0" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M115 45V25" stroke="#526e7b" stroke-width="7"/><circle cx="115" cy="20" r="9" fill="#59ecca"/><rect x="99" y="159" width="32" height="20" rx="8" fill="#536e7d"/><rect x="70" y="199" width="91" height="40" rx="15" fill="#244457"/><rect x="87" y="209" width="55" height="13" rx="6" fill="#63ddce"/></svg>';
 const skin=person.skin,hair=person.hair,shirt=person.shirt,bg=person.bg;
 const back=person.style==="bob"?'<path d="M60 117Q56 38 119 32q73 3 67 93v72q-35 12-61-10l-51 6q-29-31-14-76Z" fill="'+hair+'"/>':
 person.style==="curly"?'<path d="M52 106q-21-30 9-49-3-29 27-36 23-23 50-4 28-9 41 15 39 6 30 39 16 25-9 43 10 42-22 70H61q-24-40-9-78Z" fill="'+hair+'"/>':
 person.style==="pony"?'<path d="M60 114Q52 34 122 30q60 3 61 82v58q18 19 11 52-15 18-29 9-18-27-9-55-31 28-75 7-32-30-21-69Z" fill="'+hair+'"/>':
 '<path d="M57 105q-12-72 64-75 69 0 62 78l-2 83q-56 23-103-5-18-31-21-81Z" fill="'+hair+'"/>';
 const front=person.style==="curly"?
 '<g fill="'+hair+'"><circle cx="66" cy="76" r="22"/><circle cx="92" cy="56" r="21"/><circle cx="119" cy="48" r="22"/><circle cx="150" cy="56" r="25"/><circle cx="175" cy="80" r="21"/><circle cx="65" cy="110" r="14"/><circle cx="181" cy="116" r="14"/></g>':
 person.style==="bob"?
 '<path d="M63 110q-18-67 23-80 65-30 100 31-10 13-30 13-28-27-54-10-12 20-39 46Z" fill="'+hair+'"/>':
 person.style==="pony"?
 '<path d="M66 109Q49 46 103 32q62-13 76 41-28-8-52-26-15 36-61 62Z" fill="'+hair+'"/><path d="M179 107Q194 142 178 192" stroke="'+hair+'" stroke-width="17" fill="none" stroke-linecap="round"/>':
 '<path d="M67 119Q50 55 104 30q70-17 81 56-22-2-37-20-27 32-81 53Z" fill="'+hair+'"/>';
 const glasses=person.style==="bob"?'<g fill="none" stroke="#76584e" stroke-width="3"><rect x="82" y="119" width="33" height="28" rx="11"/><rect x="130" y="119" width="33" height="28" rx="11"/><path d="M116 127q7-5 14 0"/></g>':"";
 return '<svg viewBox="0 0 230 250" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><linearGradient id="bg" x1="0" x2="1" y1="0" y2="1"><stop stop-color="'+bg+'"/><stop offset="1" stop-color="#f9f5ef"/></linearGradient><linearGradient id="top" x1="0" y1="0" x2="1" y2="1"><stop stop-color="'+shirt+'"/><stop offset="1" stop-color="#1f3047"/></linearGradient></defs><rect width="230" height="250" fill="url(#bg)"/><ellipse cx="117" cy="264" rx="102" ry="76" fill="url(#top)"/><path d="M99 164h40l8 42-29 26-29-26z" fill="'+skin+'"/>'+back+
 '<path d="M78 91q7-34 44-37 40-2 51 37v52q-4 40-45 57-16 3-30-7-27-19-28-55z" fill="'+skin+'"/>'+
 '<ellipse cx="78" cy="139" rx="7" ry="11" fill="'+skin+'"/><ellipse cx="172" cy="137" rx="7" ry="11" fill="'+skin+'"/>'+
 '<path d="M91 117q15-8 27-1M134 115q14-8 25 0" fill="none" stroke="'+hair+'" stroke-width="4" stroke-linecap="round"/>'+
 '<ellipse cx="105" cy="134" rx="11" ry="9" fill="#fffdfb"/><ellipse cx="145" cy="134" rx="11" ry="9" fill="#fffdfb"/>'+
 '<circle cx="107" cy="134" r="5" fill="#5a3e37"/><circle cx="146" cy="134" r="5" fill="#5a3e37"/>'+
 '<circle cx="105" cy="132" r="2" fill="#fff"/><circle cx="144" cy="132" r="2" fill="#fff"/>'+
 '<path d="M126 140q-5 15 1 17" stroke="#9a5f4f" stroke-width="2.5" fill="none" stroke-linecap="round"/>'+
 '<path d="M105 170q18 16 36-1" fill="none" stroke="#955046" stroke-width="3" stroke-linecap="round"/>'+
 '<path d="M92 165q5 7 11 5M146 167q4-1 7-5" stroke="#bb7c6e" stroke-width="2" fill="none"/>'+
 front+glasses+'<path d="M104 204l12 22 13-22" fill="none" stroke="#eaf0ed" stroke-width="6" stroke-linecap="round"/><path d="M87 232q33-20 67-1" stroke="#ffffff" stroke-opacity=".37" stroke-width="2" fill="none"/></svg>';
}
function actorGraphic(person){
 if(person.key==="recepcao")return '<img class="o2-feature-photo" src="/bia-premium.png?v=31" alt="Bia ilustrada trabalhando no computador no escritório GEPE" loading="eager">';
 return '<div class="o2-portrait" aria-hidden="true">'+portrait(person)+'</div>';
}
const html='<div class="o2-headline"><div><span class="o2-bullet"></span><strong>ESCRITÓRIO ILUSTRADO</strong><small>Toque em um setor para interagir</small></div><button id="o2View3d" class="o2-outline" type="button" title="Voltar ao ambiente 3D">◈ Ver 3D</button></div>'+
 '<div class="o2-scroll" id="o2Scroll"><button type="button" class="o2-feature o2-room o2-selected" data-key="recepcao" aria-label="Selecionar Bia, recepção">'+
 actorGraphic(staff[0])+
 '<span class="o2-feature-shade"></span><span class="o2-sector-label">✦ GEPE · ACE</span><span class="o2-feature-badge">● ONLINE</span>'+
 '<span class="o2-feature-text"><strong>Bia</strong><small>Recepção · atendimento e e-mails</small><span>Toque para conversar</span></span><span class="o2-work-wave" aria-hidden="true"><i></i><i></i><i></i><i></i></span>'+
 '</button><div class="o2-grid">'+staff.slice(1).map(p=>'<button class="o2-room o2-staff" type="button" data-key="'+p.key+'" style="--staff-accent:'+p.accent+'" aria-label="Selecionar '+p.name+', '+p.role+'">'+
 actorGraphic(p)+'<span class="o2-id"><b>'+p.icon+' '+p.name+'</b><small>'+p.role+'</small></span><span class="o2-work-dot"></span></button>').join("")+'</div></div>'+
 '<div class="o2-bottom"><div class="o2-current"><span id="o2Avatar" class="o2-avatar">✦</span><div><small>AGENTE SELECIONADA</small><strong id="o2CurrentName">Bia</strong><span id="o2CurrentStatus">Sentada · trabalhando</span></div></div><div class="o2-buttons"><button type="button" id="o2Chat" class="o2-primary">◉ Conversar</button><button type="button" id="o2Routine">◷ Rotina</button></div></div>';
const root=document.createElement("div");root.id="office2d";root.className="office2d";root.setAttribute("aria-label","Escritório 2D ilustrado e interativo do GEPE");root.innerHTML=html;
stage.insertBefore(root,stage.firstChild);
const modeBtn=document.createElement("button");modeBtn.type="button";modeBtn.id="officeModeSwitch";modeBtn.textContent="◈ 3D";modeBtn.setAttribute("aria-label","Alternar entre escritório ilustrado 2D e escritório 3D");
(stage.querySelector(".scene-mobile-tools")||stage.querySelector(".scene-top")).appendChild(modeBtn);
let mode="2d",active="recepcao",listening=false,tourTimer=null,sequence=0;
const find=k=>staff.find(p=>p.key===k)||staff[0];
const room=k=>root.querySelector('.o2-room[data-key="'+k+'"]');
function setCurrent(k,detail){
 const p=find(k);active=p.key;
 root.querySelectorAll(".o2-room").forEach(el=>{const on=el.dataset.key===k;el.classList.toggle("o2-selected",on);el.setAttribute("aria-pressed",String(on))});
 $("o2CurrentName").textContent=p.name;
 $("o2CurrentStatus").textContent=detail||"Trabalhando no setor";
 const av=$("o2Avatar");
 av.innerHTML=k==="recepcao"?'<img src="/bia-premium.png?v=31" alt="">':portrait(p);
 root.style.setProperty("--o2-accent",p.accent);
}
function select(k,openChat){
 const p=find(k);
 setCurrent(p.key);
 window.OfficeACE?.selectAgent?.(p.key);
 if(mode==="3d")window.__OFFICE_3D__?.focus?.(p.key);
 if(openChat)document.getElementById("chatInput")?.focus({preventScroll:true});
}
function switchMode(next){
 mode=next==="3d"?"3d":"2d";
 stage.classList.toggle("office2d-active",mode==="2d");
 root.setAttribute("aria-hidden",String(mode!=="2d"));
 modeBtn.textContent=mode==="2d"?"◈ 3D":"▧ 2D";
 modeBtn.title=mode==="2d"?"Ver o escritório 3D original":"Voltar ao escritório ilustrado 2D";
 const sceneTitle=stage.querySelector(".scene-title strong");if(sceneTitle)sceneTitle.textContent=mode==="2d"?"ILUSTRADO":"ESCRITÓRIO 3D";
 const subtitle=$("pageTitle");if(subtitle&&subtitle.textContent.includes("3D"))subtitle.textContent="Sua equipe está trabalhando no escritório ilustrado interativo.";
 if(mode==="3d")window.__OFFICE_3D__?.focus?.(active);
 if(mode==="2d")stopTour();
 try{localStorage.setItem("gepe-office-visual","2d")}catch{}
}
function stopTour(){if(tourTimer){clearInterval(tourTimer);tourTimer=null;root.classList.remove("o2-tour")}}
function routine(){
 const p=find(active);
 const started=window.__OFFICE_3D__?.routine?.(active);
 const card=room(active);
 card?.classList.add("o2-busy");
 $("o2CurrentStatus").textContent=started===false?"Rotina indisponível no momento":"Executando a rotina do setor";
 setTimeout(()=>card?.classList.remove("o2-busy"),4200);
}
root.addEventListener("click",e=>{
 const b=e.target.closest("[data-key]");
 if(b){select(b.dataset.key,false);return;}
 if(e.target.closest("#o2View3d"))switchMode("3d");
});
modeBtn.addEventListener("click",()=>switchMode(mode==="2d"?"3d":"2d"));
$("o2Chat").addEventListener("click",()=>{
 select(active,false);
 const input=$("chatInput");
 if(input){input.focus({preventScroll:false});if(window.innerWidth<=670)input.scrollIntoView({behavior:"smooth",block:"center"})}
});
$("o2Routine").addEventListener("click",routine);
window.addEventListener("office:agent-selected",e=>{const k=e.detail?.agent;if(k&&staff.some(x=>x.key===k))setCurrent(k)});
window.addEventListener("office:voice-status",e=>{
 const d=e.detail||{};listening=d.mode==="listening";
 root.classList.toggle("o2-listening",listening);
 const biaImage=root.querySelector(".o2-feature-photo");
 if(biaImage)biaImage.src=listening?"/bia-listening-v32.png?v=32":"/bia-premium.png?v=31";
 if(listening&&active==="recepcao")$("o2CurrentStatus").textContent="Ouvindo você";
 else if(active==="recepcao")$("o2CurrentStatus").textContent=d.mode==="working"?"Registrando sua solicitação":"Trabalhando no computador";
});
window.addEventListener("office:task",e=>{
 const d=e.detail||{},p=find(d.agent||"recepcao"),card=room(p.key);
 if(!card)return;
 card.classList.toggle("o2-busy",["working","processing","started"].includes(d.phase));
 if(d.phase==="done"||d.phase==="error")card.classList.remove("o2-busy");
 if(active===p.key){
  $("o2CurrentStatus").textContent=d.phase==="done"?"Atividade concluída":d.phase==="error"?"Não foi possível concluir":d.phase==="working"?"Atendendo sua solicitação":"Trabalhando no setor";
 }
});
window.addEventListener("office:response",e=>{
 const d=e.detail||{},p=find(d.agent||"recepcao"),card=room(p.key);
 card?.classList.remove("o2-busy");
 if(active===p.key)$("o2CurrentStatus").textContent="Resposta pronta · disponível no chat";
});
function start(){
 switchMode("2d");
 setCurrent(window.OfficeACE?.currentAgent?.()||"recepcao");
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start,{once:true});else start();
window.Office2D={switchMode,select,selected:()=>active,mode:()=>mode,ready:true};
})();