(function(){
"use strict";
const norm=q=>String(q||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
const mail=/\b(?:g[\s-]?mail|e[\s-]?mails?|correio eletronico|caixa de entrada|correspondencias?)\b/;
const whats=/\b(?:what[sz]?\s*(?:s?app?|zap)|wats?ap+p?|zap|grupo aps)\b/;
const send=/\b(?:envi\w*|mand\w*|encaminh\w*|compartilh\w*|pass[ae]r?)\b/;
const report=/\b(?:relatorios?|balanco|documento|arquivo|pdf)\b/;
const compose=/^(?:.*?\b)?(?:escrev\w*|redij\w*|redig\w*|prepare?|respond\w*|respon[ds]a|envie|enviar|mande|mandar|passe|passar|faca|fazer)\s+(?:(?:um|uma|o|a|esse|este|novo|nova|outro|meu|pelo|por|ao)\s+)*(?:e[\s-]?mail|gmail|correspondencia)/;
const inbox=/\b(?:verifi\w*|conf[ie]\w*|consult\w*|leia|ler|cheg\w*|receb\w*|hoje|ontem|data atual|caixa de entrada|nao lidos?|quais|quantos|mostr\w*|vej[ao]|ver|resum\w*|recentes?|ultimos?)\b/;
let delivery=null,lastChannel="",latestReport="",pendingQuestion="";
function reset(){delivery=null;lastChannel="";pendingQuestion="";}
window.addEventListener("office:activity-closed",reset);
window.addEventListener("office:activity-completed",reset);
function reportType(){
 const official=window.GEPEAceControl?.getState()?.original, regular=window.GEPEReportFlow?.getState()?.report;
 if(regular&&(!official||latestReport==="regular"))return "regular";
 return official?"official":null;
}
function classify(raw){
 const q=norm(raw),stage=window.GEPEMailFlow?.getState()?.stage;
 if(stage&&stage!=="idle")return "draft";
 if(window.BiaTestGroup?.hasDraft()&&window.BiaTestGroup.isSendCommand(raw))return "waDraft";
 if(/\b(?:grupo\s+)?teste\s+i\.?\s*a\b/.test(q)&&!mail.test(q)&&!/\bresum\w*\b/.test(q)&&/\b(?:mensage\w*|texto|deix\w*|diz\w*|dig[ao]|aviso|escrev\w*|redij\w*|redig\w*|elabor\w*|prepar\w*|crie|criar|envi\w*|mand\w*|encaminh\w*)\b/.test(q))return "waDraft";
 if(window.BiaTestGroup?.hasDraft?.()&&/\b(?:deixe|deixa|troque|troca|ajuste|altere|mude|coloque|so|somente|apenas)\b/.test(q)&&/\b(?:texto|mensagem|rascunho|escrit[oa]|diga|oi)\b/.test(q)&&!mail.test(q))return "waDraft";
 if(window.BiaTestGroup?.needsDetails?.()&&!mail.test(q)&&!/\bresum\w*\b/.test(q))return "waDraft";
 if(!mail.test(q)&&/\bgrupo\b/.test(q)&&/\b(?:envi\w*|mand\w*|encaminh\w*|mensage\w*|texto)\b/.test(q)&&/\b(?:what+s?\s*a+p+|zap)\b/.test(q))return "waDraft";
 if(delivery)return "delivery";
 if(window.BiaTestGroup?.isSendCommand(raw))return "waDraft";
 const read=mail.test(q)&&!compose.test(q)&&inbox.test(q);
 if(read||lastChannel==="ambiguous"&&/^(?:por |pelo |no )?(?:gmail|e-mail|email)[.!?]*$/.test(q))return "inbox";
 if(/^mensagens?(?: (?:de |da |do )?(?:hoje|ontem|data atual))?[?!. ]*$/.test(q)||/^(?:veja|verifique|leia|mostre|consulte) (?:as |minhas |as minhas )?mensagens?(?: (?:de |da )?(?:hoje|ontem|data atual))?[?!. ]*$/.test(q))return "ambiguous";
 if((send.test(q)||/^(?:por |pelo )?(gmail|e-mail|email|whatsapp|zap)[.!?]*$/.test(q))&&reportType()&&(report.test(q)||/^(?:(?:pode|quero) )?(?:enviar|envie|mande|mandar|encaminhar|compartilhar)(?: agora)?[.!?]*$/.test(q)||/^(?:por |pelo )?(gmail|e-mail|email|whatsapp|zap)[.!?]*$/.test(q)))return "delivery";

 if(report.test(q)&&send.test(q)&&!compose.test(q))return "ace";
 if((/\b(?:grupo\s+)?teste ia\b/.test(q)||/\bresum\w*\b.*\b(?:do|desse) grupo[.!?]*$/.test(q))&&!mail.test(q)&&!send.test(q))return "waTest";
 if(whats.test(q))return "whatsapp";
 if(mail.test(q))return compose.test(q)?"draft":"mail";
 if(/^(?:e |so |apenas )?(?:de |os de )?(?:hoje|ontem|na data atual|nao lidos)[?!. ]*$/.test(q)&&lastChannel==="inbox")return "inbox";
 const official=window.GEPEAceControl?.getState(),regular=window.GEPEReportFlow?.getState();
 if(official?.dateStage||regular?.awaitDates||report.test(q)||/\b(?:ace|gepe|estoque|saldo|inventario|entradas?|saidas?|perdas?|retiradas?|cestas?|alimentos?|presenca|doacoes|sacos?|destinos?|assinar|assinatura|rubrica|excel|word|movimentacoes|voluntarios?|auditoria|ajustes?)\b/.test(q)||lastChannel==="ace"&&/^(?:e |so |apenas )?(?:em|no|na|de|para|hoje|ontem)\b/.test(q))return "ace";
 if(/\b(?:quant[oa]s?|total|temos|restam?)\b/.test(q)&&window.AceQuery?.category?.(raw))return "ace";
 return "general";
}
function hideReports(){for(const id of ["reportBackdrop","aceOfficialBackdrop"])document.getElementById(id)?.classList.add("hidden");document.body.classList.remove("email-open");}
async function deliver(raw){
 const q=norm(raw),type=delivery?.type||reportType();
 if(!type){delivery=null;return "Qual relatório você quer preparar para envio?";}
 if(!delivery){delivery={type,stage:"channel"};hideReports();}
 if(delivery.stage==="recipient"){
   if(!q)return "Para quem devo preparar o relatório no WhatsApp?";
   delivery=null;return "Destinatário indicado: "+raw+". A integração com o WhatsApp está pendente. O relatório continua disponível no escritório e o envio não foi realizado.";
 }
 if(whats.test(q)){delivery.stage="recipient";return "Para quem devo preparar o relatório no WhatsApp? Diga o nome, o grupo ou o número com DDD.";}
 if(!mail.test(q))return "Como deseja enviar o relatório: por e-mail ou pelo WhatsApp?";
 const session=delivery;
 let file;
 if(type==="official"){
   const ace=window.GEPEAceControl;
   if(!ace.getState().signed){delivery=null;return ace.showSignature();}
   file=ace.getFile();
   if(!file||!file.name.toLowerCase().endsWith(".pdf")){const msg=await ace.exportSigned("pdf");file=ace.getFile();if(!file||!file.name.toLowerCase().endsWith(".pdf"))return msg;}
 }else{
   const data=window.GEPEReportFlow.buildFile("pdf");file=new File([data.blob],data.name,{type:data.mime});
 }
 if(delivery!==session)return "O pedido de envio foi interrompido.";
 delivery=null;hideReports();return window.GEPEMailFlow.startReport(file);
}
function title(route,q){
 if(route==="delivery")return delivery?.stage==="recipient"||whats.test(norm(q))?"WhatsApp":mail.test(norm(q))?"Gmail":"Envio do relatório";
 return ({inbox:"Gmail",draft:"Gmail",mail:"Gmail",whatsapp:"WhatsApp",waTest:"WhatsApp",waDraft:"WhatsApp",ace:"Sistema ACE",ambiguous:"Mensagens",general:"Atendimento"})[route];
}
window.BiaRouter={classify,title,deliver,inboxQuestion:q=>pendingQuestion&&/^(?:por |pelo |no )?(?:gmail|e-mail|email)[.!?]*$/i.test(q)?pendingQuestion:q,remember:(r,q)=>{if(r==="ambiguous")pendingQuestion=q;else if(lastChannel!=="ambiguous")pendingQuestion="";lastChannel=r},reportReady:type=>{latestReport=type}};
})();