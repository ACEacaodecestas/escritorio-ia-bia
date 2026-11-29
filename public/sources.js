/* APS / Inbox — arquivos locais por sessão; sem monitoramento oculto ou envio automático. */
(function(){
"use strict";
const $=id=>document.getElementById(id);
const norm=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
let messages=[],importedAt=null,sourceFile="";
function parseWhatsAppText(text){
 const list=[];
 const lines=String(text||"").replace(/\r/g,"").split("\n");
 let current=null;
 // Exportação Android: 20/11/2026, 13:39 - Nome: Mensagem
 // Exportação iOS: [20/11/2026, 13:39:20] Nome: Mensagem
 const android=/^(?:\[)?(\d{1,2}\/\d{1,2}\/\d{2,4}),?\s+(\d{1,2}:\d{2})(?::\d{2})?(?:\])?\s*[-–]?\s*([^:]{1,100}?):\s*(.*)$/;
 for(const raw of lines){
  const line=raw.replace(/[\u200e\u200f\u202a\u202c]/g,"").trim();
  if(!line)continue;
  const m=line.match(android);
  if(m){
   current={date:m[1],time:m[2],author:m[3].trim(),text:m[4].trim()};
   if(current.author&&current.text&&current.text!=="<Mídia oculta>")list.push(current);
  }else if(current&&line.length<7000){
   current.text+="\n"+line;
  }
 }
 return list.slice(-5000);
}
function groupSummary(items=messages){
 if(!items.length)return "Nenhuma mensagem importada do grupo APS.";
 const recent=items.slice(-35);
 const speakers=new Map();
 for(const msg of recent){speakers.set(msg.author,(speakers.get(msg.author)||0)+1)}
 const top=[...speakers.entries()].sort((a,b)=>b[1]-a[1]).slice(0,4).map(([n,c])=>n+" ("+c+")").join(", ");
 const concepts=[
  ["cestas e montagem",/cest|montag|saco|distribui/i],
  ["alimentos e estoque",/alimento|estoque|arroz|feijao|farinha|leite|acucar|óleo|oleo/i],
  ["prazos e escalas",/amanha|amanhã|hora|dia|horario|horário|escala|reuniao|reunião|sábado|sabado/i],
  ["doações e recebimentos",/doac|doaç|entrega|receb|contribui/i],
  ["pendências e avisos",/penden|urgente|falta|problema|atenç|atenc|confirm/i]
 ];
 const topics=concepts.map(([label,re])=>({label,count:recent.filter(m=>re.test(m.text)).length})).filter(x=>x.count).sort((a,b)=>b.count-a.count).slice(0,4);
 const last=recent.slice(-4).map(m=>m.date+" "+m.time+" • "+m.author+": "+m.text.replace(/\s+/g," ").slice(0,180));
 return "Resumo de "+recent.length+" mensagens recentes (de "+items.length+" importadas).\n"+
  "Última mensagem: "+items[items.length-1].date+" às "+items[items.length-1].time+".\n"+
  "Participantes mais ativos: "+(top||"não identificados")+".\n"+
  "Temas encontrados: "+(topics.map(x=>x.label+" ("+x.count+")").join(", ")||"conversa geral")+".\n\n"+
  "Mensagens mais recentes:\n"+last.join("\n");
}
function displaySummary(){
 const el=$("apsSummary");if(!el)return;
 el.textContent=groupSummary();
 $("apsUpdated").textContent=messages.length
  ?"Importado em "+importedAt.toLocaleString("pt-BR")+" • "+messages.length+" mensagens • "+sourceFile
  :"Nenhuma conversa importada.";
}
function show(tab="aps"){
 $("sourcesBackdrop")?.classList.remove("hidden");
 document.body.classList.add("email-open");
 selectTab(tab);
 if(tab==="email")refreshGmail();
 else window.dispatchEvent(new CustomEvent("office:task",{detail:{agent:"recepcao",phase:"done",query:"WhatsApp • Grupo APS",answer:"Resumo baseado na última conversa TXT importada."}}));
}
function close(){
 $("sourcesBackdrop")?.classList.add("hidden");
 document.body.classList.remove("email-open");
}
function selectTab(which){
 const aps=which!=="email";
 $("sourceAPSSection")?.classList.toggle("hidden",!aps);
 $("sourceEmailSection")?.classList.toggle("hidden",aps);
 $("sourcesAPSTab")?.classList.toggle("active",aps);
 $("sourcesEmailTab")?.classList.toggle("active",!aps);
}
async function importChat(file){
 if(!file)return;
 if(file.size>10*1024*1024){$("apsUpdated").textContent="Arquivo maior que 10 MB. Exporte sem mídia.";return}
 try{
  const txt=await file.text();
  const parsed=parseWhatsAppText(txt);
  if(!parsed.length){
   $("apsUpdated").textContent="Não reconheci o formato das mensagens. Exporte a conversa TXT sem mídia do WhatsApp.";
   return;
  }
  messages=parsed;sourceFile=file.name;importedAt=new Date();displaySummary();
  window.dispatchEvent(new CustomEvent("office:task",{detail:{agent:"recepcao",phase:"done",query:"Grupo APS — Importar conversa",answer:messages.length+" mensagens importadas e resumidas localmente."}}));
 }catch(e){$("apsUpdated").textContent="Falha ao ler TXT: "+String(e.message||e)}
}
function instructionText(input){
 const raw=String(input||"").trim();
 const m=raw.match(/(?:avisando(?:\s+que)?|avise(?:\s+que)?|informando(?:\s+que)?|informe(?:\s+que)?|dizendo(?:\s+que)?|pedindo(?:\s+que)?|confirmando(?:\s+que)?|confirme(?:\s+que)?|fale(?:\s+que)?|diga(?:\s+que)?|escreva(?:\s+que)?|responda(?:\s+que)?|mande(?:\s+que)?)\s+(.+)$/i);
 return (m?m[1]:raw).replace(/[.!?]+$/,"").trim();
}
function draftReply(instruction){
 const txt=instructionText(instruction).replace(/^(?:que|para dizer que|de que)\s+/i,"");
 if(!txt)return "";
 const normalized=/^(?:vou|vamos|nossa equipe|pessoal|bom dia|boa tarde|boa noite|confirmo|agradeço|obrigado)/i.test(txt)
  ?txt:txt.charAt(0).toLowerCase()+txt.slice(1);
 const pre=/^(?:bom dia|boa tarde|boa noite|pessoal)/i.test(normalized)?"":"Pessoal, ";
 const start=pre&&!(normalized.slice(0,3)===normalized.slice(0,3).toUpperCase())?normalized.charAt(0).toLowerCase()+normalized.slice(1):normalized;
 return pre+start+( /[.!?]$/.test(normalized)?"":".");
}
function draftFromUI(){
 const input=$("apsInstruction")?.value||"";
 const msg=draftReply(input);
 if(!msg){$("apsReply").value="Diga o que deseja responder; não vou inventar informações em nome da equipe.";return}
 $("apsReply").value=msg;
 window.dispatchEvent(new CustomEvent("office:task",{detail:{agent:"recepcao",phase:"done",query:"Responder no grupo APS",answer:"Resposta preparada para revisão; nenhuma mensagem enviada."}}));
}
function groupAnswer(question){
 const q=norm(question), t=String(question||"");
 if(/(?:responda|responder|escreva|manda|mande|envie|fale)\b/.test(q)){
   show("aps");
   const instr=instructionText(t);
   const payload=instr.replace(/^(?:no|ao|para o|para)\s+grupo\s+(?:aps\s+)?(?:l[ií]deres\s+galp[aã]o\s+de\s+alimentos)?/i,"").trim();
   if(payload&&payload!==t){
     $("apsInstruction").value=payload;
     const reply=draftReply(payload);
     if(reply)$("apsReply").value=reply;
   }
   return messages.length
    ?"Abri o grupo APS com "+messages.length+" mensagens importadas. Prepare a resposta no painel, revise e copie para o WhatsApp. Não envio automaticamente."
    :"Ainda não recebi as mensagens do grupo APS. Exporte o chat sem mídia e importe o TXT. Já abri o espaço para redigir sua resposta.";
 }
 if(!messages.length){
   show("aps");return "Ainda não tenho as mensagens do grupo APS. Exporte a conversa sem mídia no WhatsApp e importe o arquivo TXT aqui. O acompanhamento não é automático.";
 }
 if(/quem (disse|falou|enviou)|quem comentou/.test(q)){
  const qWords=q.replace(/quem|disse|falou|enviou|comentou|sobre|no|grupo|aps|lidere?s?|galpao|alimentos|o|a|de|do|da|que/g," ").split(/\s+/).filter(w=>w.length>3);
  const found=messages.filter(m=>qWords.some(w=>norm(m.text).includes(w))).slice(-8);
  return found.length?"Encontrei mensagens relacionadas de "+[...new Set(found.map(m=>m.author))].join(", ")+". A mais recente foi: "+found[found.length-1].text.slice(0,240):"Não encontrei essa informação nas mensagens importadas.";
 }
 const summary=groupSummary();
 return "Aislan, este é o resumo da última conversa importada. Não tenho atualizações em tempo real:\n"+summary;
}

let gmailCache=null,gmailCheck=null,gmailPending=null;
const gmailSetup="https://hatchable.com/console/projects/escritorio-ia-ace";
function formatGmailTime(msg){
 const date=msg?.receivedAt?new Date(msg.receivedAt):new Date(msg.date||"");
 return Number.isNaN(date.getTime())?"Data não informada":
   date.toLocaleString("pt-BR",{timeZone:"America/Fortaleza",day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"});
}
function emailAddress(from){
 const value=String(from||"");
 return (value.match(/<([^<>@\s]+@[^<>@\s]+)>/)||value.match(/([^\s<>@]+@[^\s<>@]+)/)||[])[1]||"";
}
function renderGmailMessages(){
 const el=$("gmailMessages");if(!el)return;
 el.replaceChildren();
 if(!gmailCache){el.textContent="Não há mensagens disponíveis nesta sessão.";return}
 if(!gmailCache.messages.length){el.textContent="Nenhuma mensagem na caixa de entrada.";return}
 for(const m of gmailCache.messages){
  const item=document.createElement("article");item.className="gmail-entry";
  const title=document.createElement("strong");title.textContent=(m.unread?"● ":"")+m.subject;item.appendChild(title);
  const meta=document.createElement("small");meta.textContent="De: "+(m.from||"Não informado")+"\nPara: "+(m.to||"Não informado")+"\nRecebido: "+formatGmailTime(m);
  item.appendChild(meta);
  const snippet=document.createElement("p");snippet.textContent=m.snippet||"Prévia indisponível";item.appendChild(snippet);
  const reply=document.createElement("button");reply.type="button";reply.className="button-secondary";reply.textContent="↩️ Preparar resposta";
  reply.addEventListener("click",()=>{
    const to=emailAddress(m.from);if(!to){$("gmailConnectionStatus").textContent="Não identifiquei o endereço do remetente; abra o Gmail para conferir.";return}
    window.GEPECommunications?.showEmail?.({to,subject:"Re: "+String(m.subject||"").replace(/^re:\s*/i,""),reply:true});
    if($("emailOriginal"))$("emailOriginal").value="De: "+m.from+"\nAssunto: "+m.subject+"\nTrecho: "+(m.snippet||"");
  });
  item.appendChild(reply);el.appendChild(item);
 }
}
async function refreshGmail({quiet=false}={}){
 if(gmailPending)return gmailPending;
 const status=$("gmailConnectionStatus");
 if(status&&!quiet)status.textContent="Consultando a caixa Gmail com autorização...";
 gmailPending=(async()=>{
  try{
   const response=await fetch("/api/gmail-inbox",{credentials:"same-origin",cache:"no-store"});
   const json=await response.json();
   if(!response.ok||!json.connected||!Array.isArray(json.messages))throw new Error(json.error||"Conexão não disponível.");
   gmailCache=json;gmailCheck=new Date();
   if(status)status.textContent="✓ Gmail conectado. "+json.total+" e-mail(s) recentes na caixa de entrada.";
   if($("gmailCheckedAt"))$("gmailCheckedAt").textContent="Última consulta: "+gmailCheck.toLocaleString("pt-BR")+". Atualiza enquanto o escritório estiver aberto.";
   renderGmailMessages();
   window.dispatchEvent(new CustomEvent("office:task",{detail:{agent:"recepcao",phase:"done",query:"Gmail • Caixa de entrada",answer:json.total+" mensagens conferidas, sem alterações ou envio."}}));
   return json;
  }catch(error){
   const msg=String(error.message||"Falha na consulta");
   if(status)status.textContent="Gmail não disponível: "+msg;
   if(!quiet&&$("gmailCheckedAt"))$("gmailCheckedAt").textContent="Não foi possível atualizar agora. Revise o Setup do Hatchable.";
   return {connected:false,error:msg,messages:[]};
  }finally{gmailPending=null}
 })();
 return gmailPending;
}
async function answerGmail(question){
 const q=norm(question);
 const period=/\b(?:hoje|atual|corrente|nesta data|deste dia)\b/.test(q)?"today":/\bontem\b/.test(q)?"yesterday":"";
 const unread=/nao lid[oa]s?|por ler/.test(q);
 const params=new URLSearchParams({period,unread:unread?"1":"0"});
 const response=await fetch("/api/gmail-inbox?"+params,{credentials:"same-origin",cache:"no-store"});
 const result=await response.json().catch(()=>({}));
 if(!response.ok||!result.connected)return result.error||"Não consegui consultar a caixa de entrada do Gmail agora.";
 const when=result.day?" em "+result.day.split("-").reverse().join("/"):"";
 const scope=unread?" não lidas":"";
 if(!result.total)return "Não encontrei mensagens"+scope+" na caixa de entrada"+when+".";
 const summary=result.messages.slice(0,5).map(m=>formatGmailTime(m)+" · "+m.from+" — "+m.subject).join("\n");
 return "Gmail · Caixa de entrada"+when+"\n"+(result.hasMore?"Pelo menos ":"")+result.total+" mensagem(ns)"+scope+".\n"+summary+(result.total>5?"\nMostrando as cinco mais recentes.":"");
}
function wantsGmailRead(query){
 const t=norm(query);
 return /(?:gmail|e-?mails?|caixa de entrada|correspond[eê]ncia)/.test(t) &&
  /(?:cheg|receb|nov|mensagens|quais|quantos|ultim|últim|resum|notific|ler|leia|ver|mostra|consult|acompanha|monitora|tem|hoje|quem|inbox)/.test(t) &&
  !/(?:escrev|redig|prepar|enviar|mandar|responder|responda)/.test(t);
}

async function handleIntent(question){
 if(wantsGmailRead(question)){show("email");return await answerGmail(question)}
 const q=norm(question);
 if(!/(grupo|aps|galpao|galp[aã]o)/.test(q))return null;
 if(/(?:grupo de agentes|grupo de setores)/.test(q))return null;
 return groupAnswer(question);
}
async function copyReply(){
 const msg=$("apsReply")?.value?.trim();
 if(!msg)return;
 try{await navigator.clipboard.writeText(msg);$("apsUpdated").textContent="Resposta copiada. Abra o grupo APS no WhatsApp e cole."}
 catch{$("apsReply").select();$("apsUpdated").textContent="Selecione e copie o texto para o WhatsApp."}
}
function bind(){
 $("sourceEmailQuick")?.addEventListener("click",()=>show("email"));
 $("sourceAPSQuick")?.addEventListener("click",()=>show("aps"));
 $("sourcesEmailTab")?.addEventListener("click",()=>selectTab("email"));
 $("sourcesAPSTab")?.addEventListener("click",()=>selectTab("aps"));
 $("sourcesClose")?.addEventListener("click",close);
 $("sourcesBackdrop")?.addEventListener("click",ev=>{if(ev.target===$("sourcesBackdrop"))close()});
 $("sourcesOpenGmail")?.addEventListener("click",()=>window.open("https://mail.google.com/mail/u/0/#inbox","_blank","noopener,noreferrer"));
 $("gmailRefresh")?.addEventListener("click",()=>refreshGmail());
 window.setInterval(()=>{if(!document.hidden&&gmailCheck&&Date.now()-gmailCheck.getTime()>90000)refreshGmail({quiet:true})},90000);
 $("apsFile")?.addEventListener("change",ev=>importChat(ev.target.files?.[0]));
 $("apsDraft")?.addEventListener("click",draftFromUI);
 $("apsCopy")?.addEventListener("click",copyReply);
 $("apsOpenWhatsApp")?.addEventListener("click",()=>window.open("https://web.whatsapp.com/","_blank","noopener,noreferrer"));
 window.addEventListener("keydown",e=>{if(e.key==="Escape")close()});
}
window.GEPESources={show,handleIntent,refreshGmail,answerGmail,parseWhatsAppText,groupSummary,draftReply,stats:()=>({importedAt:importedAt?.toISOString()||null,count:messages.length,sourceFile})};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",bind);else bind();
})();