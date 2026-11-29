/* Bia: e-mail por voz em múltiplas etapas. Nenhum envio antes de revisão e confirmação. */
(function(){
"use strict";
const $=id=>document.getElementById(id);
const correspondenceAllowed=()=>window.OfficeACE?.currentAgent?.()==="recepcao";
const norm=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
const isEmail=s=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(s||"").trim());
const state={stage:"idle",to:"",subject:"",instruction:"",body:"",lastError:"",pendingAddress:""};
let sending=false,attachment=null,subjectParts="";
function startReport(file){
 if(sending||state.stage!=="idle")return "Conclua ou cancele o e-mail em andamento para preparar outro.";
 reset();attachment=file;state.stage="collect";window.BiaExperience.mailProgress(state);
 return "Vou anexar "+file.name+". Qual é o e-mail do destinatário?";
}
function takingSubject(){return state.stage==="collect"&&!!state.to&&!state.subject;}
const sentence=s=>String(s||"").trim().replace(/[.!?]+$/,"");
const lines=[
 ["agradec",/agradec|obrigad|gratidao/],
 ["casa",/compr[aou]|imovel|casa|lar/]
];
function topicSubject(t){
 const n=norm(t);
 if(/agradec|gratidao|obrigad/.test(n)&&/casa|imovel|lar|compra/.test(n))
   return "Agradecimento pela compra da casa";
 if(/agradec|obrigad/.test(n))return "Mensagem de agradecimento";
 if(/reuniao|encontro/.test(n))return "Sobre a reunião";
 if(/cestas|galpao|gepe|alimentos/.test(n))return "Informações do GEPE";
 return "Mensagem de Aislan";
}
function fallbackDraft(instruction){
 const t=sentence(instruction),n=norm(t);
 if(/agradec|gratidao|obrigad/.test(n)&&/casa|imovel|lar|compra/.test(n))
  return "Olá,\n\nQuero expressar meu sincero agradecimento pela confiança durante a compra da casa. Que este novo lar represente o início de uma etapa repleta de felicidade, paz e excelentes lembranças.\n\nMuito obrigado e meus melhores votos!\n\nAtenciosamente,\nAislan";
 const cleaned=t.replace(/^(?:fa[cç]a|escreva|redija|prepare|elabore)\s+(?:um[a]?\s+)?(?:breve|curto|pequeno|formal|informal)?\s*(?:texto|e-?mail|mensagem)?\s*/i,"").trim();
 const lower=cleaned.charAt(0).toLowerCase()+cleaned.slice(1);
 if(/^(agradec|agradecimento|gratid[aã]o)/i.test(cleaned))
  return "Olá,\n\nGostaria de registrar meu agradecimento. Sua confiança e atenção foram muito importantes, e fico feliz por esta oportunidade.\n\nMuito obrigado!\n\nAtenciosamente,\nAislan";
 if(/^(informe|informar|avise|avisar|diga|dizer)\s+que\s+/i.test(cleaned)){
  const text=cleaned.replace(/^(informe|informar|avise|avisar|diga|dizer)\s+que\s+/i,"");
  return "Olá,\n\nGostaria de informar que "+text.charAt(0).toLowerCase()+text.slice(1)+".\n\nAtenciosamente,\nAislan";
 }
 return "Olá,\n\nGostaria de tratar do seguinte assunto: "+lower+".\n\nAtenciosamente,\nAislan";
}
function routeState(text){
 if(!correspondenceAllowed())return null;
 const raw=String(text||"").trim(),n=norm(raw);
 if(takingSubject()){
   const end=/(?:[,;.!? ]+|^)(?:pronto[, ]+)?(?:terminei(?: o assunto)?|conclu[ií](?: o assunto)?|assunto conclu[ií]do|finalizei(?: o assunto)?|concluir assunto)[.!? ]*$/i;
   const piece=raw.replace(end,"").replace(/^assunto\s*[:,-]?\s*/i,"").trim();
   subjectParts=[subjectParts,piece].filter(Boolean).join(" ").slice(0,240);
   if(!end.test(raw)||!subjectParts){window.BiaExperience.mailProgress(state);return subjectParts?"Anotei: "+subjectParts+". Pode continuar ou dizer ‘terminei o assunto’.":"Qual é o assunto?";}
   state.subject=subjectParts;subjectParts="";window.BiaExperience.mailProgress(state);
   return "Assunto concluído. O que devo escrever no corpo do e-mail?";
 }
 const begin=/(?:enviar|envie|mandar|mande|escrever|escreva|redigir|redija|preparar|prepare|responder|responda|passar|passe|fazer|faca).{0,40}(?:e-mail|email|gmail)/.test(n) ||
             /(?:e-mail|email).{0,35}(?:para|ao)\s/.test(n);
 const reading=/(?:cheg|novos|receb|ultimos|quais|caixa de entrada|monitorar|ler|leia)/.test(n);
 const finish=/(?:^|[\s,.])(?:pronto[,]?\s*)?(?:terminei|termine[i]? de falar|finalizei|conclui)(?:[,.\s]*(?:pode|podes)?\s*(?:enviar|mandar|preparar|mostrar|redigir))?(?:[.!?\s]*)$/i.test(n) ||
              /^(?:pronto|ja terminei|pode preparar agora|terminei pode enviar|pronto terminei pode enviar)\b/.test(n);
 const cancel=/^(?:cancelar|cancela|esquece|desistir|nao envie|não envie)(?:\s+(?:o|esse|este)\s+e-?mail)?$/.test(n);
 if(cancel&&state.stage!=="idle"){
   reset();return "Certo, Aislan. Cancelei o pedido; não enviei nenhum e-mail.";
 }
 if(state.stage==="ready"||state.stage==="awaitConfirm"){
   if(/^(?:confirmo envio|confirmar envio|sim confirmo envio|enviar agora confirmo)$/.test(n)){
     if(state.stage!=="awaitConfirm")return "Aislan, para sua segurança, primeiro diga 'enviar' e confira o destinatário. Depois diga 'confirmo envio'.";
     return sendNow();
   }
   if(/^(?:enviar|envie|mande|pode enviar|enviar agora|mande o e-mail|enviar e-mail|envia o email)$/.test(n)){
     state.stage="awaitConfirm";
     if($("emailDictationStatus"))$("emailDictationStatus").textContent="Confira o endereço, assunto e mensagem. Depois diga 'confirmo envio'.";
     return "Aislan, confira o e-mail na tela. Está endereçado a "+state.to+". Se estiver tudo certo, diga 'confirmo envio'.";
   }
   if(/^(?:alterar|corrigir|mudar|editar|acrescentar)\b/.test(n)){
     state.stage="collect";state.body="";
     return "Claro, Aislan. Vou ouvir a alteração. Diga 'pronto, terminei' quando concluir.";
   }
   if(begin){
     reset();state.stage="collect";
   }else return null;
 }
 if(state.stage==="preparing")return "Estou preparando seu e-mail para revisão, Aislan.";
 if(state.stage==="idle"){
   if(!begin||reading)return null;
   state.stage="collect";
 }
 if(!finish){
   // Modo de ditado contínuo: nenhuma janela aberta antes da frase final.
   const parsed=window.GEPECommunications?.parseRecipient?.(raw);
   let matched=parsed?.email||((raw.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i)||[])[0]||"");
   const normalized=raw.replace(/\barroba\b/gi,"@").replace(/\bponto\b/gi,".").replace(/\s*@\s*/g,"@").replace(/\s*\.\s*/g,".");
   const section=normalized.match(/(?:\bpara\s+|\bdestinat[aá]rio\s+)([a-z0-9._%+\- ]{3,120})\s*@\s*([a-z0-9.\-]+\.[a-z]{2,})(?:\s|$)/i) || normalized.match(/^\s*([a-z0-9._%+\- ]{3,120})\s*@\s*([a-z0-9.\-]+\.[a-z]{2,})(?:\s|$)/i);
   if(section)matched=section[1].replace(/\s+/g,"")+"@"+section[2];
   if(!state.to&&state.pendingAddress){
     const joined=(state.pendingAddress+" "+raw).replace(/\barroba\b/gi,"@").replace(/\bponto\b/gi,".").replace(/\s*@\s*/g,"@").replace(/\s*\.\s*/g,".");
     const m=joined.match(/^([a-z0-9._%+\- ]{2,100})@([a-z0-9.\-]+\.[a-z]{2,})(?:\s|$)/i);
     if(m)matched=m[1].replace(/\s+/g,"")+"@"+m[2];
   }
   if(isEmail(matched)){state.to=matched;state.pendingAddress="";}
   else if(!state.to){
     let frag="";
     if(begin){const m=raw.match(/\b(?:para|destinat[aá]rio)\s+([a-z0-9._%+\- ]{3,100})$/i);frag=m?.[1]||""}
     else if(/^[a-z0-9._%+\- ]+$/i.test(raw)&&!/^(?:assunto|mensagem|conteudo|texto)\b/i.test(raw))frag=raw;
     if(frag&&frag.length<100)state.pendingAddress=(state.pendingAddress+" "+frag).trim().slice(0,120);
   }
   const sub=raw.match(/\bassunto\s*(?::|é|eh|ser[aá]|vai ser)?\s*(.+?)(?=\s+(?:conte[uú]do|mensagem|texto|corpo|fa[cç]a|redija|escreva|diga)\b|$)/i);
   if(sub){const title=sentence(sub[1]).trim();if(title.length>2&&!/@/.test(title))state.subject=title.slice(0,160)}
   // Se a pessoa dita só o título durante a etapa 2, reconheça como assunto.
   if(!sub&&state.to&&!state.subject&&!begin&&!matched){
     if(/^(?:fa[cç]a|elabore|crie|redija|escreva|agrade[cç]a|informe|avise|diga)/i.test(raw))state.subject=topicSubject(raw);
     else if(!/^(?:conte[uú]do|mensagem|texto|corpo)/i.test(raw))state.subject=sentence(raw).slice(0,160);
   }
   let part="";
   const inst=raw.match(/\b(?:conte[uú]do|mensagem|texto|corpo)\s*(?::|é|eh|ser[aá]|vai ser)?\s*(.+)$/i);
   const action=raw.match(/\b(?:fa[cç]a|elabore|crie|redija|escreva|agrade[cç]a|informe|avise|diga)\s+(.+)$/i);
   const topic=raw.match(/\b(?:dizendo|informando|avisando|agradecendo)\s+(.+)$/i);
   part=inst?.[1]||action?.[0]||topic?.[0]||"";
   if(!part&&!begin&&!matched&&!sub&&state.to)part=raw;
   if(part&&part.length>=3){
     state.instruction=(state.instruction?" "+part:part).trim().slice(0,3400);
   }
   window.BiaExperience?.mailProgress?.(state);
   if(!state.to)return "Aislan, diga o endereço completo do destinatário do e-mail.";
   if(!state.subject)return "Aislan, destinatário registrado. Diga o assunto com calma. Quando concluir, diga “terminei o assunto”.";
   if(!state.instruction)return "Aislan, assunto registrado. Agora, me diga o conteúdo do e-mail ou o que devo escrever.";
   return "Estou anotando o conteúdo, Aislan. Continue se precisar. Quando concluir, diga: pronto, terminei.";
 }
 // A frase de encerramento não autoriza envio. Gera somente um rascunho revisável.
 const before=raw.replace(/\b(?:pronto[,]?\s*)?(?:terminei|finalizei|conclui)(?:[,.\s]*(?:pode|podes)?\s*(?:enviar|mandar|preparar|mostrar|redigir))?[.!?\s]*$/i,"").trim();
 if(before&&!/^(?:pronto|agora|pode)$/i.test(before)){
   // Dita o conteúdo inteiro e diz "pronto, terminei" na mesma frase.
   routeState(before);
 }
 if(!isEmail(state.to)){window.BiaExperience?.mailProgress?.(state);return "Aislan, ainda preciso do endereço completo do destinatário. Diga o e-mail e depois repita 'pronto, terminei'.";}
 if(!state.subject)state.subject=topicSubject(state.instruction);
 if(!state.instruction||state.instruction.length<5){window.BiaExperience?.mailProgress?.(state);return "Aislan, o que devo escrever no corpo do e-mail? Diga o conteúdo e depois 'pronto, terminei'.";}
 return complete();
}
async function complete(){
 state.stage="preparing";
 window.BiaExperience?.mailPreparing?.(state);
 const info={...state};
 let composed="";
 try{
  const r=await fetch("/api/mail-draft",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({subject:info.subject,instruction:info.instruction})});
  const body=await r.json().catch(()=>({}));
  if(r.ok&&body.body)composed=String(body.body).slice(0,18000);
 }catch(e){}
 if(!composed)composed=fallbackDraft(info.instruction);
 if(state.stage!=="preparing"||state.to!==info.to)return "O pedido mudou antes de terminar. Pode continuar, Aislan.";
 state.body=composed;state.stage="ready";
 window.BiaExperience?.mailReady?.(state);
 window.GEPECommunications?.showEmail?.({to:state.to,subject:state.subject,body:state.body,instruction:state.instruction});
 window.dispatchEvent(new CustomEvent("office:task",{detail:{agent:"recepcao",phase:"done",query:"Gmail • E-mail pronto para revisar",answer:"Destinatário, assunto e texto prontos; aguardando sua confirmação."}}));
 if(attachment&&$("emailDictationStatus"))$("emailDictationStatus").textContent="Anexo: "+attachment.name;
 return (attachment?"Anexo: "+attachment.name+". ":"")+"Aislan, terminei o rascunho. Abri a revisão completa para "+state.to+". Confira o destinatário, assunto e mensagem. Depois, diga enviar e confirme o envio.";
}
function reset(){attachment=null;subjectParts="";state.stage="idle";state.to="";state.subject="";state.instruction="";state.body="";state.lastError="";state.pendingAddress="";window.BiaExperience?.close?.();}
async function sendNow(fromButton=false){
 if(!correspondenceAllowed())return "Somente a Bia da recepção pode enviar ou responder e-mails, Aislan.";
 if(sending)return "Estou concluindo o envio anterior, Aislan. Verifique a pasta Enviados antes de repetir.";
 const to=$("emailTo")?.value?.trim()||state.to;
 const subject=$("emailSubject")?.value?.trim()||state.subject;
 const message=$("emailBody")?.value?.trim()||state.body;
 if(!isEmail(to)||!subject||!message)return "Confira o destinatário, o assunto e o conteúdo antes de enviar, Aislan.";
 if(!fromButton&&state.stage!=="awaitConfirm")return "Antes de enviar, confira a mensagem e diga “enviar” para eu pedir a confirmação.";
 if(fromButton&&!window.confirm("Confirmar envio do e-mail para "+to+" pelo Gmail?"))return "Envio cancelado. Nada foi enviado.";
 sending=true;
 const button=$("emailSendGmail");
 if(button){button.disabled=true;button.textContent="Enviando...";}
 try{
  const payload={to,subject,message,confirm:true,confirmationText:"CONFIRMO ENVIO"};
  if(attachment){
   const base64=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(",")[1]);reader.onerror=reject;reader.readAsDataURL(attachment)});
   payload.attachment={name:attachment.name,mime:attachment.type,base64};payload.confirmationText="CONFIRMO ENVIO DO RELATORIO";
  }
  const r=await fetch(attachment?"/api/gmail-report":"/api/gmail-send",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
  const d=await r.json().catch(()=>({}));
  if(!r.ok||!d.sent)return "Não consegui confirmar o envio: "+(d.error||"erro no Gmail")+". Confira a pasta Enviados antes de tentar novamente.";
  reset();
  $("emailBackdrop")?.classList.add("hidden");
  document.body.classList.remove("email-open");
  window.OfficeTask?.complete?.("email","E-mail enviado com confirmação do Gmail.");
  window.dispatchEvent(new CustomEvent("office:task",{detail:{agent:"recepcao",phase:"done",query:"Gmail • E-mail enviado",answer:"Envio confirmado ao destinatário "+to}}));
  if($("emailDictationStatus"))$("emailDictationStatus").textContent="Enviado pelo Gmail para "+to+".";
  return "Aislan, o Gmail confirmou o envio para "+to+".";
 }catch(e){return "A conexão falhou. Antes de reenviar, confira a pasta Enviados para evitar duplicidade."}
 finally{sending=false;if(button){button.disabled=false;button.textContent="📨 Enviar pelo Gmail";}}
}
function bind(){
 const btn=$("emailSendGmail");
 btn?.addEventListener("click",async()=>{
  const result=await sendNow(true);
  if($("emailDictationStatus"))$("emailDictationStatus").textContent=result;
  window.dispatchEvent(new CustomEvent("office:response",{detail:{agent:"recepcao",text:result,question:"enviar e-mail"}}));
 });
}
function cancel(){if(sending)return false;reset();$("emailBackdrop")?.classList.add("hidden");document.body.classList.remove("email-open");return true}
window.GEPEMailFlow={startReport,takingSubject,handleIntent:routeState,sendNow,getState:()=>({...state}),reset,cancel,isSending:()=>sending};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",bind);else bind();
})();