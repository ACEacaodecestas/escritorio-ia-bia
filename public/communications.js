/* GEPE • Bia: e-mails e WhatsApp com confirmação humana.
 * Contatos salvos apenas neste navegador; nenhum token ou senha de serviço é coletado.
 */
(function(){
"use strict";
const $=id=>document.getElementById(id);
const correspondenceAllowed=()=>window.OfficeACE?.currentAgent?.()==="recepcao";
const normalize=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const escapePhone=s=>String(s||"").replace(/\D/g,"");
const storageKey="gepe_ace_wa_self_phone_v1";
let currentWhatsAppText="",isReply=false;
function readPhone(){try{return localStorage.getItem(storageKey)||""}catch{return ""}}
function normalizePhone(raw){
 let digits=escapePhone(raw).replace(/^00/,"");
 if(digits.length===10||digits.length===11)digits="55"+digits;
 if(!/^55\d{10,11}$/.test(digits))return "";
 return digits;
}
function showWhatsApp({text="",title="Enviar para meu WhatsApp"}={}){
 const el=$("waBackdrop");if(!el)return false;
 $("waTitle").textContent=title;
 $("waPhone").value=readPhone();
 currentWhatsAppText=String(text||"").trim();
 $("waMessage").value=currentWhatsAppText;
 el.classList.remove("hidden");
 document.body.classList.add("email-open");
 $("waHint").textContent="Nenhuma mensagem foi enviada. Revise, abra o WhatsApp e toque em Enviar no aplicativo.";
 window.dispatchEvent(new CustomEvent("office:task",{detail:{agent:"recepcao",phase:"done",query:"WhatsApp • preparar mensagem ou relatório",answer:"Conteúdo preparado para revisão, não enviado."}}));
 return true;
}
function hideWhatsApp(){
 $("waBackdrop")?.classList.add("hidden");
 document.body.classList.remove("email-open");
}
function cancel(){currentWhatsAppText="";hideWhatsApp()}
function savePhone(){
 const entered=$("waPhone").value.trim();
 if(!entered){
  try{localStorage.removeItem(storageKey)}catch{}
  $("waHint").textContent="Número apagado deste navegador. Informe novamente para direcionar à sua conversa.";
  return false;
 }
 const phone=normalizePhone(entered);
 if(!phone){
   $("waHint").textContent="Informe DDD e número brasileiro válido, com 10 ou 11 dígitos (ou 55 + DDD).";
   $("waPhone").focus();return false;
 }
 try{localStorage.setItem(storageKey,phone)}catch{
   $("waHint").textContent="Este navegador não permite salvar o número. Você pode continuar sem armazenamento.";
   return true;
 }
 $("waPhone").value=phone;
 $("waHint").textContent="Número salvo neste aparelho. Para abrir o WhatsApp, confirme no botão verde.";
 return true;
}
function openWhatsApp(){
 let phone=$("waPhone").value.trim();
 if(phone&&!savePhone())return;
 phone=normalizePhone(phone);
 const msg=$("waMessage").value.trim();
 if(!msg){$("waHint").textContent="Não há uma mensagem pronta. Digite ou peça um relatório à Bia.";return}
 const slice=msg.length>3700?msg.slice(0,3630)+"\n\n[Mensagem resumida. Use Compartilhar arquivo para o relatório integral.]":msg;
 const url=phone?"https://wa.me/"+phone+"?text="+encodeURIComponent(slice):
  "https://api.whatsapp.com/send?text="+encodeURIComponent(slice);
 const opened=window.open(url,"_blank","noopener,noreferrer");
 if(!opened)window.location.href=url;
 $("waHint").textContent="WhatsApp aberto com o conteúdo preparado. Confirme o destinatário e toque em Enviar no aplicativo.";
 window.OfficeTask?.complete?.("whatsapp-aberto","Mensagem preparada no WhatsApp; confirme o envio no aplicativo.");
}
async function shareReportFile(){
 const text=$("waMessage").value.trim();
 if(!text){$("waHint").textContent="Peça o relatório à Bia para compartilhar.";return}
 const file=new File([text],"relatorio_ace_gepe.txt",{type:"text/plain;charset=utf-8"});
 try{
  if(navigator.canShare?.({files:[file]})&&navigator.share){
   await navigator.share({files:[file],title:"Relatório ACE • GEPE",text:"Relatório preparado pela Bia. Confira os dados antes de encaminhar."});
   $("waHint").textContent="Compartilhamento aberto. O aplicativo escolhido confirmará o envio.";
   window.OfficeTask?.complete?.("whatsapp-compartilhamento","Compartilhamento iniciado; confirme o envio no aplicativo.");
   return;
  }
  if(navigator.share){
   await navigator.share({title:"Relatório ACE • GEPE",text});
   $("waHint").textContent="Compartilhamento aberto. Confirme o envio no aplicativo.";
   window.OfficeTask?.complete?.("whatsapp-compartilhamento","Compartilhamento iniciado; confirme o envio no aplicativo.");
   return;
  }
 }catch(e){
  if(e?.name==="AbortError")return;
 }
 const url=URL.createObjectURL(file);
 const link=document.createElement("a");link.href=url;link.download=file.name;document.body.appendChild(link);link.click();link.remove();
 window.setTimeout(()=>URL.revokeObjectURL(url),10000);
 $("waHint").textContent="Arquivo de texto baixado. Anexe-o na conversa do WhatsApp.";
}
function retrieveACEText(question){
 const ace=window.OfficeACE;
 if(!ace?.connected?.())return {error:"Para montar o relatório, conecte a conta ACE e toque em Sincronizar."};
 const q=normalize(question);
 const last=normalize(ace.lastAnswer?.()||"");
 const refersToPrevious=/(esse|este|ultimo|anterior|que voce fez|que acabou|aquele|isso)/.test(q);
 const currentStock=/(disponiv|estoque|montad|destin|cestas prontas|\b\d+\s+cestas)/.test(q);
 const lastWasStock=/(cestas disponiveis|estoque atual|cestas montadas)/.test(last);
 const stock=currentStock||(refersToPrevious&&lastWasStock);
 const text=stock?ace.stockSummary?.():ace.report?.();
 if(!text)return {error:stock?"Não consegui ler o estoque atual do ACE. Toque em 🔐 ACE para sincronizar.":"Não consegui gerar esse relatório. Sincronize o ACE primeiro."};
 return {text,stock};
}
function whatsappIntent(question){
 if(!correspondenceAllowed())return null;
 const raw=String(question||""),t=normalize(raw);
 if(!/(whats\s?app|zap|wpp|zapzap)/.test(t))return null;
 if(/(meu numero|configur|cadastr|salvar|adicionar|conectar)/.test(t)){
   showWhatsApp({title:"Configurar meu WhatsApp"});
   return "Abri o campo do WhatsApp. Informe seu número com DDD uma vez. Ele fica salvo somente neste celular.";
 }
 if(/(relat|balanco|resumo|estoque|cestas|destino|moviment|entrada|saida|perda)/.test(t)){
   const record=retrieveACEText(raw);
   if(record.error)return record.error;
   showWhatsApp({text:record.text,title:record.stock?"Estoque atual • WhatsApp":"Relatório ACE • WhatsApp"});
   return "Preparei os dados do ACE para o seu WhatsApp. Revise a mensagem e toque no botão verde para abrir a conversa. O envio só acontece quando você confirmar lá.";
 }
 const last=window.OfficeACE?.lastAnswer?.()||"";
 const text=last||String(raw).replace(/^(.*?)(?:whats\s?app|zap)/i,"").trim();
 showWhatsApp({text,title:"Compartilhar mensagem no WhatsApp"});
 return "Preparei a mensagem para o WhatsApp. Confira o conteúdo e confirme o envio no aplicativo.";
}
function resetEmailFields(reply){
 isReply=!!reply;
 $("emailOriginalBox")?.classList.toggle("hidden",!isReply);
 const title=$("emailTitle");
 if(title)title.textContent=isReply?"Bia • Responder e-mail":"Bia • Escrever e-mail";
 if($("emailOriginal"))$("emailOriginal").value="";
 if($("emailInstruction"))$("emailInstruction").value="";
}
function showEmail({to="",subject="",body="",instruction="",reply=false}={}){
 if(!correspondenceAllowed())return;
 window.OfficeVoice?.openEmail?.({to,subject,body,reply});
 resetEmailFields(reply);
 if($("emailInstruction"))$("emailInstruction").value=instruction;
 $("emailTo").value=to||"";
 $("emailSubject").value=subject||"";
 $("emailBody").value=body||"";
}
function parseRecipient(raw){
 const input=String(raw||"").normalize("NFC");
 // Transcrição em português: arroba e ponto falados, inclusive com espaços.
 const spaced=input.replace(/\b(?:arroba)\b/gi,"@")
   .replace(/\b(?:ponto)\b/gi,".")
   .replace(/\s*@\s*/g,"@").replace(/\s*\.\s*/g,".");
 const direct=[...spaced.matchAll(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi)];
 // Se a voz separou o usuário em palavras (aislan tavares bl3@bol.com.br),
 // reconstruir SOMENTE o trecho depois de "para" e antes de "@"; nunca pegar assunto.
 const at=spaced.indexOf("@");
 let reconstructed="";
 if(at>=0){
   const front=spaced.slice(0,at);
   const boundaries=[...front.matchAll(/\b(?:para|destinat[aá]rio|endere[cç]o|e-mail de|email de)\b/gi)];
   const last=boundaries[boundaries.length-1];
   if(last){
     const possible=front.slice(last.index+last[0].length)
       .replace(/^(?:o|a|email|e-mail|endereco|destinatario)\s+/i,"")
       .trim();
     const parts=possible.split(/\s+/).filter(Boolean);
     if(parts.length>=1 && parts.length<=7 && parts.every(x=>/^[a-z0-9._%+-]+$/i.test(x))){
       const tail=spaced.slice(at);
       const domain=(tail.match(/^@([a-z0-9.-]+\.[a-z]{2,})/i)||[])[0];
       if(domain)reconstructed=parts.join("")+domain;
     }
   }
 }
 let email=reconstructed && /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(reconstructed)?reconstructed:"";
 if(!email&&direct.length)email=direct[0][0];
 return {email,normalized:spaced,ambiguous:direct.length>1};
}
function cleanEmailText(raw,email){
 let input=String(raw||"");
 // Remover do texto o trecho do destinatário inteiro, inclusive endereço ditado com pausas.
 const markers=/\b(?:para|ao|destinat[aá]rio)\s+/gi;
 const at=input.search(/@|\barroba\b/i);
 if(at>=0){
   const before=input.slice(0,at);
   const matches=[...before.matchAll(markers)];
   const last=matches[matches.length-1];
   if(last){
      const suffix=input.slice(at);
      const domain=(suffix.match(/^(?:@|\barroba\b)\s*[a-z0-9.\s-]+(?:\.[a-z]{2,}|\bponto\s+com\s+ponto\s+br\b)/i)||[])[0];
      if(domain)input=input.slice(0,last.index)+input.slice(at+domain.length);
   }
 }
 if(email)input=input.replace(email," ");
 return input.replace(/\s+/g," ").trim();
}
function extractInstruction(raw){
 const input=String(raw||"").trim().replace(/^(?:bia|lia|caio|nina|nexo|atlas)\s*[,;:]?\s*/i,"");
 // Só existe conteúdo quando a solicitação diz O QUE escrever.
 const m=input.match(/\b(?:avisando(?:\s+que)?|informando(?:\s+que)?|dizendo(?:\s+que)?|solicitando(?:\s+que)?|pedindo(?:\s+que)?|confirmando(?:\s+que)?|falando(?:\s+que)?|sobre|com\s+o\s+texto|com\s+a\s+mensagem|mensagem\s*[:\-]|texto\s*[:\-])\s+(.+)$/i);
 if(m)return m[1].trim().replace(/[.!?]+$/,"");
 // Não converter 'mande e-mail' em assunto, nem repetir o destinatário na mensagem.
 return "";
}
function phraseFromInstruction(instruction){
 let text=String(instruction||"").trim().replace(/[.!?]+$/,"");
 if(!text)return "";
 const rules=[
  [/^(?:confirmando|confirme|confirmar)(?:\s+que)?\b\s*/i,"Confirmo "],
  [/^(?:avisando|avise)(?:\s+que)?\b\s*/i,"Gostaria de informar que "],
  [/^(?:informando|informe)(?:\s+que)?\b\s*/i,"Informo que "],
  [/^confirmar\b\s*/i,"Confirmo "],
  [/^agradecer\b\s*/i,"Agradeço "],
  [/^informar\s+que\b\s*/i,"Informo que "],
  [/^informar\b\s*/i,"Gostaria de informar "],
  [/^avisar\s+que\b\s*/i,"Gostaria de avisar que "],
  [/^avisar\b\s*/i,"Gostaria de avisar "],
  [/^solicitar\b\s*/i,"Gostaria de solicitar "],
  [/^pedir\b\s*/i,"Gostaria de pedir "],
  [/^enviar\b\s*/i,"Gostaria de encaminhar "]
 ];
 for(const [pattern,lead] of rules)if(pattern.test(text))return lead+text.replace(pattern,"").replace(/^./,c=>c.toLowerCase());
 if(/^que\s/i.test(text))return "Gostaria de informar "+text;
 if(/^(as?|os?|essa|esse|estas|estes|nossa|nosso)\s/i.test(text)||
    /\b(est[aã]o|est[aá]|foram|ficou|forneceremos|ser[aá])\b/i.test(text))
   return "Gostaria de informar que "+text.replace(/^./,c=>c.toLowerCase());
 return text.charAt(0).toUpperCase()+text.slice(1);
}
function draftEmail({instruction="",reply=false,original="",to=""}={}){
 const purpose=String(instruction||"").trim();
 const context=String(original||"").trim();
 let subject=$("emailSubject")?.value.trim()||"";
 if(reply){
   const m=context.match(/^(?:assunto|subject)\s*:\s*(.+)$/im);
   if(!subject&&m)subject="Re: "+m[1].trim().replace(/^re:\s*/i,"");
   if(subject&&!/^re:/i.test(subject))subject="Re: "+subject;
 }else if(!subject){
   const topic=purpose.replace(/^(?:que|sobre|a respeito de)\s+/i,"").trim();
   subject=topic?topic.charAt(0).toUpperCase()+topic.slice(1,75):"Mensagem do GEPE";
 }
 let body="";
 const cleaned=purpose.replace(/^(que|a respeito de)\s+/i,"");
 if(reply&&cleaned){
  const statement=phraseFromInstruction(cleaned);
  body="Olá,\n\nObrigado pela mensagem.\n\n"+statement+(/[.!?]$/.test(statement)?"":".")+
   "\n\nFico à disposição para conversarmos sobre isso.\n\nAtenciosamente,\nAislan";
 }else if(reply){
  body="Olá,\n\nObrigado pelo contato. Recebi sua mensagem e vou verificar os pontos apresentados.\n\nFico à disposição para esclarecer qualquer dúvida.\n\nAtenciosamente,\nAislan";
 }else if(cleaned){
  let statement=phraseFromInstruction(cleaned);
  body="Olá,\n\n"+statement+( /[.!?]$/.test(statement)?"":".")+
   "\n\nFico à disposição caso seja necessário algum esclarecimento.\n\nAtenciosamente,\nAislan";
 }else{
  body="Olá,\n\nEscrevo para tratar de um assunto referente ao GEPE.\n\n[Descreva aqui o objetivo da mensagem.]\n\nAtenciosamente,\nAislan";
 }
 return {subject,body};
}
function generateEmail(){
 const instr=$("emailInstruction")?.value||"";
 const original=$("emailOriginal")?.value||"";
 const result=draftEmail({instruction:instr,original,reply:isReply,to:$("emailTo").value});
 $("emailSubject").value=result.subject;
 $("emailBody").value=result.body;
 const msg=isReply?"Sugestão de resposta pronta para revisão.":"Rascunho pronto para revisão.";
 if($("emailDictationStatus"))$("emailDictationStatus").textContent=msg+" Nenhuma mensagem foi enviada.";
 window.dispatchEvent(new CustomEvent("office:task",{detail:{agent:"recepcao",phase:"done",query:isReply?"Responder e-mail":"Escrever e-mail",answer:msg}}));
}
function emailIntent(question){
 if(!correspondenceAllowed())return null;
 const raw=String(question||"").trim(),t=normalize(raw);
 if(!/(e-?mail|gmail|correio eletronico|caixa de entrada)/.test(t))return null;
 const wantsRead=/(ler|leia|recebi|chegou|recebidos|novos|caixa de entrada|ver meus|monitor)/.test(t);
 const wantsReply=/(responda|responder|resposta|retornar e-?mail)/.test(t);
 const wantsCompose=/(escrev|redig|prepar|envi|mand|passar|respond|email|e-mail)/.test(t);
 if(wantsRead&&!wantsReply){
   window.GEPESources?.show?.("email");
   return "Ainda não tenho acesso à sua caixa de entrada neste escritório. Abri a área de conexão do e-mail para você acompanhar o estado da integração. Não vou inventar mensagens recebidas.";
 }
 if(!wantsCompose)return null;
 const parsed=parseRecipient(raw);
 if(parsed.ambiguous){
   showEmail({instruction:""});
   return "Encontrei mais de um endereço no pedido. Confira o destinatário completo no formulário antes de continuar.";
 }
 const withoutAddress=cleanEmailText(raw,parsed.email);
 const subject=(withoutAddress.match(/\bassunto\s*[:\-]?\s*(.+?)(?=\s+(?:mensagem|texto|corpo|avisando|informando|dizendo)\b|$)/i)||[])[1]?.trim()||"";
 let instruction=extractInstruction(withoutAddress);
 if(subject){
   instruction=instruction.replace(/\bassunto\s*[:\-]?\s*.+?(?=\s+(?:mensagem|texto|corpo|avisando|informando|dizendo)\b|$)/i,"").trim();
 }
 // Jamais aceitar o endereço de e-mail como assunto ou como corpo.
 if(parsed.email){
   instruction=instruction.replace(parsed.email,"").trim();
   if(/^(?:para|ao|a)\s*$/i.test(instruction))instruction="";
 }
 const reportRequested=/(relatorio|relatório|balanco|balanço|resumo do ace|relatorio do ace|dados do ace|indicadores do ace|estatisticas do ace|n[uú]meros do ace)/.test(t);
 if(!wantsReply&&reportRequested){
   const record=retrieveACEText(raw);
   if(record.error)return record.error;
   showEmail({to:parsed.email,subject:subject||"Relatório ACE • GEPE",body:record.text});
   return "Preparei o relatório do ACE. Confira o e-mail do destinatário e a mensagem antes de abrir seu aplicativo.";
 }
 showEmail({to:parsed.email,subject,instruction,reply:wantsReply});
 if(wantsReply){
   return "Abri a resposta. Cole o e-mail recebido, diga o que deseja responder e toque em “Bia, redigir mensagem”.";
 }
 if(!instruction){
   return parsed.email
     ? "Registrei o destinatário no formulário. O que você quer escrever no e-mail, Aislan?"
     : "Abri o e-mail. Informe o destinatário completo e me diga o assunto da mensagem.";
 }
 generateEmail();
 return "Preparei um rascunho para você revisar. Confira o destinatário, o assunto e o texto antes de enviar.";
}
function handleIntent(question){
 if(!correspondenceAllowed())return null;
 const wa=whatsappIntent(question);if(wa!==null)return wa;
 const email=emailIntent(question);if(email!==null)return email;
 return null;
}
function bind(){
 if(window.OfficeVoice)window.OfficeVoice.handleEmailIntent=handleIntent;
 $("emailGenerate")?.addEventListener("click",generateEmail);
 $("emailReplyQuick")?.addEventListener("click",()=>showEmail({reply:true,subject:"Re: "}));
 $("emailDraftQuick")?.addEventListener("click",()=>{window.setTimeout(()=>resetEmailFields(false),0)});
 $("waReportQuick")?.addEventListener("click",()=>{
  const data=retrieveACEText("relatório do estoque de cestas disponíveis");
  showWhatsApp({text:data.text||"",title:"Estoque atual • WhatsApp"});
  if(data.error)$("waHint").textContent=data.error;
 });
 $("waConfigQuick")?.addEventListener("click",()=>showWhatsApp({title:"Configurar meu WhatsApp"}));
 $("waClose")?.addEventListener("click",hideWhatsApp);
 $("waBackdrop")?.addEventListener("click",ev=>{if(ev.target===$("waBackdrop"))hideWhatsApp()});
 $("waSave")?.addEventListener("click",savePhone);
 $("waOpen")?.addEventListener("click",openWhatsApp);
 $("waShare")?.addEventListener("click",shareReportFile);
 window.addEventListener("keydown",e=>{if(e.key==="Escape")hideWhatsApp()});
}
window.GEPECommunications={showWhatsApp,whatsappIntent,emailIntent,showEmail,draftEmail,normalizePhone,parseRecipient,cleanEmailText,handleIntent,cancel};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",bind);else bind();
})();