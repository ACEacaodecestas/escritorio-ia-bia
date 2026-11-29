/* Relatório gerencial ACE por período, com dados da sessão autenticada, sem forjar assinatura. */
(function(){
"use strict";
const $=id=>document.getElementById(id),normalize=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const ACE_URL="https://aceacaodecestas.github.io/GEPE-controle-alimentos-/";
const state={from:"",to:"",category:"all",report:null,awaitDates:false,sending:false};
const LABELS={entries:"Entradas de alimentos",outputs:"Saídas de alimentos",losses:"Perdas de alimentos",withdrawals:"Cestas retiradas",foodStock:"Estoque de alimentos",basketStock:"Estoque atual de cestas",attendance:"Equipe presente",movementAudits:"Correções auditadas",stockAdjustments:"Ajustes de alimentos",basketAdjustments:"Ajustes de cestas"};
const nameMap=(arr=[])=>new Map(arr.map(r=>[String(r.id),String(r.nome||"Sem nome")]));
const count=(arr,field)=>arr.reduce((n,r)=>n+(Number(r[field])||0),0);
const br=d=>d?d.slice(8,10)+"/"+d.slice(5,7)+"/"+d.slice(0,4):"";
const today=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"America/Fortaleza",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const validDate=s=>{const d=new Date(s+"T12:00:00Z");return /^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(+d)&&d.toISOString().slice(0,10)===s&&Number(s.slice(0,4))>=2025};
const dateIso=s=>{
 const m=String(s).match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
 return m?m[3]+"-"+m[2].padStart(2,"0")+"-"+m[1].padStart(2,"0"):s;
};
function parsePeriod(text){
 const parsed=window.AceQuery?.periodFrom?.(text);
 if(parsed?.explicit&&parsed.valid)return {from:parsed.from,to:parsed.to};
 const t=normalize(text);
 const iso=[...t.matchAll(/\b20\d{2}-\d{2}-\d{2}\b/g)].map(x=>x[0]);
 const brDates=[...t.matchAll(/\b\d{1,2}[\/\-]\d{1,2}[\/\-]20\d{2}\b/g)].map(x=>dateIso(x[0]));
 const dates=brDates.length?brDates:iso;
 if(dates.length>=1)return {from:dates[0],to:dates[1]||dates[0]};
 const months={janeiro:1,fevereiro:2,marco:3,abril:4,maio:5,junho:6,julho:7,agosto:8,setembro:9,outubro:10,novembro:11,dezembro:12};
 const m=t.match(/(?:de|do dia|entre)\s+(\d{1,2})\s+(?:ate|a|e)\s+(\d{1,2})\s+de\s+(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)(?:\s+de\s+(\d{4}))?/);
 if(m){
  const year=m[4]||today().slice(0,4),month=String(months[m[3]]).padStart(2,"0");
  return {from:year+"-"+month+"-"+m[1].padStart(2,"0"),to:year+"-"+month+"-"+m[2].padStart(2,"0")};
 }
 if(/\bhoje\b/.test(t))return {from:today(),to:today()};
 if(/\bontem\b/.test(t)){const d=new Date(today()+"T12:00:00Z");d.setUTCDate(d.getUTCDate()-1);const x=d.toISOString().slice(0,10);return {from:x,to:x}}
 const last=t.match(/(?:ultim[oa]s?)\s+(\d{1,3})\s+dias?/);
 if(last){const n=Math.min(366,Number(last[1]));const d=new Date(today()+"T12:00:00Z");d.setUTCDate(d.getUTCDate()-(n-1));return {from:d.toISOString().slice(0,10),to:today()}}
 if(/\b(?:este|nesse|neste)\s+m[eê]s\b/.test(t)){return {from:today().slice(0,8)+"01",to:today()}}
 return null;
}
function show(){
 $("reportBackdrop")?.classList.remove("hidden");document.body.classList.add("email-open");
 if(state.from)$("reportFrom").value=state.from;
 if(state.to)$("reportTo").value=state.to;
 $("reportCategory").value=state.category;
}
function close(){$("reportBackdrop")?.classList.add("hidden");document.body.classList.remove("email-open")}
function cancel(){if(state.sending)return false;state.awaitDates=false;state.from="";state.to="";state.report=null;close();return true}
function getData(){
 const ace=window.OfficeACE;
 if(!ace?.connected?.())throw new Error("Conecte o ACE com sua conta para consultar o período.");
 const snapshot=ace.records?.();
 if(!snapshot?.data)throw new Error("O ACE ainda não foi sincronizado. Toque em 🔐 ACE e atualize os registros.");
 return snapshot;
}
function prepare(from=state.from,to=state.to,category=state.category){
 from=dateIso(from);to=dateIso(to);
 if(!validDate(from)||!validDate(to)||from>to)throw new Error("Confira o dia, o mês e especialmente o ANO. Não gere 2016 quando pediu 2026. Datas devem ser de 2025 em diante.");
 const {data,coverage,errors}=getData();
 if(category==="foodStock"){
  const stock=window.AceQuery?.stockRows?.({to,explicit:true});
  if(!stock||stock.error)throw new Error(stock?.error||"Não consegui consultar o estoque de alimentos no ACE.");
  const rows=stock.rows.map(item=>({type:"Estoque de alimentos",date:to,label:item.label,detail:"Saldo acumulado até "+br(to),quantity:item.qty,unit:item.unit||"unidade"}));
  return {from,to,category,selected:{foodStock:{total:stock.total,records:rows.length}},rows,missing:[],latest:null,createdAt:new Date().toISOString(),official:false,sourceErrors:0};
 }
 if(category==="basketStock"){
   if(!coverage.stocks)throw new Error("Não consegui consultar o estoque de cestas no ACE.");
   const entries=(data.stocks||[]).filter(row=>!row.oculto_historico);
   const rows=entries.map(item=>({type:LABELS.basketStock,date:today(),label:String(item.cesta_nome||"Cesta"),detail:String(item.destino||"Destino não informado"),quantity:Number(item.quantidade_disponivel)||0}));
   const total=rows.reduce((n,r)=>n+r.quantity,0);
   return {from,to,category,selected:{basketStock:{total,records:rows.length}},rows,missing:[],latest:total,createdAt:new Date().toISOString(),official:false,sourceErrors:0,note:"O estoque de cestas é um saldo atual, não um saldo histórico do período."};
 }
 const foods=nameMap(data.foods),origins=nameMap(data.origins);
 const coreCategories=["entries","outputs","losses","withdrawals"];
 const supplementalCategories=["attendance","movementAudits","stockAdjustments","basketAdjustments"];
 if(category!=="all"&&!LABELS[category])throw new Error("Categoria inválida.");
 const categories=category==="all"?coreCategories:coreCategories.includes(category)?[category]:[];
 const selected={},rows=[],missing=[];
 for(const key of categories){
  if(!coverage[key]){selected[key]=null;missing.push(LABELS[key]);continue}
  const dateKey={entries:"data_entrada",outputs:"data_saida",losses:"data_perda",withdrawals:"data_retirada"}[key];
  const qtyKey=key==="withdrawals"?"quantidade": "quantidade";
  const items=(data[key]||[]).filter(r=>{
   const when=String(r[dateKey]||"").slice(0,10);return when>=from&&when<=to
  });
  selected[key]={total:count(items,qtyKey),records:items.length};
  for(const item of items){
   const label=key==="withdrawals"?String(item.cesta_nome||"Cesta"):
     String(foods.get(String(item.alimento_id))||"Alimento não identificado");
   const detail=key==="entries"?String(origins.get(String(item.origem_id))||"Origem não informada"):
     key==="withdrawals"?String(item.destino||"Destino não informado"):
     key==="losses"?String(item.motivo||"Motivo não disponível"):"Saída registrada";
   rows.push({type:LABELS[key],date:String(item[dateKey]).slice(0,10),label,detail,quantity:Number(item[qtyKey])||0});
  }
 }
 // Seções que também aparecem no relatório completo exibido pelo ACE.
 // Nenhum número é estimado: módulos sem autorização ficam explicitamente indisponíveis.
 const extras=category==="all"?supplementalCategories:supplementalCategories.includes(category)?[category]:[];
 const names=nameMap(data.people||[]);
 const appendExtra=(key,item)=>{
   const when=String((key==="attendance"?item.data:key==="movementAudits"?(item.data_edicao||item.editado_em):key==="stockAdjustments"?item.data:(item.data_ajuste||item.created_at))||"").slice(0,10);
   if(when<from||when>to)return false;
   if(key==="attendance"&&!(item.present===true||item.present===1||item.present==="true"||item.present==="1"))return false;
   let label="",detail="",quantity=1;
   if(key==="attendance"){label=String(names.get(String(item.pessoa_id))||"Pessoa sem identificação");detail="Presença registrada";}
   if(key==="movementAudits"){label=String(item.tipo_original||"Correção");detail=String(item.motivo_edicao||item.tipo_novo||"Correção auditada");}
   if(key==="stockAdjustments"){label=String(foods.get(String(item.alimento_id))||"Alimento não identificado");detail="Ajuste de inventário";quantity=Number(item.quantidade)||0;}
   if(key==="basketAdjustments"){label=String(item.tipo||"Ajuste");detail=String(item.motivo||item.observacao||"Ajuste de cestas");quantity=Number(item.quantidade)||0;}
   rows.push({type:LABELS[key],date:when,label,detail,quantity});return true;
 };
 for(const key of extras){
   if(!coverage[key]||(key==="attendance"&&!coverage.people)){
     selected[key]=null;missing.push(LABELS[key]);continue;
   }
   let total=0,records=0;
   for(const item of data[key]||[]){if(appendExtra(key,item)){total+=key==="stockAdjustments"||key==="basketAdjustments"?(Number(item.quantidade)||0):1;records++}}
   selected[key]={total,records};
 }
 rows.sort((a,b)=>a.date.localeCompare(b.date)||a.type.localeCompare(b.type));
 const latest=coverage.stocks?(data.stocks||[]).filter(r=>!r.oculto_historico).reduce((n,r)=>n+(Number(r.quantidade_disponivel)||0),0):null;
 return {from,to,category,selected,rows,missing,latest,createdAt:new Date().toISOString(),official:false,sourceErrors:(errors||[]).length};
}
function reportText(report){
 const head="ACE • GEPE — RELATÓRIO GERENCIAL\nPeríodo: "+br(report.from)+" a "+br(report.to)+
 "\nGerado em: "+new Date(report.createdAt).toLocaleString("pt-BR")+"\n"+
 "Fonte: dados sincronizados do ACE autenticado\n"+
 "Documento gerencial não assinado; para o relatório com rubrica e formato original, solicite a versão oficial do ACE.\n";
 const summary=Object.entries(report.selected).map(([key,val])=>LABELS[key]+": "+(val?"Total "+val.total+" | "+val.records+" registros":"DADOS NÃO DISPONÍVEIS")).join("\n");
 const rows=report.rows.map(r=>br(r.date)+" | "+r.type+" | "+r.label+" | "+r.detail+" | "+r.quantity).join("\n");
 return head+"\nRESUMO\n"+summary+(report.note?"\nOBSERVAÇÃO: "+report.note:"")+(report.category==="all"||report.category==="withdrawals"?"\nCestas disponíveis agora (fora do período): "+(report.latest??"não consultadas"):"")+
 (report.missing.length?"\nMódulos não consultados: "+report.missing.join(", "):"")+
 (report.category==="foodStock"?"\n\nSALDO DE ALIMENTOS ATÉ A DATA FINAL\n":"\n\nREGISTROS DO PERÍODO\n")+(rows||"Nenhum registro nas áreas disponíveis.")+
 "\n\nAssinatura do responsável: NÃO COLETADA. Consulte o ACE para o arquivo oficial assinado.";
}
function updateView(r){
 state.report=r;window.BiaRouter?.reportReady("regular");state.from=r.from;state.to=r.to;state.category=r.category;
 $("reportPreviewNew").textContent=reportText(r);
 $("reportStatus").textContent="Período "+br(r.from)+" a "+br(r.to)+" • "+r.rows.length+" registros consultados"+
   (r.missing.length?" • Sem acesso a: "+r.missing.join(", "):"")+".";
 window.dispatchEvent(new CustomEvent("office:task",{detail:{agent:"recepcao",phase:"done",query:"Relatório ACE "+br(r.from)+" a "+br(r.to),answer:r.rows.length+" registros reunidos para revisão. Exportações disponíveis; não assinado."}}));
}
function generateFromForm(){
 try{updateView(prepare($("reportFrom").value,$("reportTo").value,$("reportCategory").value))}
 catch(e){$("reportStatus").textContent=e.message}
}
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function tableHTML(r){
 const cells=r.rows.map(x=>"<tr>"+[br(x.date),x.type,x.label,x.detail,String(x.quantity)].map(v=>"<td>"+esc(v)+"</td>").join("")+"</tr>").join("");
 const summ=Object.entries(r.selected).map(([k,v])=>"<tr><td>"+esc(LABELS[k])+"</td><td>"+(v?esc(v.total):"Indisponível")+"</td></tr>").join("");
 return '<h1>ACE — GEPE · Relatório gerencial</h1><p>Período: '+br(r.from)+' a '+br(r.to)+'</p>'+
 '<p>Dados da sessão autenticada • Não assinado</p>'+(r.note?'<p><strong>Observação:</strong> '+esc(r.note)+'</p>':'')+'<h2>Resumo</h2><table border="1"><tr><th>Indicador</th><th>Total</th></tr>'+summ+
 '</table>'+((r.category==="all"||r.category==="withdrawals")?'<p>Cestas disponíveis agora: '+(r.latest??"Não consultadas")+'</p>':"")+(r.category==="foodStock"?"<h2>Estoque de alimentos</h2>":"<h2>Movimentações</h2>")+'<table border="1"><tr><th>Data</th><th>Tipo</th><th>Item</th><th>Detalhe</th><th>Quantidade</th></tr>'+cells+
 '</table><p>Documento gerencial não assinado. Para o documento oficial, confira e assine no ACE.</p>';
}
function buildFile(kind){
 const r=state.report;if(!r)throw new Error("Primeiro gere um relatório com as datas.");
 const filename="ACE_GEPE_"+(r.category==="all"?"GERAL":r.category==="foodStock"?"ESTOQUE_ALIMENTOS":r.category.toUpperCase())+"_"+r.from+"_a_"+r.to;
 if(kind==="doc"){
  const html='<!DOCTYPE html><html><head><meta charset="utf-8"><style>body{font:11pt Arial;color:#18334b}h1{font-size:18pt}table{border-collapse:collapse;width:100%}th,td{border:1px solid #aaa;padding:5px}th{background:#dcecef}</style></head><body>'+tableHTML(r)+'</body></html>';
  return {blob:new Blob(["\ufeff",html],{type:"application/msword"}),name:filename+".doc",mime:"application/msword"};
 }
 if(kind==="xlsx"){
  if(!window.XLSX)throw new Error("Não foi possível carregar o exportador Excel. Confira a conexão e tente novamente.");
  const book=window.XLSX.utils.book_new();
  const sums=[["Indicador","Quantidade"],...Object.entries(r.selected).map(([k,v])=>[LABELS[k],v?.total??"Indisponível"]),...((r.category==="all"||r.category==="withdrawals")?[["Saldo atual de cestas",r.latest??"Indisponível"]]:[]),["Data inicial",br(r.from)],["Data final",br(r.to)],["Documento oficial assinado","Não"]];
  const ws1=window.XLSX.utils.aoa_to_sheet(sums);
  const ws2=window.XLSX.utils.aoa_to_sheet([["Data","Movimentação","Item","Detalhe","Quantidade"],...r.rows.map(x=>[br(x.date),x.type,x.label,x.detail,x.quantity])]);
  window.XLSX.utils.book_append_sheet(book,ws1,"Resumo");
  window.XLSX.utils.book_append_sheet(book,ws2,"Movimentações");
  const bytes=window.XLSX.write(book,{bookType:"xlsx",type:"array"});
  return {blob:new Blob([bytes],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}),name:filename+".xlsx",mime:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"};
 }
 if(kind==="pdf"){
  if(!window.jspdf?.jsPDF)throw new Error("Não consegui carregar o gerador PDF. Confira a conexão.");
  const pdf=new window.jspdf.jsPDF({orientation:"portrait",unit:"mm",format:"a4"});
  const W=210,H=297,m=13,col=[24,31,48,60,21],gray=[33,59,79],fmtQty=n=>Number(n||0).toLocaleString("pt-BR",{maximumFractionDigits:2});
  const drawHeader=()=>{
   pdf.setFillColor(8,38,63);pdf.rect(0,0,W,34,"F");
   pdf.setFillColor(45,230,177);pdf.rect(0,33,W,1.7,"F");
   pdf.setFont("helvetica","bold");pdf.setTextColor(255,255,255);pdf.setFontSize(17);pdf.text("GEPE  |  AÇÃO DE CESTAS",m,16);
   pdf.setFontSize(9);pdf.setFont("helvetica","normal");pdf.text("ACE — RELATÓRIO GERENCIAL",m,24);
   pdf.setTextColor(18,44,66);pdf.setFont("helvetica","bold");pdf.setFontSize(14);
   pdf.text(LABELS[r.category]||"Movimentações do ACE",m,47);
   pdf.setFontSize(10);pdf.setFont("helvetica","normal");pdf.text("Período: "+br(r.from)+" a "+br(r.to),m,54);
   pdf.setFontSize(8);pdf.text("Emissão: "+new Date(r.createdAt).toLocaleString("pt-BR")+"  |  Fonte: ACE autenticado",m,60);
   return 67;
  };
  let y=drawHeader();
  pdf.setFillColor(234,247,244);pdf.roundedRect(m,y,W-2*m,10,2,2,"F");
  pdf.setTextColor(19,67,76);pdf.setFontSize(9);pdf.setFont("helvetica","bold");
  pdf.text("RESUMO DA CONSULTA",m+4,y+6.5);y+=16;
  pdf.setFont("helvetica","normal");pdf.setFontSize(9);
  for(const [key,value] of Object.entries(r.selected)){
    const label=LABELS[key]||key,quantity=value?fmtQty(value.total):"Dado indisponível";
    pdf.text(label+": "+quantity,m+3,y);y+=5.8;
  }
  if(r.missing?.length){pdf.setTextColor(151,53,35);pdf.text("Dados indisponíveis: "+r.missing.join(", "),m+3,y);y+=7}
  y+=3;
  const tableHead=()=>{
   pdf.setFillColor(19,65,91);pdf.rect(m,y,W-m*2,9,"F");
   pdf.setFontSize(8);pdf.setFont("helvetica","bold");pdf.setTextColor(255,255,255);
   let left=m+2;["Data","Tipo","Item","Detalhes","Qtd."].forEach((label,i)=>{pdf.text(label,left,y+6);left+=col[i]});
   y+=10;
  };
  tableHead();
  pdf.setFont("helvetica","normal");pdf.setFontSize(7.4);
  const rows=r.rows||[];
  for(let i=0;i<rows.length;i++){
   const row=rows[i],cells=[br(row.date),row.type,row.label,row.detail,fmtQty(row.quantity)];
   const wrapped=cells.map((str,k)=>pdf.splitTextToSize(String(str??""),col[k]-4));
   const height=Math.min(26,Math.max(8,...wrapped.map(v=>v.length*3.7+3)));
   if(y+height>H-21){pdf.addPage();y=drawHeader();tableHead()}
   if(i%2===0){pdf.setFillColor(241,247,251);pdf.rect(m,y,W-2*m,height,"F")}
   pdf.setTextColor(...gray);let left=m+2;
   for(let k=0;k<5;k++){pdf.text(wrapped[k].slice(0,6),left,y+4.2,{lineHeightFactor:1.1});left+=col[k]}
   y+=height;
  }
  if(!rows.length){pdf.setTextColor(90,111,127);pdf.text("Não há lançamentos desta categoria no período informado.",m+3,y+6)}
  const pages=pdf.internal.getNumberOfPages();
  for(let page=1;page<=pages;page++){
   pdf.setPage(page);pdf.setDrawColor(104,169,174);pdf.line(m,H-16,W-m,H-16);
   pdf.setFont("helvetica","normal");pdf.setFontSize(7.2);pdf.setTextColor(100,111,126);
   pdf.text("Documento gerencial, não assinado. O relatório oficial é gerado pelo ACE.",m,H-11);
   pdf.text("Pág. "+page+"/"+pages,W-m,H-11,{align:"right"});
  }
  return {blob:pdf.output("blob"),name:filename+".pdf",mime:"application/pdf"};
 }
 throw new Error("Formato não suportado.");
}
function download(kind){
 try{
  const file=buildFile(kind),link=document.createElement("a"),url=URL.createObjectURL(file.blob);
  link.href=url;link.download=file.name;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);
  $("reportStatus").textContent="Arquivo "+file.name+" gerado para seu dispositivo. Documento gerencial sem assinatura.";
  window.OfficeTask?.complete?.("relatorio-gerencial-download","Arquivo preparado para download.");
 }catch(e){$("reportStatus").textContent=e.message}
}
async function share(){
 try{
  const file=buildFile($("reportFormat").value);
  const payload=new File([file.blob],file.name,{type:file.mime});
  if(navigator.canShare?.({files:[payload]})&&navigator.share){
    await navigator.share({files:[payload],title:"Relatório ACE GEPE",text:"Relatório do ACE para conferência."});
    $("reportStatus").textContent="Compartilhamento iniciado. Confirme no WhatsApp se selecionou o grupo APS.";
    window.OfficeTask?.complete?.("relatorio-gerencial-compartilhamento","Compartilhamento iniciado no aplicativo.");
  }else{
    download($("reportFormat").value);
    $("reportStatus").textContent="Arquivo baixado. Abra WhatsApp e compartilhe no grupo APS Líderes Galpão de Alimentos.";
  }
 }catch(e){if(e.name!=="AbortError")$("reportStatus").textContent=e.message}
}
async function sendGmail(){
 if(!state.report)return "Primeiro preciso preparar o relatório com as datas e a categoria solicitadas.";
 if(state.sending)return "O Gmail ainda está processando o envio anterior.";
 const to=String($("reportGmailRecipient")?.value||"").trim();
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to))return "Informe um endereço de e-mail válido no campo Destinatário.";
 const report=state.report,categoryName=LABELS[report.category]||"movimentações";
 const subject="GEPE ACE — "+categoryName+" — "+br(report.from)+" a "+br(report.to);
 const ok=window.confirm("Confirma enviar o relatório de "+categoryName+" de "+br(report.from)+" a "+br(report.to)+" para "+to+" pelo Gmail? (Documento gerencial não assinado)");
 if(!ok)return "Não enviei o arquivo. O envio continua aguardando sua confirmação.";
 state.sending=true;$("reportGmailSend").disabled=true;
 $("reportStatus").textContent="Enviando o PDF selecionado pelo Gmail…";
 try{
  const file=buildFile("pdf");
  const base64=await new Promise((resolve,reject)=>{
   const reader=new FileReader();
   reader.onerror=()=>reject(new Error("Não consegui preparar o PDF para o envio."));
   reader.onload=()=>resolve(String(reader.result||"").split(",")[1]||"");
   reader.readAsDataURL(file.blob);
  });
  const response=await fetch("/api/gmail-report",{
   method:"POST",headers:{"Content-Type":"application/json"},
   body:JSON.stringify({to,subject,message:"Olá,\n\nSegue em anexo o relatório gerencial de "+categoryName+" do ACE GEPE, referente a "+br(report.from)+" a "+br(report.to)+". Documento de consulta, não assinado.\n\nAtenciosamente,\nGEPE - ACE",attachment:{name:file.name,mime:file.mime,base64},confirm:true,confirmationText:"CONFIRMO ENVIO DO RELATORIO"})
  });
  const result=await response.json().catch(()=>({}));
  if(!response.ok||!result.sent)throw new Error(result.error||"O Gmail não confirmou o envio.");
  state.report=null;state.awaitDates=false;
  window.OfficeTask?.complete?.("relatorio-gerencial-gmail","Gmail confirmou o envio do relatório do período solicitado.");
  return "Gmail confirmou o envio do PDF de "+categoryName+" para "+to+".";
 }catch(error){
  $("reportStatus").textContent="Não enviei: "+String(error.message||error);
  return "Não consegui confirmar o envio: "+String(error.message||error);
 }finally{state.sending=false;$("reportGmailSend").disabled=false}
}
async function handleIntent(input){
 const raw=String(input||"").trim(),n=normalize(raw);
 const asksReport=/(relatorio|balanco)\b/.test(n);
 const asksGroup=/(grupo|aps|whatsapp|zap)/.test(n);
 const asksGmail=/(gmail|e-mail|email)/.test(n);
 if(!asksReport&&!state.awaitDates&&!(state.report&&((asksGroup||asksGmail)&&/(envi|mand|compartilh|encaminh|passa)/.test(n)||/^(?:confirmo envio|sim,? confirmo envio|pode enviar agora)$/.test(n))))return null;
 if(state.report&&asksGmail&&/(envi|mand|encaminh|passa)/.test(n)){
  show();const match=raw.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i);
  if(match&&$("reportGmailRecipient"))$("reportGmailRecipient").value=match[0];
  return "Deixei o relatório correto aberto para envio pelo Gmail. Confira o destinatário e confirme no botão Enviar PDF deste período."; 
 }
 if(state.report&&/^(?:confirmo envio|sim,? confirmo envio|pode enviar agora)$/.test(n))return sendGmail();
 if(state.report&&asksGroup&&/(envi|mand|compartilh)/.test(n)&&!asksReport){
  show();
  if(/\bpdf\b/.test(n))$("reportFormat").value="pdf";
  else if(/\bword\b/.test(n))$("reportFormat").value="doc";
  else if(/\bexcel\b/.test(n))$("reportFormat").value="xlsx";
  return "O arquivo já está preparado para revisão. Selecione Compartilhar para abrir o aplicativo e confirmar o destinatário.";
 }
 const categoryFromText=/(?:estoque|saldo|inventario).{0,40}alimento|alimento.{0,40}(?:estoque|saldo)/.test(n)?"foodStock":
  /(?:estoque|saldo).{0,40}cest|cest.{0,35}(?:estoque|disponiv)/.test(n)?"basketStock":
  /presen[cç]|equipe\s+presente/.test(n)?"attendance":
  /corre[cç][oõ]es|auditori/.test(n)?"movementAudits":
  /ajustes?.{0,24}cesta/.test(n)?"basketAdjustments":
  /ajustes?.{0,24}alimento/.test(n)?"stockAdjustments":
  /(?:cestas?\s+retirad|retirad\w*\s+de\s+cestas?)/.test(n)?"withdrawals":
  /perdas?|descart/.test(n)?"losses":/entrad|recebid/.test(n)?"entries":
  /saidas?|retirad\w*\s+de\s+alimento/.test(n)?"outputs":"all";
 if(asksReport)state.category=categoryFromText;
 const sameDay=state.awaitDates==="to"&&/\b(?:mesmo dia|mesma data|igual ao inicial)\b/.test(n);
 const period=sameDay?{from:state.from,to:state.from}:parsePeriod(raw);
 const hasTwoNumericDates=(n.match(/\b\d{1,2}[\/.-]\d{1,2}[\/.-]20\d{2}\b/g)||[]).length>1;
 const spokenSpan=/\b\d{1,2}\s+(?:a|ate|e)\s+\d{1,2}\s+de\s+(?:janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)/.test(n);
 const oneMonth=/\b(?:em|durante|no mes de|mes de)\s+(?:janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)/.test(n);
 const explicitRange=hasTwoNumericDates||spokenSpan||oneMonth||/\b(?:hoje|ontem|ultimos?\s+\d+\s+dias)\b/.test(n);
 if(!period){
  if(state.awaitDates==="to")return "Não identifiquei a data final. Pode repetir, por exemplo 18/11/2026?";
  state.awaitDates="from";
  window.BiaExperience?.reportPrompt?.(1,"","");
  return "Qual é a data inicial? Pode falar, por exemplo, 14 de novembro de 2026.";
 }
 if(state.awaitDates==="from"&&!explicitRange){
  state.from=period.from;state.awaitDates="to";
  window.BiaExperience?.reportPrompt?.(2,state.from,"");
  return "Anotei "+br(state.from)+". E a data final?";
 }
 if(state.awaitDates==="to"){
  if(/mesmo dia|mesma data/.test(n))state.to=state.from;
  else state.to=period.to;
 }else{state.from=period.from;state.to=period.to}
 state.awaitDates=false;
 try{
  const r=prepare(state.from,state.to,state.category);
  updateView(r);
  window.BiaExperience?.close?.();
  show();
  if(/\bpdf\b/.test(n))$("reportFormat").value="pdf";
  else if(/\bword\b/.test(n))$("reportFormat").value="doc";
  else if(/\bexcel\b/.test(n))$("reportFormat").value="xlsx";
  return "Relatório de "+(LABELS[state.category]||"movimentações")+" de "+br(r.from)+" a "+br(r.to)+" preparado. Confira o conteúdo e escolha PDF, Word ou Excel. Esta é uma consulta gerencial; o documento oficial assinado é produzido pelo gerador original do ACE.";
 }catch(e){
  window.BiaExperience?.close?.();
  return "Não consegui gerar o relatório desse período: "+String(e.message||e);
 }
}
function bind(){
 $("reportClose")?.addEventListener("click",close);
 $("reportBackdrop")?.addEventListener("click",e=>{if(e.target===$("reportBackdrop"))close()});
 $("reportGenerate")?.addEventListener("click",generateFromForm);
 $("reportPDF")?.addEventListener("click",()=>download("pdf"));
 $("reportWord")?.addEventListener("click",()=>download("doc"));
 $("reportExcel")?.addEventListener("click",()=>download("xlsx"));
 $("reportShare")?.addEventListener("click",share);
 $("reportGmailSend")?.addEventListener("click",async()=>{const result=await sendGmail();if($("reportStatus"))$("reportStatus").textContent=result;});
 $("reportOriginal")?.addEventListener("click",()=>window.open(ACE_URL,"_blank","noopener,noreferrer"));
}
window.GEPEReportFlow={handleIntent,prepare,parsePeriod,buildFile,getState:()=>({...state}),show,cancel,sendGmail,isSending:()=>state.sending,hasActiveReport:()=>!!state.report&&!$("reportBackdrop")?.classList.contains("hidden")};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",bind);else bind();
})();