/* Bia Experience v30 — interface em trabalho com estados reais, não simulação de dados. */
(function(){
"use strict";
const $=id=>document.getElementById(id),hide=(id,v)=>$(id)?.classList.toggle("hidden",!!v);
const set=(id,text)=>{if($(id))$(id).textContent=text==null?"":String(text)};
const br=d=>d&&/^20\d{2}-\d{2}-\d{2}$/.test(d)?d.slice(8,10)+"/"+d.slice(5,7)+"/"+d.slice(0,4):"—";
let mode="idle",report={from:"",to:""};
const stepName={mail:["Destinatário","Assunto","Conteúdo"],report:["Data inicial","Data final","Preparando"]};
function setProgress(percent){
  const value=Math.max(0,Math.min(100,Math.round(percent||0)));
  if($("biaMonitorProgress"))$("biaMonitorProgress").value=value;
  const bar=$("biaVisualProgressBar"),track=document.querySelector("#biaVisualProgress .bia-visual-progress-track");
  if(bar)bar.style.width=value+"%";if(track)track.setAttribute("aria-valuenow",String(value));
  set("biaProgressPercent",value+"%");
  const icon=document.querySelector(".bia-progress-icon");if(icon)icon.textContent=mode==="report"?"▤":"✉";
 }
function conversation(query,surface){
 const subject=surface||(/gmail|e-?mail|correspondência/i.test(query)?"Gmail":(/\bace\b|estoque|cestas?|perdas?|entradas?|saídas?|inventário|relatório/i.test(query)||window.AceQuery?.category?.(query))?"Sistema ACE":"Atendimento");
 enter("conversation");
 set("biaFlowEyebrow","BIA · "+subject.toUpperCase());set("biaFlowTitle",subject);
 set("biaMonitorTitle",subject);set("biaMonitorLine1","✓ Pergunta recebida");set("biaMonitorLine2","Preparando resposta");
 set("biaStudioSpeechText","Estou acompanhando sua pergunta.");set("biaActivityTitle","Sua pergunta");set("biaActivityText",query);
 hide("biaFlowSteps",true);hide("biaCapturedData",true);hide("biaTaskLoading",false);
 setProgress(33);set("biaVisualProgressTitle","Bia está preparando a resposta");set("biaVisualProgressState","Pergunta recebida");
}
function init(){
 $("biaTextForm").onsubmit=e=>{e.preventDefault();const field=$("biaTextInput"),q=field.value.trim();if(q){field.value="";window.OfficeACE?.ask(q)}};
 window.addEventListener("office:task",({detail:d})=>{
   if(d.agent!=="recepcao")return;
   if(d.phase==="working"&&(mode==="idle"||mode==="conversation"||d.surface&&["Gmail","WhatsApp","Envio do relatório"].includes(d.surface)&&mode!=="mail"))conversation(d.query,d.surface);
 });
 initFace();

 $("biaSubjectDone")?.addEventListener("click",()=>window.OfficeVoice?.finishSubject());
 $("biaFlowClose")?.addEventListener("click",close);
 $("biaFlowMicInline")?.addEventListener("click",()=>window.OfficeVoice?.listen?.());
 $("biaOverlayMic")?.addEventListener("click",()=>window.OfficeVoice?.listen?.());

 $("biaReportView")?.addEventListener("click",()=>window.GEPEAceControl?.view?.());
 $("biaReportSign")?.addEventListener("click",()=>window.GEPEAceControl?.showSignature?.());
 $("biaReportEmail")?.addEventListener("click",()=>window.OfficeACE?.ask?.("Enviar o relatório por e-mail"));
 $("biaReportWhatsApp")?.addEventListener("click",()=>window.OfficeACE?.ask?.("Enviar o relatório pelo WhatsApp"));
 $("biaReportDownload")?.addEventListener("click",()=>window.GEPEAceControl?.requestDownload?.("pdf"));
 const baseImage="/bia-premium.png?v=31",listeningImage="/bia-listening-v32.png?v=32";
 const portrait=$("biaActivePortrait"),stage=$("biaFlowStudio");
 if(portrait){const preload=new Image();preload.src=listeningImage;}
 // A barra de progresso é gerenciada no escopo principal.
 const status=(title,detail,working=false)=>{
  set("biaVisualProgressTitle",title);set("biaVisualProgressState",detail);
  $("biaVisualProgress")?.classList.toggle("is-working",working);
 };
 window.addEventListener("bia:microphone",event=>{
  const {active,phase}=event.detail||{};
  if(!stage)return;
  const hearing=!!active;
  stage.classList.toggle("bia-is-listening",hearing);
  $("biaListeningBadge")?.classList.toggle("hidden",!hearing);
  if(portrait){const next=hearing?listeningImage:baseImage;if(!portrait.src.endsWith(next))portrait.src=next;}
  if(hearing)status("Bia está ouvindo você","Fale normalmente. Toque no botão vermelho para parar.",true);
  else if(phase==="processing")status("Bia está registrando sua solicitação","Analisando a fala recebida…",true);
  else if(phase==="error")status("Não consegui reconhecer sua fala","Tente novamente pelo microfone.",false);
  else status(mode==="conversation"?"Atendimento da Bia":mode==="report"?"Relatório ACE":"E-mail por etapas","Pronta para continuar",false);
 });
 window.addEventListener("office:response",({detail:d})=>{
   if(d.agent!=="recepcao"||d.scene||mode==="idle")return;
   stage?.classList.remove("bia-is-listening");hide("biaListeningBadge",true);
   if(portrait)portrait.src=listeningImage;
   set("biaStudioSpeechText",d.text);
   if(mode==="conversation"){
    set("biaActivityTitle","Resposta da Bia");set("biaActivityText",d.text);setProgress(100);
    hide("biaTaskLoading",true);set("biaVisualProgressTitle","Bia respondeu");set("biaVisualProgressState","Pronta para sua próxima pergunta");
    set("biaMonitorLine2","✓ Resposta disponível");
   }
 });
 const modal=$("emailBackdrop")?.querySelector(".email-modal");
 if(modal&&!$("biaEmailReviewHead")){
  const item=document.createElement("div");item.id="biaEmailReviewHead";item.className="bia-email-review-head";
  const avatar=document.createElement("span");avatar.className="bia-small-portrait";avatar.textContent="👩🏻‍💼";
  const speech=document.createElement("p");speech.id="biaEmailReviewGreeting";speech.textContent="Aislan, terminei. Revise e me diga se posso enviar.";
  item.append(avatar,speech);modal.querySelector(".email-body")?.prepend(item);
  modal.classList.add("bia-email-review");
 }
 window.addEventListener("office:agent-selected",ev=>{if(ev.detail?.agent!=="recepcao"&&mode!=="idle")close()});
}
function initFace(){
 const img=new Image();img.src="/bia-listening-v32.png?v=32";
 const canvas=$("biaTalkingFace"),ctx=canvas.getContext("2d");
 let frame=0,lastWord=0;
 function stop(){cancelAnimationFrame(frame);canvas.hidden=true;}
 window.addEventListener("bia:silent",stop);
 window.addEventListener("bia:syllable",()=>lastWord=performance.now());
 window.addEventListener("bia:speaking",()=>{
   stop();if(mode==="idle"||!ctx)return;
   const start=performance.now();
   function draw(t){
     if(mode==="idle")return stop();
     if(img.complete&&img.naturalWidth){
       if(canvas.width!==img.naturalWidth){canvas.width=img.naturalWidth;canvas.height=img.naturalHeight}
       ctx.setTransform(canvas.width/560,0,0,canvas.height/373,0,0);ctx.drawImage(img,0,0,560,373);
       const beat=Math.max(0,Math.sin((t-start)*.021)+.32*Math.sin((t-start)*.037));
       const gap=Math.min(4.4,beat*3.3+(t-lastWord<100?.5:0));
       ctx.save();ctx.translate(156,154);ctx.rotate(.20);
       ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(13,6,29,0);ctx.quadraticCurveTo(16,7+gap*2,0,0);ctx.fillStyle="#733728";ctx.fill();
       ctx.beginPath();ctx.moveTo(4,1.6);ctx.quadraticCurveTo(14,5.5,25,1.4);ctx.quadraticCurveTo(14,5.5+gap*.7,4,1.6);ctx.fillStyle="#f4dece";ctx.fill();ctx.restore();
       canvas.hidden=false;
     }
     frame=requestAnimationFrame(draw);
   }
   frame=requestAnimationFrame(draw);
 });
}
function setLabels(type){
 for(let i=0;i<3;i++){set("biaStepLabel"+(i+1),stepName[type][i]);set("biaFieldLabel"+(i+1),stepName[type][i])}
}
function enter(type){
 if(!$("biaExperience"))return;
 hide("biaSubjectDone",true);mode=type;document.body.classList.add("bia-flow-active");
 hide("biaExperience",false);$("biaExperience").dataset.type=type;
 window.OfficeACE?.showPage?.("office");
 hide("biaReportReady",true);hide("biaFlowStudio",false);hide("biaVisualProgress",false);
 hide("biaFlowSteps",false);hide("biaFlowActivity",false);hide("biaCapturedData",false);
 if(type!=="conversation")setLabels(type);
 set("biaFlowTitle",type==="report"?"Relatório oficial do ACE":"Escrever e-mail");
 set("biaFlowEyebrow",type==="report"?"BIA · RELATÓRIO OFICIAL DO ACE":"BIA · ESCREVER E-MAIL");
 set("biaMonitorTitle",type==="report"?"Relatório oficial do ACE":"Correspondência · Gmail");
 if(window.scrollY>40)window.scrollTo?.({top:0,behavior:"smooth"});
}
function close(){
 window.dispatchEvent(new Event("bia:silent"));
 mode="idle";document.body.classList.remove("bia-flow-active");
 hide("biaExperience",true);
}
function step(n){
 document.querySelectorAll("#biaFlowSteps [data-step]").forEach(el=>{
   const i=Number(el.dataset.step);el.classList.toggle("active",i===n);el.classList.toggle("completed",i<n);
 });
}
function voiceStatus(label,active){
 set("biaOverlayVoiceStatus",label);
 $("biaOverlayMic")?.classList.toggle("listening",!!active);
 $("biaOverlayMic")?.setAttribute("aria-pressed",String(!!active));
}
function mailProgress(s){
 enter("mail");
 const n=!s.to?1:!s.subject?2:3;step(n);hide("biaSubjectDone",n!==2);
 const prompts=["Aislan, diga o destinatário do e-mail.","Diga o assunto com calma. Para avançar, diga “terminei o assunto”.","Diga como deseja escrever o conteúdo. Quando terminar, diga 'pronto, terminei'."];
 set("biaStudioSpeechText",prompts[n-1]);
 set("biaActivityTitle",n===1?"Vamos construir seu e-mail por etapas, com sua voz.":n===2?"Destinatário registrado. Agora vamos ao assunto.":"Bia está registrando sua mensagem para revisão.");
 set("biaActivityText",n===1?"O texto completo só aparecerá para revisão quando você disser que terminou. Primeiro, diga o destinatário.":n===2?"Agora diga o assunto. O conteúdo ficará reservado até sua revisão final.":"Dite o texto ou peça que eu redija. Quando concluir, diga: pronto, terminei.");
 set("biaCaptured1",s.to||"Aguardando sua fala...");
 set("biaCaptured2",s.subject||"Aguardando sua fala...");
 set("biaCaptured3",s.instruction?String(s.instruction).slice(0,220):"Aguardando sua fala...");
 set("biaMonitorLine1",n===1?"◌ Aguardando destinatário":"✓ Destinatário capturado");
 set("biaMonitorLine2",n===3?"◌ Preparando conteúdo":n===2?"◌ Aguardando assunto":"◌ Reconhecimento de voz");
 set("biaFlowHint","O e-mail completo somente aparecerá para revisão quando disser “pronto, terminei”. Nenhum envio é automático.");
 hide("biaTaskLoading",true);
  $("biaFlowStudio")?.classList.remove("bia-is-processing");$("biaVisualProgress")?.classList.remove("is-working");
  setProgress(n===1?33:n===2?66:90);
  set("biaVisualProgressTitle",n===1?"Bia está aguardando o destinatário":n===2?"Bia está recebendo o assunto":"Bia está registrando o conteúdo");
  set("biaVisualProgressState",n===1?"Aguardando endereço de e-mail":n===2?"Destinatário recebido":"Registrando sua mensagem");
}
function mailPreparing(){
 enter("mail");step(3);
 set("biaStudioSpeechText","Aislan, estou redigindo o e-mail. Vou te mostrar quando terminar.");
 set("biaActivityTitle","Bia está preparando o e-mail");
 set("biaActivityText","Organizando o conteúdo e o assunto para sua conferência.");
 set("biaMonitorLine1","✓ Dados recebidos");set("biaMonitorLine2","◌ Montando mensagem");
 hide("biaTaskLoading",false);$("biaFlowStudio")?.classList.add("bia-is-processing");$("biaVisualProgress")?.classList.add("is-working");
  setProgress(95);
  set("biaVisualProgressTitle","Bia está redigindo seu e-mail");set("biaVisualProgressState","Preparando o rascunho para sua aprovação");
}
function mailReady(){
 setProgress(100);set("biaVisualProgressTitle","E-mail pronto para revisão");set("biaVisualProgressState","Aguardando sua confirmação");set("biaMonitorLine2","✓ Rascunho preparado");set("biaEmailReviewGreeting","Aislan, terminei. Revise o destinatário, o assunto e o conteúdo. Quando estiver tudo certo, diga para enviar.");
}
function reportPrompt(n,from="",to=""){
 enter("report");step(n);
 set("biaStudioSpeechText",n===1?"Aislan, qual é a data inicial do relatório?":"E qual é a data final? Se for um único dia, diga 'mesmo dia'.");
 set("biaActivityTitle",n===1?"Bia está aguardando o período":"Data inicial recebida. Qual é a data final?");
 set("biaActivityText","Basta falar as datas. Não é necessário preencher formulário.");
 set("biaCaptured1",from?br(from):"Aguardando sua fala...");
 set("biaCaptured2",to?br(to):"Aguardando sua fala...");
 set("biaCaptured3","Relatório oficial do ACE");
 set("biaMonitorLine1",from?"✓ Data inicial: "+br(from):"◌ Aguardando data inicial");
 set("biaMonitorLine2",to?"✓ Data final: "+br(to):"◌ Aguardando data final");
 set("biaFlowHint","O ACE continua oculto. A Bia solicitará apenas o período que faltar.");
 hide("biaTaskLoading",true);$("biaFlowStudio")?.classList.remove("bia-is-processing");$("biaVisualProgress")?.classList.remove("is-working");
  setProgress(n===1?15:30);
  set("biaVisualProgressTitle","Definindo o período");set("biaVisualProgressState",n===1?"Aguardando a data inicial":"Aguardando a data final");
}
function reportWorking(from,to,phase="connecting"){
 report={from,to};enter("report");step(3);
 const messages={connecting:"Conectando à sessão autorizada do ACE...",reading:"Consultando entradas, saídas e demais registros do período...",generating:"Preparando o relatório completo pelo gerador original do ACE...",exporting:"Exportando o documento assinado pelo ACE..."};
 set("biaStudioSpeechText","Aislan, estou preparando seu relatório.");
 set("biaActivityTitle","Bia está preparando o relatório solicitado");
 set("biaActivityText",messages[phase]||messages.connecting);
 set("biaCaptured1",br(from));set("biaCaptured2",br(to));set("biaCaptured3","Relatório oficial do ACE");
 set("biaMonitorLine1",phase==="connecting"?"◌ Conectando ao ACE":"✓ Consulta do ACE autorizada");
 set("biaMonitorLine2",phase==="generating"?"◌ Montando relatório original":"◌ Consultando movimentações");
 set("biaFlowHint","A Bia consulta o ACE sem mostrá-lo na tela. O resultado só aparece após a geração real.");
 hide("biaTaskLoading",false);$("biaFlowStudio")?.classList.add("bia-is-processing");$("biaVisualProgress")?.classList.add("is-working");
  setProgress(({connecting:20,reading:48,generating:74,exporting:88})[phase]||20);
  set("biaVisualProgressTitle","Preparando relatório oficial");set("biaVisualProgressState",messages[phase]||messages.connecting);
}
function reportReady(from,to,options={}){
 window.BiaRouter?.reportReady("official");report={from,to};enter("report");setProgress(100);
 hide("biaFlowStudio",false);hide("biaFlowSteps",true);hide("biaFlowActivity",true);hide("biaCapturedData",true);hide("biaVisualProgress",false);hide("biaReportReady",false);set("biaVisualProgressTitle","Relatório pronto");set("biaVisualProgressState","Disponível para conferência");
 set("biaReportPeriod","Período: "+br(from)+" a "+br(to));
 set("biaReportSignatureState",options.signed?"✓ Assinatura validada pelo ACE":"✍ Assinatura pendente");
 set("biaReportFileState",options.file?"✓ Arquivo oficial: "+options.file:"✓ Prévia completa gerada no ACE");
 set("biaReportReadySpeech",options.signed?"Aislan, sua assinatura foi validada. Em qual formato devo entregar?":"Aislan, relatório pronto. O que devo fazer?");
 set("biaReportReadySubtitle",options.signed?"Relatório oficial assinado. Escolha o formato e destino.":"O relatório completo do ACE está pronto para conferência e assinatura.");
}
function reportError(error,from="",to=""){
 enter("report");step(3);
 set("biaStudioSpeechText","Aislan, encontrei um problema ao consultar o ACE.");
 set("biaActivityTitle","A consulta não foi concluída");
 set("biaActivityText",error);
 set("biaMonitorLine1","⚠ Consulta não concluída");
 set("biaMonitorLine2","Verifique a conexão ACE");
 hide("biaTaskLoading",true);$("biaFlowStudio")?.classList.remove("bia-is-processing");$("biaVisualProgress")?.classList.remove("is-working");
  set("biaVisualProgressTitle","Consulta não concluída");set("biaVisualProgressState",error);
}
window.BiaExperience={conversation,enter,close,voiceStatus,mailProgress,mailPreparing,mailReady,reportPrompt,reportWorking,reportReady,reportError,status:()=>({mode,report})};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();