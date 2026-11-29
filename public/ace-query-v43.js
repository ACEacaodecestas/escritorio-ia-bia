/* Consulta ACE v43: perguntas específicas, consulta por datas e categorias sem misturar unidades. */
(function(){
"use strict";
const previous=window.AceQuery||{};
const norm=x=>String(x??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/\s+/g," ").trim();
const qty=x=>Number.isFinite(Number(x))?Number(x):0;
const fmt=x=>qty(x).toLocaleString("pt-BR",{maximumFractionDigits:2});
const onlyDate=x=>String(x||"").slice(0,10);
const br=x=>/^\d{4}-\d\d-\d\d$/.test(x||"")?x.slice(8)+"/"+x.slice(5,7)+"/"+x.slice(0,4):x;
const addDays=(iso,change)=>{const d=new Date(iso+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+change);return d.toISOString().slice(0,10)};
const today=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"America/Fortaleza",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const sum=(rows,key="quantidade")=>rows.reduce((n,x)=>n+qty(x[key]),0);
const names=(rows,field)=>[...new Set((rows||[]).map(x=>String(x[field]||"").trim()).filter(Boolean))];
const mapNames=(rows,field="nome")=>new Map((rows||[]).map(x=>[String(x.id),String(x[field]||"Sem identificação")]));
const isDetail=q=>/quais|liste|lista|listar|detalh|cada|todos|todas|relacione|especific|discrimin/.test(q);
const isDaily=q=>/quais datas|quais dias|que dias|quando ocorreram|quando houve|por dia|dia a dia|diariamente|em quais dias|em que dias|por data/.test(q);
const showGroups=(groups,limit=20)=>groups.slice(0,limit).map(x=>x.name+": "+fmt(x.total)).join("; ")+(groups.length>limit?"; outros "+(groups.length-limit)+" itens":"");
const cover={foods:"cadastro de alimentos",origins:"origens",entries:"entradas",outputs:"saídas de alimentos",losses:"perdas",withdrawals:"retiradas de cestas",stocks:"estoque de cestas",baskets:"montagens/saídas de cestas",people:"cadastro de pessoas",attendance:"presenças",history:"histórico",stockAdjustments:"ajustes de estoque",basketAdjustments:"ajustes de cestas",movementAudits:"auditoria de correções",sackTypes:"tipos de sacos",sackMovements:"movimentações de sacos",sackInventories:"inventários de sacos",sackInventoryAdjustments:"ajustes de inventário de sacos",basketItems:"composição de cestas",basketModels:"tipos de cestas",lossEvidence:"evidências de perdas",inventories:"inventários de alimentos",sackInventoryItems:"itens do inventário de sacos"};
const dates={entries:"data_entrada",outputs:"data_saida",losses:"data_perda",withdrawals:"data_retirada",baskets:"data_saida",attendance:"data",stockAdjustments:"data",basketAdjustments:"data_ajuste",movementAudits:"editado_em",sackMovements:"data",sackInventories:"data",sackInventoryAdjustments:"data",history:"data"};
function datePeriod(q){
 const t=norm(q),d=today(),year=+d.slice(0,4);
 if(/semana passada|ultima semana/.test(t)){const start=addDays(d,-((new Date(d+"T12:00:00Z").getUTCDay()+6)%7)-7);return {from:start,to:addDays(start,6),label:"na semana passada",explicit:true,valid:true}}
 if(/ano passado|ano anterior/.test(t)){const y=year-1;return {from:y+"-01-01",to:y+"-12-31",label:"em "+y,explicit:true,valid:true}}
 if(/(?:este|nesse|neste) ano/.test(t))return {from:year+"-01-01",to:d,label:"neste ano",explicit:true,valid:true};
 const y=t.match(/(?:no ano de|ano de|durante o ano de|em)\s+(20\d{2})\b/);
 if(y)return {from:y[1]+"-01-01",to:y[1]+"-12-31",label:"em "+y[1],explicit:true,valid:true};
 const p=previous.periodFrom?.(q);if(p)return p;
 const m=t.match(/\b(\d{1,2})[\/.-](\d{1,2})\b(?![\/.-]\d)/);
 if(m){
  const value=String(year)+"-"+m[2].padStart(2,"0")+"-"+m[1].padStart(2,"0");
  const date=new Date(value+"T12:00:00Z");
  return {from:value,to:value,label:"em "+br(value),explicit:true,valid:!isNaN(+date)&&date.toISOString().slice(0,10)===value};
 }
 return null;
}
function snapshot(){const r=window.OfficeACE?.records?.()||{};return {connected:!!window.OfficeACE?.connected?.(),data:r.data,coverage:r.coverage||{},syncedAt:r.syncedAt||0,errors:r.errors||[]}}
function requireData(s,keys){
 if(!s.connected)return "O ACE não está autenticado nesta sessão.";
 if(!s.data)return "O ACE está autenticado, mas ainda está sincronizando os registros. Não vou informar um total sem conferi-los.";
 const missing=keys.filter(k=>!s.coverage[k]);
 if(missing.length)return "A consulta de "+missing.map(k=>cover[k]||k).join(", ")+" não está disponível para a sessão atual. Não vou substituir por informações de outra categoria.";
 return null;
}
function matches(t,arr,field){
 const result=names(arr,field).filter(name=>{
  const n=norm(name);if(n.length<4)return false;
  if(t.includes(n))return true;
  const tokens=n.split(/[^a-z0-9]+/).filter(w=>w.length>=5&&!["cesta","tipo","doacao","origem","alimentos","destino"].includes(w));
  return tokens.some(w=>t.split(/[^a-z0-9]+/).includes(w));
 });
 return result;
}
function kind(q){
 const t=norm(q),data=window.OfficeACE?.records?.()?.data||{};
 const hasFoods=/aliment|mantiment|comida|arroz|feijao|macarrao|acucar|leite|farinha|oleo|sal\b|mercador|produto/.test(t)||matches(t,data.foods,"nome").length>0;
 const hasBaskets=/\bcestas?\b|cestao|cestoes/.test(t);
 const stock=/estoqu|saldo|disponiv|quantos? temos|quanto resta|quanto tem|total atual/.test(t);
 const entry=/entrad|recebiment|recebid|chegaram|chegou|doa[cç]/.test(t);
 const exit=/sa[ií]d|sairam|saiu|retirad|distribu|entreg/.test(t);
 const loss=/perda|descart|vencid|estrag|avariad|inutiliz/.test(t);
 if(/\bsacos?\b|embalagem/.test(t)){
  if(stock)return "sackStock";
  if(/invent[aá]rio/.test(t))return "sackInventories";
  if(/ajuste/.test(t))return "sackInventoryAdjustments";
  return "sackMovements";
 }
 if(/presen[cç]|presente|comparec|quem veio|equipe presente|volunt[aá]ri/.test(t))return "attendance";
 if(/audit|corre[cç]|retifica/.test(t))return "movementAudits";
 if(/ajuste|acrescimo|decr[eé]scimo/.test(t))return hasBaskets?"basketAdjustments":"stockAdjustments";
 if(/invent[aá]rio/.test(t)&&!hasBaskets)return "inventories";
 // Operações explícitas prevalecem sobre a palavra "estoque" usada como contexto.
 // Ex.: "quantidade de entradas de alimentos no estoque em 18/11".
 const explicitEntry=/\b(?:entrad(?:a|as)|recebimento(?:s)?|alimentos? recebidos?)\b/.test(t);
 const explicitExit=/\b(?:said(?:a|as)|retirad(?:a|as)|alimentos? distribuidos?)\b/.test(t);
 const explicitLoss=/\b(?:perda(?:s)?|descarte(?:s)?)\b/.test(t);
 if(explicitEntry&&!explicitExit&&!explicitLoss)return hasBaskets&&!hasFoods?"ambiguousBasket":"entries";
 if(explicitExit&&!explicitEntry&&!explicitLoss)return hasBaskets?"withdrawals":"outputs";
 if(explicitLoss&&!explicitEntry&&!explicitExit)return "losses";
 if(stock&&hasBaskets&&hasFoods)return "bothStock";
 if(stock&&hasFoods)return "foodStock";
 if(stock&&hasBaskets)return "basketStock";
 if(stock)return "ambiguousStock";
 if((entry&&exit)||(loss&&(entry||exit)))return "summary";
 if(entry&&hasBaskets&&!hasFoods)return "ambiguousBasket";
 if(loss)return "losses";
 if(entry)return "entries";
 if(exit&&hasBaskets)return "withdrawals";
 if(exit)return "outputs";
 if(/montag|montadas?|montou|montaram/.test(t)&&hasBaskets)return "baskets";
 if(/para onde|destin|local de entrega/.test(t))return "withdrawals";
 if(/\borigem\b|de onde vieram|doadores?/.test(t))return "entries";
 if(hasBaskets&&/quant|total|n[uú]mero|quais/.test(t))return "ambiguousBasket";
 if(hasFoods&&/quant|total|n[uú]mero/.test(t))return "foodStock";
 if(/moviment|resumo|balan[cç]o|hist[oó]rico/.test(t))return "summary";
 return null;
}
const rowsPeriod=(rows,field,p)=>!p?.explicit?(rows||[]):(rows||[]).filter(x=>{const d=onlyDate(x[field]||x.created_at);return d&&d>=p.from&&d<=p.to});
function groupBy(rows,getLabel,weight=r=>qty(r.quantidade)){
 const groups=new Map();
 for(const x of rows){
  const name=String(getLabel(x)||"Não informado"),id=norm(name);
  if(!groups.has(id))groups.set(id,{name,total:0,records:0});
  const o=groups.get(id);o.total+=weight(x);o.records++;
 }
 return [...groups.values()].sort((a,b)=>b.total-a.total||a.name.localeCompare(b.name,"pt-BR"));
}
function movement(s,k,p,q){
 const summary=k==="summary",t=norm(q);
 const requested=[];
 if(summary){
  if(/entrad|receb|doa[cç]/.test(t))requested.push("entries");
  if(/sa[ií]d|sairam|saiu/.test(t))requested.push("outputs");
  if(/perda|descart/.test(t))requested.push("losses");
  if(/retirad|distribu/.test(t))requested.push("withdrawals");
 }
 const keys=summary?(requested.length?requested:["entries","outputs","losses","withdrawals"]):[k];
 const need=[...keys,...(keys.some(x=>["entries","outputs","losses"].includes(x))?["foods"]:[])];
 const error=requireData(s,need);if(error)return error;
 const d=s.data,foods=mapNames(d.foods),origins=mapNames(d.origins),namesFood=matches(t,d.foods,"nome");
 const idsFoods=new Set((d.foods||[]).filter(x=>namesFood.includes(x.nome)).map(x=>String(x.id)));
 const originNames=matches(t,d.origins,"nome"),originIds=new Set((d.origins||[]).filter(x=>originNames.includes(x.nome)).map(x=>String(x.id)));
 const destinations=names([...(d.withdrawals||[]),...(d.baskets||[]),...(d.stocks||[])],"destino").filter(x=>x.length>=4&&t.includes(norm(x)));
 function part(type){
  const arr=rowsPeriod(d[type],dates[type],p).filter(row=>{
   if(["entries","outputs","losses"].includes(type)&&idsFoods.size&&!idsFoods.has(String(row.alimento_id)))return false;
   if(type==="entries"&&originIds.size&&!originIds.has(String(row.origem_id)))return false;
   if(["withdrawals","baskets"].includes(type)&&destinations.length&&!destinations.some(x=>norm(row.destino)===norm(x)))return false;
   return true;
  });
  return {type,arr,total:sum(arr,type==="baskets"?"quantidade_cestas":"quantidade"),records:arr.length};
 }
 const parts=keys.map(part);
 const label=p?.explicit?p.label:"no histórico disponível";
 const labels={entries:"Entradas de alimentos",outputs:"Saídas de alimentos",losses:"Perdas de alimentos",withdrawals:"Retiradas de cestas",baskets:"Montagem/saída de cestas"};
 if(summary){
  const requested=parts.filter(x=>{
   if(!/entrad|receb|doa[cç]|sa[ií]d|perda|descart|retirad|distribu/.test(t))return true;
   return x.type==="entries"&&/entrad|receb|doa[cç]/.test(t)||
    x.type==="outputs"&&/sa[ií]d/.test(t)||x.type==="losses"&&/perda|descart/.test(t)||
    x.type==="withdrawals"&&/retirad|distribu/.test(t);
  });
  return "Movimentações "+label+": "+requested.map(x=>labels[x.type]+" "+fmt(x.total)+" unidades em "+x.records+" lançamentos").join("; ")+". "+(requested.some(x=>x.type==="withdrawals")?"Retiradas de cestas são diferentes das saídas de alimentos.":"");
 }
 const part1=parts[0],arr=part1.arr,quant=part1.total,itemName=part1.type==="withdrawals"||part1.type==="baskets";
 const context=[namesFood.length&&["entries","outputs","losses"].includes(k)?"alimento "+namesFood.join(", "):"",originNames.length&&k==="entries"?"origem "+originNames.join(", "):"",destinations.length&&itemName?"destino "+destinations.join(", "):""].filter(Boolean).join("; ");
 const nRecords=arr.length===1?"1 lançamento":arr.length+" lançamentos";
 const unit=itemName?"cestas":"unidades de alimentos";
 let result=labels[k]+" "+label+(context?" ("+context+")":"")+": "+fmt(quant)+" "+unit+" registradas em "+nRecords+".";
 if(/\b(?:ultima|ultimo|mais recente|ultimo lancamento)\b/.test(t)){
  if(!arr.length)return "Não encontrei lançamento de "+labels[k].toLowerCase()+" nesse recorte.";
  const recent=arr.slice().sort((a,b)=>onlyDate(b[dates[k]]||b.created_at).localeCompare(onlyDate(a[dates[k]]||a.created_at)))[0];
  const item=itemName?recent.cesta_nome||"cesta":foods.get(String(recent.alimento_id))||"alimento";
  return "Último lançamento de "+labels[k].toLowerCase()+": "+br(onlyDate(recent[dates[k]]||recent.created_at))+", "+fmt(recent[k==="baskets"?"quantidade_cestas":"quantidade"])+" unidades de "+item+".";
 }
 if(!arr.length)return result;
 if(isDaily(t))result+=" Por data: "+showGroups(groupBy(arr,r=>br(onlyDate(r[dates[k]]||r.created_at)),r=>qty(r[k==="baskets"?"quantidade_cestas":"quantidade"])),40)+".";
 if(k==="losses"&&/motivo|causa|por que|porque|raz[aã]o/.test(t)){
   const annotated=arr.filter(r=>String(r.motivo||r.observacao||r.justificativa||"").trim());
   if(!annotated.length)return result+" O campo de motivo não consta nos lançamentos de perdas disponíveis. Não vou inventar a causa.";
   result+=" Motivos registrados: "+showGroups(groupBy(annotated,r=>r.motivo||r.observacao||r.justificativa),40)+".";
   return result;
 }
 if(k==="entries"&&(/por origem|quais origens|de onde/.test(t)||(isDetail(t)&&!isDaily(t))))result+=" Por origem: "+showGroups(groupBy(arr,r=>origins.get(String(r.origem_id))||"Origem não informada"),40)+".";
 if(itemName&&(/por destino|quais destinos|para onde/.test(t)||(isDetail(t)&&!isDaily(t))))result+=" Por destino: "+showGroups(groupBy(arr,r=>r.destino||"Destino não informado"),40)+".";
 if(!isDaily(t)){
  const breakdown=groupBy(arr,r=>itemName?(r.cesta_nome||"Cesta sem identificação"):(foods.get(String(r.alimento_id))||"Alimento sem identificação"),r=>qty(r[k==="baskets"?"quantidade_cestas":"quantidade"]));
  result+=" Por "+(itemName?"cesta":"alimento")+": "+showGroups(breakdown,isDetail(t)?70:10)+".";
 }
 if(/registro por registro|cada lancamento|todos os registros|liste os lancamentos|lista de lancamentos/.test(t)){
  const details=arr.slice(0,60).map(row=>{
   const when=br(onlyDate(row[dates[k]]||row.created_at));
   const item=itemName?row.cesta_nome||"cesta":foods.get(String(row.alimento_id))||"alimento";
   const extra=k==="entries"?" (origem "+(origins.get(String(row.origem_id))||"não informada")+")":
     itemName?" (destino "+(row.destino||"não informado")+")":"";
   return when+": "+item+" "+fmt(row[k==="baskets"?"quantidade_cestas":"quantidade"])+extra;
  });
  result+=" Lançamentos: "+details.join("; ")+(arr.length>details.length?"; há mais "+(arr.length-details.length)+" registros — refine o período para visualizar todos":"")+".";
 }
 return result;
}
function foodStock(s,p,q){
 const issue=requireData(s,["foods","entries","outputs","losses","stockAdjustments"]);if(issue)return issue;
 const result=previous.stockRows?.(p?.explicit?p:null);
 if(!result||result.error)return result?.error||"Não foi possível calcular o estoque de alimentos.";
 const found=matches(norm(q),s.data.foods,"nome");
 const rows=found.length?result.rows.filter(x=>found.includes(x.label)):result.rows;
 const total=rows.reduce((n,r)=>n+qty(r.qty),0),positive=rows.filter(r=>r.qty>0);
 const text=(found.length?"Saldo de "+found.join(", "):"Estoque de alimentos")+(p?.explicit?" até "+br(p.to)+" (reconstruído pelos movimentos)":" atual")+": "+fmt(total)+" unidades numéricas; "+positive.length+" alimentos com saldo.";
 const details=(isDetail(norm(q))||found.length||positive.length<=9)?" "+showGroups(positive.map(x=>({name:x.label,total:x.qty})),70)+".":"";
 const warning=new Set(rows.map(x=>norm(x.unit))).size>1?" Atenção: o total reúne unidades de medida diferentes.":"";
 return text+details+warning;
}
function basketStock(s,p,q){
 const err=requireData(s,["stocks"]);if(err)return err;
 if(p?.explicit&&p.to!==today())return "O ACE mostra o saldo atual de cestas, não um estoque histórico garantido para "+p.label+". Posso informar as retiradas ou montagens nesse período.";
 const destinations=names(s.data.stocks,"destino").filter(n=>n.length>=4&&norm(q).includes(norm(n)));
 const rows=(s.data.stocks||[]).filter(r=>!r.oculto_historico).filter(r=>!destinations.length||destinations.some(n=>norm(r.destino)===norm(n)));
 let text="Cestas disponíveis agora"+(destinations.length?" em "+destinations.join(", "):"")+": "+fmt(sum(rows,"quantidade_disponivel"))+".";
 if(isDetail(norm(q))||/por destino/.test(norm(q)))text+=" Por destino: "+showGroups(groupBy(rows,r=>r.destino||"Não informado",r=>qty(r.quantidade_disponivel)),40)+".";
 return text;
}
function attendance(s,p,q){
 const err=requireData(s,["people","attendance"]);if(err)return err;
 const people=mapNames(s.data.people),namesPeople=matches(norm(q),s.data.people,"nome");
 const rows=rowsPeriod(s.data.attendance,dates.attendance,p).filter(x=>x.present===true||x.present===1||x.present==="1"||x.present==="true")
 .filter(x=>!namesPeople.length||namesPeople.includes(people.get(String(x.pessoa_id))));
 const distinct=new Set(rows.map(r=>String(r.pessoa_id))).size;
 let text="Presenças "+(p?.label||"no histórico disponível")+": "+rows.length+" registros de "+distinct+" pessoas.";
 if(/quem|quais pessoas|voluntari|detalh|liste/.test(norm(q)))text+=" Pessoas: "+showGroups(groupBy(rows,r=>people.get(String(r.pessoa_id))||"Pessoa não identificada",()=>1),60)+".";
 return text;
}
function adjustments(s,k,p,q){
 const err=requireData(s,k==="stockAdjustments"?[k,"foods"]:[k]);if(err)return err;
 const rows=rowsPeriod(s.data[k],dates[k],p);
 const foodNames=mapNames(s.data.foods);
 let selected=rows;
 if(k==="stockAdjustments"){
  const foodFilter=matches(norm(q),s.data.foods,"nome");
  const ids=new Set((s.data.foods||[]).filter(x=>foodFilter.includes(x.nome)).map(x=>String(x.id)));
  if(ids.size)selected=rows.filter(r=>ids.has(String(r.alimento_id)));
 }
 const label=cover[k],audit=k==="movementAudits";
 let text=label+" "+(p?.label||"no histórico disponível")+": "+(audit?selected.length+" correções":fmt(sum(selected))+" unidades de ajustes em "+selected.length+" registros")+".";
 if(isDetail(norm(q)))text+=" Detalhamento: "+showGroups(groupBy(selected,r=>k==="stockAdjustments"?foodNames.get(String(r.alimento_id)):k==="movementAudits"?r.tipo_original||"Correção":r.tipo||"Ajuste",r=>audit?1:qty(r.quantidade)),60)+".";
 return text;
}
function sacks(s,p,q){
 const err=requireData(s,["sackTypes","sackMovements"]);if(err)return err;
 if(/estoqu|saldo|disponiv|quantos temos/.test(norm(q)))return "Consigo ver as movimentações de sacos, mas não vou chamar isso de estoque físico sem conferir também os inventários e ajustes de sacos.";
 const types=mapNames(s.data.sackTypes),t=norm(q);
 const category=/entrad|recebid/.test(t)?"entrada":/sa[ií]d|retirad/.test(t)?"saida":null;
 const records=rowsPeriod(s.data.sackMovements,dates.sackMovements,p).filter(x=>!category||norm(x.tipo)===category);
 const entradas=sum(records.filter(r=>norm(r.tipo)==="entrada")),saidas=sum(records.filter(r=>norm(r.tipo)==="saida"));
 let text="Sacos "+(p?.label||"no histórico disponível")+": "+(category==="entrada"?fmt(entradas)+" entradas":category==="saida"?fmt(saidas)+" saídas":fmt(entradas)+" entradas e "+fmt(saidas)+" saídas")+" em "+records.length+" lançamentos.";
 if(isDetail(t))text+=" Por tipo: "+showGroups(groupBy(records,r=>types.get(String(r.saco_tipo_id))||"Saco sem identificação"),60)+".";
 return text;
}
function inventories(s,category,period,t){
 const err=requireData(s,[category]);if(err)return err;
 const stamp=r=>onlyDate(r.iniciado_em||r.finalizado_em||r.data||r.created_at||"");
 const all=(s.data[category]||[]).filter(r=>r.oculto_historico!==true);
 const filtered=!period?.explicit?all:all.filter(r=>stamp(r)>=period.from&&stamp(r)<=period.to);
 const word=category==="inventories"?"Inventários de alimentos":category==="sackInventories"?"Inventários de sacos":"Ajustes do inventário de sacos";
 const title=word+" "+(period?.label||"no histórico disponível")+": "+filtered.length+" registro(s).";
 if(!filtered.length)return title;
 const statuses=groupBy(filtered,r=>r.status||r.tipo||"Situação não informada",()=>1);
 const ordered=filtered.slice().sort((a,b)=>stamp(b).localeCompare(stamp(a)));
 const last=ordered[0],lastDate=stamp(last);
 const detail=isDetail(norm(t))?" Por situação: "+showGroups(statuses,30)+".":"";
 const total=category==="sackInventoryAdjustments"&&filtered.every(x=>Number.isFinite(Number(x.quantidade)))?
  " Total numérico de ajustes: "+fmt(sum(filtered))+".":"";
 return title+(lastDate?" Mais recente: "+br(lastDate)+".":"")+detail+total;
}
function status(s){
 if(!s.connected)return "O ACE não está conectado.";
 if(!s.data)return "A sessão ACE está ativa, mas ainda está carregando os registros.";
 const ok=Object.keys(cover).filter(k=>s.coverage[k]);
 const miss=Object.keys(cover).filter(k=>!s.coverage[k]);
 return "Dados acessíveis: "+ok.map(k=>cover[k]).join(", ")+". "+(miss.length?"Sem leitura confirmada: "+miss.map(k=>cover[k]).join(", ")+".":"Todos os módulos de leitura mapeados estão disponíveis.")+" Somente informações autorizadas pela sua conta.";
}
let last=null,refreshAt=0,refreshPending=null;
async function getFresh(){
 let s=snapshot();
 if(s.connected&&(!s.data||Date.now()-s.syncedAt>300000)&&Date.now()-refreshAt>40000){
  refreshAt=Date.now();
  if(!refreshPending)refreshPending=Promise.resolve(window.OfficeACE?.refreshRecords?.()).finally(()=>{refreshPending=null});
  try{await refreshPending}catch{}
  s=snapshot();
 }
 return s;
}
function followup(q){
 const t=norm(q);
 if(!last||Date.now()-last.at>15*60000||kind(q))return q;
 if(/^(?:e\s+)?(?:em|no|na|de|do|da|para|por|entre|hoje|ontem|este mes|mes passado)\b/.test(t)){
  return last.base+" "+q;
 }
 return q;
}
async function answer(question){
 const request=followup(String(question||"")),category=kind(request);
 if(!category)return null;
 const period=datePeriod(request);
 if(period?.explicit&&!period.valid)return "A data informada é inválida ou está invertida. Diga novamente o dia, mês e ano.";
 if(!period&&/\bdia\s+\d{1,2}\b|\bentre\s+\d{1,2}\s+e\s+\d{1,2}\b/.test(norm(request)))return "Para filtrar corretamente, diga também o mês e o ano dessas datas.";
 const s=await getFresh();
 if(category==="ambiguousStock")return "Você quer o saldo dos alimentos ou das cestas montadas? São estoques diferentes.";
 if(category==="ambiguousBasket")return "Você quer saber quantas cestas estão disponíveis, foram montadas ou foram retiradas?";
 let text;
 if(category==="foodStock")text=foodStock(s,period,request);
 else if(category==="basketStock")text=basketStock(s,period,request);
 else if(category==="bothStock")text=foodStock(s,period,request)+" "+basketStock(s,period,request);
 else if(["entries","outputs","losses","withdrawals","baskets","summary"].includes(category))text=movement(s,category,period,request);
 else if(category==="attendance")text=attendance(s,period,request);
 else if(["stockAdjustments","basketAdjustments","movementAudits"].includes(category))text=adjustments(s,category,period,request);
 else if(["sackStock","sackMovements"].includes(category))text=sacks(s,period,request);
 else if(["inventories","sackInventories","sackInventoryAdjustments"].includes(category))text=inventories(s,category,period,request);
 else return null;
 if(s.connected&&s.data&&text){
  // Guarda o assunto, não os valores ou datas, para perguntas como "e em outubro?"
  const periodWords=/\b(?:hoje|ontem|esta semana|este mes|mes passado|semana passada)\b/gi;
  const base=request.replace(periodWords,"").replace(/\b(?:em|entre|de|a)\s+\d{1,2}[\/.-]\d{1,2}(?:[\/.-]20\d{2})?\b/gi,"").trim();
  last={base:base||request,at:Date.now()};
 }
 return text;
}
window.AceQuery={...previous,answer,category:kind,periodFrom:datePeriod,moduleStatus:status};
})();