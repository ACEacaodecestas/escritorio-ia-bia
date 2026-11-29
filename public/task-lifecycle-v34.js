/* GEPE/ACE • ciclo de vida único de tarefas: cancelar, concluir, regressar ao escritório. */
(function(){
 "use strict";
 const $=id=>document.getElementById(id);
 const modalIds=["emailBackdrop","aceOfficialBackdrop","reportBackdrop","waBackdrop","sourcesBackdrop","voiceSettingsBackdrop"];
 let generation=0;
 const normalize=text=>String(text||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[!?.,;]+$/g,"").trim();
 function intent(raw){
  const text=normalize(raw).replace(/^(?:bia|por favor|oi bia|ei bia)[,\s]*/,"").trim();
  const prefix="(?:(?:pode|por favor|quero|gostaria de|preciso|vamos)\\s+)?";
  const verb="(?:cancelar|cancele|cancela|cancelo|desistir|desisto|abortar|interromper|pare|parar|sair|fechar|encerra|encerre|voltar|volte)";
  const target="(?:\\s+(?:(?:essa|esta|a|o|meu|minha|esse|este|toda|todas|qualquer|uma|um|do|da|de)\\s+)?(?:atividade|tarefa|operacao|solicitacao|pedido|relatorio|email|e-mail|mensagem|redacao|envio|tela|janela|processo|trabalho|que estou fazendo|atual))?";
  const tail="(?:\\s+(?:agora|por favor|e?\\s*volte?\\s+(?:ao|para o|pra o)\\s+escritorio|e?\\s*voltar\\s+(?:ao|para o|pra o)\\s+escritorio))?";
  const expression=new RegExp("^"+prefix+verb+target+tail+"$");
  return expression.test(text)
    ||/^(?:nao envie|nao quero mais|deixa pra la|deixe pra la|esqueca isso|esquece isso|cancela tudo|cancele tudo|cancelar tudo|pare tudo|parar tudo|desistir de tudo|quero voltar ao escritorio|voltar para o escritorio|voltar pra tela do escritorio)$/.test(text);
 }
 function resetVisual(){
  for(const id of modalIds)$(id)?.classList.add("hidden");
  document.body.classList.remove("email-open","bia-flow-active");
  window.BiaExperience?.close?.();
  $("biaFlowStudio")?.classList.remove("bia-is-listening","bia-is-processing");
  $("biaListeningBadge")?.classList.add("hidden");
  const portrait=$("biaActivePortrait");if(portrait)portrait.src="/bia-premium.png?v=31";
  const voice=$("biaOverlayMic");voice?.classList.remove("listening");voice?.setAttribute("aria-pressed","false");
  $("sceneTaskCard")?.classList.add("hidden");
  window.OfficeACE?.showPage?.("office");
  const office=$("officeSection");office?.classList.remove("hidden");
  document.querySelectorAll("[data-nav]").forEach(el=>el.classList.toggle("active",el.dataset.nav==="office"));
  window.dispatchEvent(new CustomEvent("office:activity-closed"));
  try{window.scrollTo({top:0,behavior:"smooth"})}catch{}
 }
 function cancel(){
  if(window.GEPEMailFlow?.isSending?.()||window.GEPEAceControl?.isSending?.()||window.GEPEReportFlow?.isSending?.())return {ok:false,text:"O envio já começou. Preciso aguardar a resposta do Gmail para não afirmar que foi cancelado sem confirmação."};
  generation++;
  window.GEPEMailFlow?.cancel?.();
  window.GEPEAceControl?.cancelTask?.();
  window.GEPEReportFlow?.cancel?.();
  window.GEPECommunications?.cancel?.();
  resetVisual();
  return {ok:true,text:"Atividade cancelada. Voltamos ao escritório; nenhum novo envio foi iniciado."};
 }
 function complete(task="atividade",message=""){
  generation++;
  resetVisual();
  if(message){
   const toast=document.createElement("div");
   toast.className="office-completion-toast";
   toast.setAttribute("role","status");toast.textContent=message;
   document.body.appendChild(toast);
   setTimeout(()=>toast.remove(),4300);
  }
  window.dispatchEvent(new CustomEvent("office:activity-completed",{detail:{task}}));
 }
 function bind(){
  for(const id of ["biaFlowClose","emailClose","aceOfficialClose","reportClose","waClose","sourcesClose"]){
   $(id)?.addEventListener("click",()=>cancel());
  }
  document.querySelectorAll("[data-task-cancel]").forEach(button=>button.addEventListener("click",()=>cancel()));
  document.addEventListener("keydown",event=>{
   if(event.key!=="Escape")return;
   const active=document.body.classList.contains("bia-flow-active")||document.body.classList.contains("email-open");
   if(active){event.preventDefault();cancel();}
  });
 }
 window.OfficeTask={intent,cancel,complete,returnToOffice:resetVisual,generation:()=>generation};
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",bind);else bind();
})();