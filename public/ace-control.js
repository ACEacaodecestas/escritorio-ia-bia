/* Escritório IA GEPE — Relatório original invisível na operação, visível apenas no resultado. */
(function(){
"use strict";
const $=id=>document.getElementById(id);
const ACE="https://aceacaodecestas.github.io";
const BASE=ACE+"/GEPE-controle-alimentos-/";
const pending=new Map();
const state={from:"",to:"",original:false,signed:false,file:null,working:false,signStrokes:[],currentStroke:null,ready:false,loginInFlight:null,sending:false,dateStage:"",requestedChannel:"",cancelToken:0};
const norm=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
const br=d=>d?d.slice(8,10)+"/"+d.slice(5,7)+"/"+d.slice(0,4):"";
const validDate=s=>{if(!/^20\d\d-\d\d-\d\d$/.test(String(s||"")))return false;const date=new Date(s+"T12:00:00Z");return !Number.isNaN(+date)&&date.toISOString().slice(0,10)===s};
const status=s=>{const el=$("aceOfficialStatus");if(el)el.textContent=s};
const fileStatus=s=>{const el=$("aceSignedFileStatus");if(el)el.textContent=s};
const sigStatus=s=>{const el=$("aceSignatureStatus");if(el)el.textContent=s};
function open(){
 $("aceOfficialBackdrop")?.classList.remove("hidden");document.body.classList.add("email-open");
 $("aceOfficialBackdrop")?.querySelector(".ace-official-modal")?.classList.toggle("bia-report-result",state.original);
}
function close(){$("aceOfficialBackdrop")?.classList.add("hidden");document.body.classList.remove("email-open")}
function cancelTask(){
 if(state.sending)return false;
 state.cancelToken++;
 for(const entry of pending.values()){clearTimeout(entry.timer);entry.reject(new Error("Operação cancelada"))}
 pending.clear();
 state.working=false;state.dateStage="";state.from="";state.to="";state.original=false;state.signed=false;
 state.file=null;state.signStrokes=[];state.currentStroke=null;state.requestedChannel="";
 close();
 return true;
}
const stillActive=token=>token===state.cancelToken;
function sceneTask(query,phase="working",answer=""){
 window.dispatchEvent(new CustomEvent("office:task",{detail:{agent:"recepcao",phase,query,answer}}));
}
function command(name,args={},timeout=45000,type="ace-bia-request"){
 const frame=$("aceOriginalFrame");
 if(!frame?.contentWindow)return Promise.reject(new Error("O serviço de integração ACE ainda não foi carregado."));
 return new Promise((resolve,reject)=>{
   const id="ace_"+Math.random().toString(36).slice(2,12)+"_"+Date.now();
   const timer=setTimeout(()=>{pending.delete(id);reject(new Error("O ACE não respondeu no prazo. Verifique se o sistema está disponível e a conexão do celular."))},timeout);
   pending.set(id,{resolve,reject,timer});
   frame.contentWindow.postMessage({type,id,...(type==="ace-bia-request"?{command:name}:{}),...args},ACE);
 });
}
window.addEventListener("message",event=>{
 if(event.origin!==ACE||event.source!==$("aceOriginalFrame")?.contentWindow)return;
 const d=event.data||{},entry=pending.get(d.id);
 if(d.type!=="ace-bia-response"||!entry)return;
 clearTimeout(entry.timer);pending.delete(d.id);
 if(d.result?.error){entry.reject(new Error(String(d.result.error).slice(0,290)));return}
 if(d.result?.file){
   const f=d.result.file;
   if(!(f.buffer instanceof ArrayBuffer)||f.buffer.byteLength<500||f.buffer.byteLength>12*1024*1024){entry.reject(new Error("O ACE retornou um arquivo inválido."));return}
   const type=f.mime||mimeFrom(f.name);
   state.file=new File([f.buffer],String(f.name||"Relatorio_ACE.pdf").replace(/[\\/]/g,"_"),{type});
   if(!d.result.original||!d.result.signed){state.file=null;entry.reject(new Error("O arquivo não veio do gerador oficial assinado."));return}
   fileStatus("✓ Arquivo oficial assinado: "+state.file.name+" ("+(state.file.size/1024/1024).toFixed(2)+" MB)");
 }
 entry.resolve(d.result);
});
function mimeFrom(n){
 if(/\.pdf$/i.test(n))return "application/pdf";
 if(/\.docx$/i.test(n))return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
 if(/\.xlsx$/i.test(n))return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
 return "application/octet-stream";
}
async function auth(){
 if(state.ready)return true;
 if(state.loginInFlight)return state.loginInFlight;
 state.loginInFlight=(async()=>{
   const session=await window.OfficeACE?.session?.();
   if(!session?.access_token||!session?.refresh_token)throw new Error("Aislan, entre na sua conta ACE pelo botão 🔐 ACE do escritório. Não preciso de senha aqui.");
   const frame=$("aceOriginalFrame");
   if(!frame)throw new Error("O serviço ACE está indisponível.");
   // Não depende somente do evento load, que pode ter ocorrido antes dos handlers
   // em celulares com cache. Consulta até que a ponte original responda.
   let active=false;
   for(let attempt=0;attempt<10;attempt++){
     try{await command("auth.status",{},2900);active=true;break}catch(e){
       if(attempt===9)throw new Error("A ponte do ACE não respondeu. Atualize o ACE publicado e tente novamente.");
     }
   }
   if(!active)throw new Error("A ponte do ACE não foi carregada.");
   const result=await command(null,{session:{access_token:session.access_token,refresh_token:session.refresh_token}},70000,"ace-bia-auth");
   if(!result?.connected)throw new Error("O login ACE não foi confirmado na integração.");
   state.ready=true;return true;
 })().finally(()=>{state.loginInFlight=null});
 return state.loginInFlight;
}
function makePreview(result){
 const p=result?.preview;
 if(!result?.original||!result?.generated||!p?.html||!p?.complete)throw new Error("O ACE não entregou o relatório oficial completo. Não vou mostrar uma prévia vazia.");
 const parser=new DOMParser();
 const doc=parser.parseFromString('<!doctype html><html lang="pt-BR"><body><main id="reportResult">'+p.html+'</main></body></html>',"text/html");
 doc.querySelectorAll("script,iframe,object,embed,form,canvas,meta,base,link,style,svg foreignObject").forEach(el=>el.remove());
 doc.querySelectorAll("*").forEach(el=>{
  for(const a of [...el.attributes]){
   if(/^on/i.test(a.name)||/javascript:|data:text\/html/i.test(a.value)||a.name==="srcdoc")el.removeAttribute(a.name);
  }
 });
 const clean=doc.querySelector("#reportResult");
 const content=clean?.innerHTML||"";
 const plain=clean?.textContent?.replace(/\s+/g," ").trim()||"";
 if(plain.length<60||/^(?:carregando|aguardando|preparando|gerando)/i.test(plain)){
  throw new Error("O ACE retornou uma prévia incompleta. O relatório não será considerado pronto.");
 }
 // Prévia segura e isolada, sem executar scripts, mas com acesso à validação de carregamento.
 // A folha original ajuda a manter tabelas, cores e seções como no relatório do ACE.
 const css=`html,body{margin:0!important;padding:0!important;background:#fff!important;color:#213448!important;overflow:auto!important;height:auto!important;min-height:100%!important;font:14px/1.5 Arial,sans-serif}#reportResult{display:block!important;visibility:visible!important;opacity:1!important;max-width:1200px;margin:0 auto;padding:16px;min-height:300px}#reportResult table{border-collapse:collapse;width:100%;max-width:100%}#reportResult th,#reportResult td{padding:8px 11px;border:1px solid #d6e4ec;text-align:left}#reportResult th{background:#e4f1f7;color:#14364e}#reportResult h1,#reportResult h2,#reportResult h3{color:#16465b}#reportResult img{max-width:100%;height:auto}#reportResult .report-section,#reportResult section{break-inside:avoid-page;margin:12px 0}button,input,select,textarea{display:none!important}`;
 const source='<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><base href="'+BASE+'"><link rel="stylesheet" href="'+BASE+'style.css?v=gepe-v99"><style>'+css+'</style></head><body><main id="reportResult">'+content+'</main></body></html>';
 const frame=$("aceReportPreviewFrame");
 if(!frame)throw new Error("A área de visualização do relatório não está disponível.");
 const notice=$("acePreviewLoadState");
 if(notice){notice.classList.remove("hidden");notice.textContent="Abrindo o relatório completo do ACE…";}
 let resolveReady,rejectReady;
 const ready=new Promise((resolve,reject)=>{resolveReady=resolve;rejectReady=reject});
 let settled=false;
 const deadline=setTimeout(()=>{
   if(settled)return;settled=true;
   if(notice){notice.classList.remove("hidden");notice.textContent="A prévia demorou para carregar. Não é possível assinar um relatório que não está visível."}
   rejectReady(new Error("A prévia do relatório oficial não carregou. O documento não foi concluído."));
 },13000);
 frame.onload=()=>{
  if(settled)return;
  let length=0;
  try{length=frame.contentDocument?.body?.innerText?.trim().length||0}catch{}
  settled=true;clearTimeout(deadline);
  if(length>=60){
    if(notice){notice.classList.add("hidden");notice.textContent=""}
    resolveReady(true);
  }else{
    if(notice){notice.classList.remove("hidden");notice.textContent="O ACE retornou conteúdo, mas não foi possível mostrar a prévia. Gere novamente."}
    rejectReady(new Error("O relatório do ACE não apareceu na prévia. Nenhum documento foi liberado para assinatura."));
  }
 };
 frame.onerror=()=>{if(settled)return;settled=true;clearTimeout(deadline);rejectReady(new Error("Não foi possível carregar a prévia oficial do ACE."));};
 frame.srcdoc=source;
 $("aceReportPreviewBox").classList.remove("hidden");
 $("aceReportReadyActions").classList.add("hidden");
 $("aceShareBox").classList.add("hidden");
 state.signed=false;state.file=null;
 $("aceReportConfirmedSigned").checked=false;
 state.signStrokes=[];
 initializeSignature();
 return ready;
}
function initializeSignature(){
 const canvas=$("aceBiaSignature");if(!canvas)return;
 const rect=canvas.getBoundingClientRect(),dpr=window.devicePixelRatio||1;
 if(rect.width<50)return;
 canvas.width=Math.round(rect.width*dpr);canvas.height=Math.round(rect.height*dpr);
 const ctx=canvas.getContext("2d");
 ctx.setTransform(dpr,0,0,dpr,0,0);
 ctx.strokeStyle="#11263a";ctx.lineWidth=2.3;ctx.lineCap="round";ctx.lineJoin="round";
 state.signStrokes=[];state.currentStroke=null;
 sigStatus("Assine acima e toque em Validar minha assinatura.");
}
function point(ev){
 const rect=$("aceBiaSignature").getBoundingClientRect();
 return [Math.max(0,Math.min(1,(ev.clientX-rect.left)/rect.width)),Math.max(0,Math.min(1,(ev.clientY-rect.top)/rect.height))];
}
function redraw(){
 const canvas=$("aceBiaSignature"),ctx=canvas.getContext("2d"),rect=canvas.getBoundingClientRect();
 ctx.clearRect(0,0,rect.width,rect.height);ctx.strokeStyle="#11263a";ctx.lineWidth=2.3;ctx.lineCap="round";
 for(const points of state.signStrokes.concat(state.currentStroke?[state.currentStroke]:[])){
   if(points.length<2)continue;
   ctx.beginPath();ctx.moveTo(points[0][0]*rect.width,points[0][1]*rect.height);
   for(const pair of points.slice(1))ctx.lineTo(pair[0]*rect.width,pair[1]*rect.height);
   ctx.stroke();
 }
}
function wireSign(){
 const canvas=$("aceBiaSignature");if(!canvas)return;
 canvas.addEventListener("pointerdown",ev=>{
   if(!state.original||state.signed)return;
   ev.preventDefault();canvas.setPointerCapture?.(ev.pointerId);
   state.currentStroke=[point(ev)];redraw();
 });
 canvas.addEventListener("pointermove",ev=>{
   if(!state.currentStroke)return;
   ev.preventDefault();
   const p=point(ev),last=state.currentStroke[state.currentStroke.length-1];
   if(Math.hypot(p[0]-last[0],p[1]-last[1])>=.0025)state.currentStroke.push(p);
   redraw();
 });
 const finish=ev=>{
   if(!state.currentStroke)return;
   if(state.currentStroke.length>1)state.signStrokes.push(state.currentStroke);
   state.currentStroke=null;redraw();
   try{canvas.releasePointerCapture?.(ev.pointerId)}catch{}
 };
 canvas.addEventListener("pointerup",finish);canvas.addEventListener("pointercancel",finish);
 $("aceClearSignature")?.addEventListener("click",()=>{
   state.signed=false;state.file=null;state.signStrokes=[];state.currentStroke=null;redraw();
   $("aceReportReadyActions").classList.add("hidden");$("aceShareBox").classList.add("hidden");
   sigStatus("Assinatura limpa. Assine novamente.");fileStatus("Nenhum arquivo exportado.");
 });
 $("aceValidateSignature")?.addEventListener("click",validateSignature);
}
async function validateSignature(){
 if(state.working)return "O ACE ainda está concluindo a tarefa.";
 if(!state.original)return "Aislan, primeiro gere o relatório.";
 if(!state.signStrokes.length){sigStatus("⚠️ Desenhe sua rubrica primeiro.");return "Aislan, assine no quadro primeiro."}
 state.working=true;
 try{
   sigStatus("Conferindo a assinatura com as regras do ACE...");
   const r=await command("report.sign",{strokes:state.signStrokes},25000);
   if(!r.signed)throw new Error("O ACE não validou sua assinatura.");
   state.signed=true;sigStatus("✓ Assinatura validada pelo ACE.");
   close();window.BiaExperience?.reportReady?.(state.from,state.to,{signed:true,file:state.file?.name||null});
   $("aceReportReadyActions").classList.remove("hidden");
   status("Aislan, assinatura validada! Em qual formato devo preparar o relatório: PDF, Word ou Excel?");
   sceneTask("Relatório ACE assinado","done","Assinatura conferida. Aguardando formato de exportação.");
   window.dispatchEvent(new CustomEvent("office:response",{detail:{agent:"recepcao",text:"Aislan, sua assinatura foi validada. Qual formato você prefere: PDF, Word ou Excel?",question:"assinatura"}}));
   return "Aislan, sua assinatura foi validada. Qual formato você prefere: PDF, Word ou Excel?";
 }catch(e){state.signed=false;sigStatus("⚠️ "+e.message);return "Aislan, "+e.message}
 finally{state.working=false}
}
async function prepare(from,to){
 from=from||$("aceOfficialStart")?.value;to=to||$("aceOfficialEnd")?.value;
 if(!validDate(from)||!validDate(to)||from>to)return "Aislan, confira as datas inicial e final. O período precisa estar correto.";
 if(state.working)return "Aislan, ainda estou concluindo a solicitação anterior.";
 state.working=true;const token=state.cancelToken;state.original=false;state.signed=false;state.file=null;state.from=from;state.to=to;state.dateStage="";
 window.BiaExperience?.reportWorking?.(from,to,"connecting");
 $("aceOfficialStart").value=from;$("aceOfficialEnd").value=to;
 // Não expor a tela interna do ACE: o modal abre apenas DEPOIS que o relatório fica pronto.
 close();
 sceneTask("Bia preparando relatório original do ACE de "+br(from)+" a "+br(to),"working");
 try{
   await auth();
   if(!stillActive(token))return "Pedido cancelado.";
   window.BiaExperience?.reportWorking?.(from,to,"reading");
   const r=await command("report.prepare",{from,to},85000);
   if(!stillActive(token))return "Pedido cancelado.";
   if(!r?.original||!r?.generated)throw new Error("O ACE não confirmou o relatório completo.");
   state.original=true;
   await makePreview(r);
   if(!stillActive(token))return "Pedido cancelado.";
   window.BiaExperience?.reportReady?.(from,to,{signed:false});
   status("Aislan, o relatório original de "+br(from)+" a "+br(to)+" está pronto. O que devo fazer? Confira e assine para liberar os arquivos.");
   sceneTask("Relatório original ACE "+br(from)+" a "+br(to),"done","Relatório completo para conferência e assinatura.");
   return "Aislan, relatório pronto! O que deseja fazer? Ele está aberto para sua conferência e assinatura.";
 }catch(e){
   if(!stillActive(token))return "Pedido cancelado.";
   state.original=false;status("Não consegui gerar o relatório: "+e.message);
   window.BiaExperience?.reportError?.(String(e.message||e),from,to);
   sceneTask("Falha na consulta ACE","done",e.message);
   return "Aislan, não consegui concluir o relatório original: "+e.message;
 }finally{if(stillActive(token))state.working=false}
}
async function exportSigned(format){
 if(!state.original)return "Aislan, precisamos gerar o relatório original primeiro.";
 if(!state.signed)return "Aislan, primeiro assine o relatório na tela da Bia.";
 if(!["pdf","word","excel"].includes(format))return "Escolha PDF, Word ou Excel.";
 if(state.working)return "Ainda estou gerando o arquivo, Aislan.";
 state.working=true;
 status("Bia está exportando o relatório "+format.toUpperCase()+" pelo gerador oficial do ACE...");
 sceneTask("Bia exportando relatório ACE "+format.toUpperCase(),"working");
 window.BiaExperience?.reportWorking?.(state.from,state.to,"exporting");
 try{
   const r=await command("report.export",{format},120000);
   if(!r?.original||!r?.signed||!state.file)throw new Error("O ACE não confirmou um arquivo oficial assinado.");
   $("aceShareBox").classList.remove("hidden");
   window.BiaExperience?.reportReady?.(state.from,state.to,{signed:true,file:state.file.name});
   status("Aislan, arquivo "+format.toUpperCase()+" pronto e assinado. O que devo fazer com ele? Enviar por Gmail ou compartilhar no WhatsApp?");
   sceneTask("Arquivo ACE pronto em "+format.toUpperCase(),"done","Pronto para envio, sujeito à confirmação.");
   return "Aislan, relatório assinado em "+format.toUpperCase()+" pronto. O que devo fazer: enviar pelo Gmail ou pelo WhatsApp?";
 }catch(e){status(e.message);return "Aislan, o ACE não conseguiu exportar o relatório: "+e.message}
 finally{state.working=false}
}
function loadFile(file){
 if(!file)return;
 const type=file.type||mimeFrom(file.name);
 if(!["application/pdf","application/msword","application/vnd.openxmlformats-officedocument.wordprocessingml.document","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"].includes(type)||!/\.pdf$|\.docx?$|\.xlsx$/i.test(file.name))return fileStatus("Somente arquivos PDF, Word ou Excel gerados no ACE.");
 if(file.size>8*1024*1024)return fileStatus("Arquivo maior que 8 MB.");
 state.file=new File([file],file.name,{type});
 fileStatus("Arquivo carregado. Confirme que é o relatório oficial assinado.");
 $("aceShareBox").classList.remove("hidden");
}
function assertReady(){
 if(!state.file)throw Error("Gere o relatório assinado em PDF, Word ou Excel antes de enviar.");
 if(!$("aceReportConfirmedSigned").checked)throw Error("Confirme que conferiu o arquivo assinado antes de enviar.");
}
async function asBase64(file){
 return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=()=>reject(Error("Falha ao ler o arquivo."));reader.onload=()=>resolve(String(reader.result||"").split(",")[1]||"");reader.readAsDataURL(file)});
}
async function sendGmail(){
 if(window.OfficeACE?.currentAgent?.()!=="recepcao")return "Aislan, somente Bia pode enviar o relatório por e-mail.";
 if(state.sending)return "Aislan, já estou processando o envio.";
 try{
   assertReady();
   const to=$("aceReportRecipient")?.value?.trim()||"",subject=$("aceReportSubject")?.value?.trim()||"",message=$("aceReportEmailMessage")?.value?.trim()||"";
   if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to))throw Error("Informe o endereço de e-mail completo do destinatário.");
   if(!subject||!message)throw Error("Revise o assunto e a mensagem.");
   if(!window.confirm("Confirma enviar "+state.file.name+" para "+to+" pelo Gmail?"))return "Envio cancelado, Aislan.";
   state.sending=true;status("Enviando arquivo assinado pelo Gmail...");
   const b64=await asBase64(state.file);
   const response=await fetch("/api/gmail-report",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({to,subject,message,attachment:{name:state.file.name,mime:state.file.type,base64:b64},confirm:true,confirmationText:"CONFIRMO ENVIO DO RELATORIO"})});
   const result=await response.json().catch(()=>({}));
   if(!response.ok||!result.sent)throw Error(result.error||"O Gmail não confirmou o envio.");
   status("✓ Gmail confirmou o envio do arquivo para "+to+".");
   window.OfficeTask?.complete?.("relatorio-gmail","Relatório enviado pelo Gmail e confirmado.");
   return "Aislan, enviei o relatório pelo Gmail para "+to+".";
 }catch(e){status(e.message);return "Aislan, não confirmei o envio: "+e.message}
 finally{state.sending=false}
}
async function shareWhatsApp(){
 if(window.OfficeACE?.currentAgent?.()!=="recepcao")return "O compartilhamento externo é responsabilidade da Bia.";
 try{
   assertReady();
   if(navigator.canShare?.({files:[state.file]})&&navigator.share){
     await navigator.share({files:[state.file],title:"Relatório ACE GEPE assinado",text:"Relatório oficial assinado do ACE."});
     status("Compartilhamento iniciado. Confirme o grupo APS no WhatsApp.");
     window.OfficeTask?.complete?.("relatorio-whatsapp","Compartilhamento entregue ao aplicativo; confirme o destinatário lá.");
   }else{
     const a=document.createElement("a"),url=URL.createObjectURL(state.file);
     a.href=url;a.download=state.file.name;document.body.appendChild(a);a.click();a.remove();
     setTimeout(()=>URL.revokeObjectURL(url),4000);
     status("Arquivo salvo. Abra o WhatsApp e selecione o grupo APS para enviar.");
     window.OfficeTask?.complete?.("relatorio-arquivo","Arquivo salvo; confirme o envio no WhatsApp.");
   }
 }catch(e){if(e.name!=="AbortError")status(e.message)}
}
async function navigate(page){
 try{await auth();await command("navigate",{page},20000);return "Aislan, acessei o setor "+page+" do ACE em segundo plano. Qual dado você deseja consultar?"}
 catch(e){return "Aislan, não consegui consultar esse setor: "+e.message}
}
function view(){
 if(!state.original)return "Aislan, ainda não gerei o relatório. Diga o período desejado.";
 open();const modal=$("aceOfficialBackdrop")?.querySelector(".ace-official-modal");
 modal?.classList.add("bia-report-preview-only");
 $("aceReportPreviewBox")?.scrollIntoView?.({block:"start",behavior:"smooth"});
 return "Aislan, este é o relatório completo do ACE. Pode conferir as informações.";
}
function showSignature(){
 if(!state.original)return "Aislan, primeiro preciso gerar o relatório.";
 open();
 $("aceOfficialBackdrop")?.querySelector(".ace-official-modal")?.classList.remove("bia-report-preview-only");
 $("aceReportPreviewBox")?.classList.remove("hidden");
 // O canvas precisa estar visível para medir o desenho corretamente.
 requestAnimationFrame(()=>{if(!state.signStrokes.length)initializeSignature();document.querySelector(".ace-sign-box")?.scrollIntoView?.({block:"nearest",behavior:"smooth"})});
 return "Aislan, o quadro está aberto. Desenhe sua rubrica com o dedo para validar a assinatura original do ACE.";
}
function dateFromVoice(text){
 const natural=norm(text).match(/\b(\d{1,2})\s+de\s+(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)(?:\s+de\s+(20\d{2}))?\b/);
 if(natural){
  const month={janeiro:"01",fevereiro:"02",marco:"03",abril:"04",maio:"05",junho:"06",julho:"07",agosto:"08",setembro:"09",outubro:"10",novembro:"11",dezembro:"12"}[natural[2]];
  const date=(natural[3]||new Date().getFullYear())+"-"+month+"-"+natural[1].padStart(2,"0");
  if(validDate(date))return date;
 }
 const period=window.GEPEReportFlow?.parsePeriod?.(text);
 if(period?.from&&validDate(period.from))return period.from;
 const m=String(text).match(/\b(\d{1,2})[\/\-](\d{1,2})[\/\-](20\d{2})\b/);
 if(m){const date=m[3]+"-"+m[2].padStart(2,"0")+"-"+m[1].padStart(2,"0");if(validDate(date))return date}
 return null;
}
function requestDownload(format="pdf"){
 if(!state.original)return Promise.resolve("Aislan, primeiro gere o relatório oficial.");
 if(!state.signed)return Promise.resolve(showSignature());
 return exportSigned(format).then(result=>{
  if(!state.file)return result;
  const url=URL.createObjectURL(state.file),anchor=document.createElement("a");
  anchor.href=url;anchor.download=state.file.name;document.body.appendChild(anchor);anchor.click();anchor.remove();
  setTimeout(()=>URL.revokeObjectURL(url),5000);
  window.BiaExperience?.reportReady?.(state.from,state.to,{signed:true,file:state.file.name});
  window.OfficeTask?.complete?.("relatorio-download","Relatório preparado para download no dispositivo.");
  return "Aislan, arquivo "+state.file.name+" preparado para baixar no celular.";
 });
}
async function requestSend(channel){
 if(!state.original)return "Aislan, primeiro preciso gerar o relatório original.";
 if(!state.signed)return showSignature();
 if(!state.file||!state.file.name.toLowerCase().endsWith(".pdf")){
   const result=await exportSigned("pdf");if(!state.file)return result;
 }
 open();$("aceShareBox")?.classList.remove("hidden");
 const modal=$("aceOfficialBackdrop")?.querySelector(".ace-official-modal");
 modal?.classList.add("bia-report-share-only");
 modal?.classList.remove("bia-report-preview-only");
 if(channel==="gmail"){
  $("aceReportRecipient")?.focus();
  return "Aislan, diga ou confira o e-mail do destinatário, marque a confirmação e peça para enviar.";
 }
 if(channel==="whatsapp")return "Aislan, o relatório está pronto. Confirme a assinatura e selecione o grupo APS no compartilhamento do WhatsApp.";
 return "Aislan, onde deseja enviar o relatório?";
}
async function handleIntent(text){
 if(window.OfficeACE?.currentAgent?.()!=="recepcao")return null;
 const q=norm(text);
 const reports=/\b(?:relatorio|relatorios|balanco)\b/.test(q);
 const formats=/\b(?:pdf|word|excel)\b/.test(q);
 const format=/\bword\b/.test(q)?"word":/\bexcel\b/.test(q)?"excel":"pdf";
 const send=/(?:envi|envie|mand|compartilh|encaminh)/.test(q);
 const mail=/(?:gmail|e-mail|email|correio)/.test(q);
 const whats=/(?:whatsapp|zap|grupo aps|lideres|galpao)/.test(q);
 // As datas são captadas em conversa, uma por etapa, sem abrir o sistema ou formulário.
 if(state.dateStage==="from"||state.dateStage==="to"){
  if(/^(?:cancelar|cancela|desista|deixa pra la)$/.test(q)){state.dateStage="";window.BiaExperience?.close?.();return "Certo, Aislan, deixei esse pedido de relatório de lado."}
  const date=dateFromVoice(text);
  if(state.dateStage==="from"){
    if(!date)return "Aislan, diga a data inicial completa, por exemplo 14 de novembro de 2026 ou 14/11/2026.";
    state.from=date;state.dateStage="to";window.BiaExperience?.reportPrompt?.(2,date,"");
    return "Certo, Aislan. Data inicial "+br(date)+". Agora diga a data final, ou 'mesmo dia'.";
  }
  const to=/(?:mesmo dia|igual a inicial|mesma data)/.test(q)?state.from:date;
  if(!to)return "Aislan, não identifiquei a data final. Pode repetir o dia, mês e ano?";
  state.dateStage="";
  return prepare(state.from,to);
 }
 if(state.original&&/(?:quero assinar|assinar|assine|coloque a assinatura|mostrar assinatura|rubrica|rubricar)/.test(q)&&!/(?:assinei|validar|valide)/.test(q))return showSignature();
 if(state.original&&/(?:assinei|validar assinatura|valide assinatura|validar rubrica)/.test(q))return validateSignature();
 if(state.original&&/(?:visualize|visualizar|mostre|mostrar|ver|abrir)\s+(?:o\s+)?relatorio/.test(q))return view();
 // Enviar pelo Gmail/WhatsApp tem prioridade sobre "baixar PDF".
 if(state.original&&state.signed&&send&&(mail||whats)){
   const email=window.GEPECommunications?.parseRecipient?.(text)?.email||(text.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i)||[])[0];
   if(email&&$("aceReportRecipient"))$("aceReportRecipient").value=email;
   return requestSend(mail?"gmail":"whatsapp");
 }
 if(state.original&&state.signed&&formats&&(reports||/^(?:exportar|baixar|quero|gerar|preparar)/.test(q)||/^(?:pdf|word|excel)$/.test(q)))return requestDownload(format);
 if(state.file&&/^(?:confirmo envio|confirmar envio|sim confirmo envio|pode mandar agora)$/.test(q)){
   if(!$("aceReportRecipient")?.value?.trim())return "Aislan, falta o endereço completo do destinatário.";
   if(!$("aceReportConfirmedSigned")?.checked)return "Aislan, confira o documento e marque a confirmação na tela. Depois diga 'confirmo envio'.";
   return sendGmail();
 }
 if(state.file&&send&&(reports||mail||whats||/\b(?:arquivo|documento)\b/.test(q))){
   if(mail)return requestSend("gmail");
   if(whats)return requestSend("whatsapp");
 }
 if(reports){
   const period=window.GEPEReportFlow?.parsePeriod?.(text);
   if(period?.from&&period?.to)return prepare(period.from,period.to);
   if(state.original&&!/(?:novo|gere|gerar|fazer|fa[cç]a|preciso|solicitar|quero)/.test(q)){
     window.BiaExperience?.reportReady?.(state.from,state.to,{signed:state.signed,file:state.file?.name||null});
     return "Aislan, o relatório oficial já está pronto. Deseja visualizar, assinar ou enviar?";
   }
   state.dateStage="from";state.from="";state.to="";
   window.BiaExperience?.reportPrompt?.(1,"","");
   return "Claro, Aislan. Qual é a data inicial do relatório?";
 }
 if(state.original&&send&&mail)return requestSend("gmail");
 if(state.original&&send&&whats)return requestSend("whatsapp");
 if(state.original&&state.signed&&/^(?:baixar|exportar|preparar pdf)/.test(q))return requestDownload(format);
 if(/\bace\b/.test(q)&&/(?:abrir|acessar|ir para|va para|vamos ao)/.test(q)){
   const page=/presenca/.test(q)?"presenca":/estoque/.test(q)?"estoque":/saida|perda/.test(q)?"movimentacao":/entrada/.test(q)?"entrada":/cadastro/.test(q)?"cadastros":"dashboard";
   return navigate(page);
 }
 return null;
}
function bind(){
 $("aceOfficialClose")?.addEventListener("click",close);
 $("aceOpenOfficialMain")?.addEventListener("click",()=>{handleIntent("Bia, gere o relatório oficial do ACE")});
 $("reportOriginal")?.addEventListener("click",event=>{event.stopImmediatePropagation();handleIntent("Bia, gere o relatório oficial do ACE")},{capture:true});
 $("aceOfficialGenerate")?.addEventListener("click",async()=>{const r=await prepare($("aceOfficialStart").value,$("aceOfficialEnd").value);if(!state.original)status(r)});
 $("aceValidateSignature")?.addEventListener("click",validateSignature);
 $("aceOriginalPDF")?.addEventListener("click",()=>exportSigned("pdf"));
 $("aceOriginalWord")?.addEventListener("click",()=>exportSigned("word"));
 $("aceOriginalExcel")?.addEventListener("click",()=>exportSigned("excel"));
 $("aceReportSendGmail")?.addEventListener("click",async()=>{const t=await sendGmail();window.dispatchEvent(new CustomEvent("office:response",{detail:{agent:"recepcao",text:t,question:"enviar relatório por Gmail"}}))});
 $("aceReportWhatsApp")?.addEventListener("click",shareWhatsApp);
 $("aceOfficialBackdrop")?.addEventListener("click",e=>{if(e.target===$("aceOfficialBackdrop"))close()});
 $("aceModalTalk")?.addEventListener("click",()=>{});
 $("aceModalSound")?.addEventListener("click",()=>{});
 wireSign();
 $("aceOriginalFrame")?.addEventListener("load",()=>{$("aceOriginalFrame").dataset.loaded="1"});
}
window.GEPEAceControl={handleIntent,prepare,open,view,showSignature,requestSend,requestDownload,navigate,exportSigned,validateSignature,getFile:()=>state.file,getState:()=>({...state,signStrokes:state.signStrokes.length,file:state.file?.name||null}),sendGmail,shareWhatsApp,cancelTask,isSending:()=>state.sending};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",bind);else bind();
})();