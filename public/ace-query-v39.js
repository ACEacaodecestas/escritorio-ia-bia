/* ACE Query v39 — roteamento sem confundir estoques, cestas e movimentos. */
(function(){
"use strict";
const clean=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/\s+/g," ").trim();
const fmt=n=>Number(n||0).toLocaleString("pt-BR",{maximumFractionDigits:2});
const dateText=d=>/^\d{4}-\d\d-\d\d$/.test(d||"")?d.slice(8)+"/"+d.slice(5,7)+"/"+d.slice(0,4):String(d||"");
const isoTime=(offset=0)=>{
 const p=Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone:"America/Fortaleza",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date()).map(x=>[x.type,x.value]));
 const d=new Date(Date.UTC(+p.year,+p.month-1,+p.day+offset));return d.toISOString().slice(0,10);
};
const valid=d=>{if(!/^20\d\d-\d\d-\d\d$/.test(d||""))return false;const x=new Date(d+"T12:00:00Z");return !isNaN(+x)&&x.toISOString().slice(0,10)===d};
const dateOf=d=>String(d||"").slice(0,10);
const months={janeiro:1,fevereiro:2,marco:3,abril:4,maio:5,junho:6,julho:7,agosto:8,setembro:9,outubro:10,novembro:11,dezembro:12};
function periodFrom(q){
 const t=clean(q),now=isoTime(),year=+now.slice(0,4);
 const numeric=[...t.matchAll(/\b(20\d{2})-(\d{1,2})-(\d{1,2})\b|\b(\d{1,2})[\/.-](\d{1,2})[\/.-](20\d{2})\b/g)]
  .map(m=>m[1]?m[1]+"-"+m[2].padStart(2,"0")+"-"+m[3].padStart(2,"0"):m[6]+"-"+m[5].padStart(2,"0")+"-"+m[4].padStart(2,"0"));
 if(numeric.length)return {explicit:true,from:numeric[0],to:numeric[1]||numeric[0],label:numeric.length>1?"de "+dateText(numeric[0])+" a "+dateText(numeric[1]):"em "+dateText(numeric[0]),valid:numeric.every(valid)&&numeric[0]<=(numeric[1]||numeric[0])};
 const names=Object.keys(months).join("|");
 const span=t.match(new RegExp("(?:entre|de|do dia)?\\s*(\\d{1,2})\\s*(?:a|ate|e|ao)\\s*(\\d{1,2})\\s*(?:de\\s+)?("+names+")(?:\\s*(?:de\\s+)?(20\\d{2}))?"));
 if(span){const mo=String(months[span[3]]).padStart(2,"0"),yy=span[4]||String(year),from=yy+"-"+mo+"-"+span[1].padStart(2,"0"),to=yy+"-"+mo+"-"+span[2].padStart(2,"0");return {explicit:true,from,to,label:"de "+dateText(from)+" a "+dateText(to),valid:valid(from)&&valid(to)&&from<=to}}
 const spoken=[...t.matchAll(new RegExp("(?:dia\\s+)?(\\d{1,2})\\s+de\\s+("+names+")(?:\\s+de\\s+(20\\d{2}))?","g"))].map(m=>(m[3]||year)+"-"+String(months[m[2]]).padStart(2,"0")+"-"+m[1].padStart(2,"0"));
 if(spoken.length)return {explicit:true,from:spoken[0],to:spoken[1]||spoken[0],label:"de "+dateText(spoken[0])+" a "+dateText(spoken[1]||spoken[0]),valid:spoken.every(valid)&&spoken[0]<=(spoken[1]||spoken[0])};
 const monthName=Object.keys(months).find(m=>new RegExp("\\b"+m+"\\b").test(t));
 if(monthName){const y=+(t.match(/\b20\d{2}\b/)||[])[0]||year,month=String(months[monthName]).padStart(2,"0"),from=y+"-"+month+"-01";const to=new Date(Date.UTC(y,months[monthName],0)).toISOString().slice(0,10);return {explicit:true,from,to,label:"em "+monthName+" de "+y,valid:true}}
 if(/\bhoje\b/.test(t))return {explicit:true,from:now,to:now,label:"hoje",valid:true};
 if(/\bontem\b/.test(t)){const d=isoTime(-1);return {explicit:true,from:d,to:d,label:"ontem",valid:true}}
 const dayNum=t.match(/(?:ultimos?|ultimas?)\s+(\d{1,3})\s+dias?/);
 if(dayNum){const n=Math.min(366,+dayNum[1]);return {explicit:true,from:isoTime(1-n),to:now,label:"nos últimos "+n+" dias",valid:n>0}}
 if(/\b(?:esta|essa|nesta)\s+semana\b/.test(t))return {explicit:true,from:isoTime(-((new Date(now+"T12:00:00Z").getUTCDay()+6)%7)),to:now,label:"nesta semana",valid:true};
 if(/\b(?:este|nesse|neste|atual)\s+mes\b/.test(t))return {explicit:true,from:now.slice(0,7)+"-01",to:now,label:"neste mês",valid:true};
 if(/\b(?:mes passado|mes anterior|ultimo mes)\b/.test(t)){const d=new Date(now+"T12:00:00Z"),y=d.getUTCFullYear(),m=d.getUTCMonth();const first=new Date(Date.UTC(y,m-1,1)),last=new Date(Date.UTC(y,m,0));return {explicit:true,from:first.toISOString().slice(0,10),to:last.toISOString().slice(0,10),label:"no mês passado",valid:true}}
 return null;
}
const has=(t,re)=>re.test(t);
function category(question,snapshot){
 const t=clean(question);
 const cestas=has(t,/\bcest(?:a|as|ao|oes)\b|cest[aã]o|cestas? montadas?/);
 const foodWord=has(t,/aliment|mantiment|comida|produto|arroz|feijao|macarrao|acucar|farinha|leite|oleo|sal\b/);
 const stocks=has(t,/estoqu|saldo|disponiv|quanto temos|quantidade que temos|em deposito/);
 const loss=has(t,/perda|descarte|vencid|estrag|inutiliz/);
 const entrance=has(t,/entrad|recebiment|doa[cç]|recebidos?|chegaram|chegou/);
 const exit=has(t,/sa[ií]da|retirad|distribu|entreg|enviad|foram embora/);
 const summary=has(t,/movimenta[cç]|balan[cç]o|resumo|indicador|estat[ií]stica/);
 if(stocks&&foodWord&&cestas)return "bothStock";
 if(stocks&&foodWord)return "foodStock";
 if(stocks&&cestas)return "basketStock";
 if((entrance&&exit)||(loss&&(entrance||exit)))return "summary";
 if(loss)return "losses";
 if(entrance)return "entries";
 if(exit&&cestas)return "withdrawals";
 if(exit)return "outputs";
 if(has(t,/montagem|montadas?|montou/)&&cestas)return "basketBuilt";
 if(cestas&&has(t,/quant|total|numero|quantas|distribui/))return has(t,/retirad|entreg|distribu/)? "withdrawals":"basketStock";
 if(stocks)return "ambiguousStock";
 if(foodWord&&has(t,/total|quant|existem|temos|ha quantos/))return "foodStock";
 if(summary&&has(t,/ace|alimentos?|cestas?|movimenta|periodo|relatorio|registro/))return "summary";
 return null;
}
function snapshot(){
 const s=window.OfficeACE?.records?.();
 return {connected:!!window.OfficeACE?.connected?.(),data:s?.data||null,coverage:s?.coverage||{},errors:s?.errors||[],syncedAt:s?.syncedAt||null};
}
function requireAccess(s,fields){
 if(!s.connected)return "Para consultar os registros, preciso que o ACE esteja conectado à sua conta. O botão ACE fica nesta tela.";
 if(!s.data)return "O ACE está conectado, mas os registros ainda não foram sincronizados. Vou precisar da sincronização antes de dar números.";
 const missing=fields.filter(k=>!s.coverage[k]);
 if(missing.length){const labels={foods:"Alimentos",entries:"Entradas",outputs:"Saídas",losses:"Perdas",stockAdjustments:"Ajustes de inventário",stocks:"Estoque de cestas",withdrawals:"Retiradas de cestas"};
 return "Não consegui confirmar os dados de "+missing.map(x=>labels[x]||x).join(", ")+". Não vou inventar um total com dados incompletos; é preciso sincronizar esse módulo no ACE.";
 }
 return null;
}
const total=(rows,key="quantidade")=>rows.reduce((s,r)=>s+(Number(r?.[key])||0),0);
const foodName=(d,id)=>String((d.foods||[]).find(f=>String(f.id)===String(id))?.nome||"Alimento não identificado");
function grouped(rows,d){
 const map=new Map();
 for(const r of rows){const label=foodName(d,r.alimento_id),k=clean(label);const entry=map.get(k)||{label,qty:0};entry.qty+=Number(r.quantidade)||0;map.set(k,entry)}
 return [...map.values()].sort((a,b)=>b.qty-a.qty||a.label.localeCompare(b.label,"pt-BR"));
}
function stockRows(period){
 const s=snapshot(),issue=requireAccess(s,["foods","entries","outputs","losses","stockAdjustments"]);
 if(issue)return {error:issue,rows:[],total:null};
 const end=period?.to||isoTime(),data=s.data;
 const amounts=new Map((data.foods||[]).map(f=>[String(f.id),{label:String(f.nome||"Alimento"),unit:String(f.unidade||"unidade"),qty:0}]));
 for(const [key,sign,dateKey] of [["entries",1,"data_entrada"],["outputs",-1,"data_saida"],["losses",-1,"data_perda"],["stockAdjustments",1,"data"]]){
  for(const item of data[key]||[]){const dt=dateOf(item[dateKey]||item.created_at);if(dt&&dt>end)continue;const row=amounts.get(String(item.alimento_id));if(row)row.qty+=sign*(Number(item.quantidade)||0)}
 }
 const rows=[...amounts.values()].map(r=>({...r,qty:Math.max(0,r.qty)})).sort((a,b)=>a.label.localeCompare(b.label,"pt-BR"));
 return {rows,total:rows.reduce((n,r)=>n+r.qty,0),asOf:end};
}
function foodStock(s,period,q){
 const req=requireAccess(s,["foods","entries","outputs","losses","stockAdjustments"]);if(req)return req;
 const to=period?.to||isoTime(),d=s.data;
 const balances=new Map((d.foods||[]).map(f=>[String(f.id),{label:f.nome||"Alimento",unit:f.unidade||"unidade",qty:0}]));
 for(const [key,sign,dateField] of [["entries",1,"data_entrada"],["outputs",-1,"data_saida"],["losses",-1,"data_perda"],["stockAdjustments",1,"data"]]){
  for(const r of d[key]||[]){const dt=dateOf(r[dateField]||r.created_at);if(dt&&dt>to)continue;const v=balances.get(String(r.alimento_id));if(v)v.qty+=sign*(Number(r.quantidade)||0)}
 }
 const rows=[...balances.values()].map(r=>({...r,qty:Math.max(0,r.qty)})).sort((a,b)=>a.label.localeCompare(b.label,"pt-BR"));
 const t=clean(q||""),matched=rows.filter(r=>clean(r.label).length>2&&t.includes(clean(r.label)));
 const selected=matched.length?matched:rows;
 const overall=selected.reduce((n,r)=>n+r.qty,0),count=selected.filter(r=>r.qty>0).length;
 const wantList=/\b(?:lista|liste|listar|detalh|cada|quais|todos|completo|relacione|descrimin|discrimin)/.test(t);
 const leader=(matched.length?selected.map(r=>r.label).join(" e "):"alimentos")+" "+(period?.explicit?"até "+dateText(to):"no estoque atual");
 const heading=(matched.length?"Saldo de "+selected.map(r=>r.label).join(" e "):"Estoque total de alimentos")+(period?.explicit?" até "+dateText(to):" atualmente")+": "+fmt(overall)+" unidades registradas em "+count+" tipo(s) com saldo.";
 const visible=selected.filter(r=>r.qty>0);
 const limit=wantList?65:6;
 const details=visible.slice(0,limit).map(x=>x.label+": "+fmt(x.qty)).join("; ");
 const suffix=visible.length>limit?"; e outros "+(visible.length-limit)+" alimentos (posso listar todos)":"";
 const unitWarning=new Set(selected.map(x=>clean(x.unit))).size>1?" Atenção: há unidades de medida diferentes; o total é a soma numérica registrada no ACE.":"";
 return heading+(details?" "+details+suffix+".":"")+unitWarning;
}
function basketStock(s,q){
 const err=requireAccess(s,["stocks"]);if(err)return err;
 const t=clean(q),rows=(s.data.stocks||[]).filter(r=>!r.oculto_historico),sum=total(rows,"quantidade_disponivel");
 const detail=/por destino|destinos|separad|detalh|tipo de cesta|quais/.test(t);
 if(!detail)return "Neste momento, o ACE registra "+fmt(sum)+" cestas montadas disponíveis. É um saldo de cestas, separado do estoque de alimentos.";
 const by=new Map();for(const r of rows){const k=String(r.destino||"Não definido").trim();by.set(k,(by.get(k)||0)+(Number(r.quantidade_disponivel)||0))}
 return "Cestas disponíveis: "+fmt(sum)+". Por destino: "+[...by].map(([k,v])=>k+" "+fmt(v)).join("; ")+".";
}
function movement(s,kind,period,q){
 const t=clean(q||"");
 const scope=kind==="summary"?[
  /entrad|recebiment|doa[cç]/.test(t)?"entries":null,
  /sa[ií]da/.test(t)&&!/cest/.test(t)?"outputs":null,
  /perda|descarte|vencid/.test(t)?"losses":null,
  /cesta.*retirad|retirad.*cesta|distribu.*cesta/.test(t)?"withdrawals":null
 ].filter(Boolean):[];
 const keys=kind==="summary"?(scope.length?scope:["entries","outputs","losses","withdrawals"]):[kind];
 const err=requireAccess(s,keys.concat(keys.includes("withdrawals")?[]:["foods"]));if(err)return err;
 const d=s.data;
 const defs={entries:["Entradas de alimentos","data_entrada"],outputs:["Saídas de alimentos","data_saida"],losses:["Perdas de alimentos","data_perda"],withdrawals:["Retiradas de cestas","data_retirada"]};
 const from=period?.from||"0000-01-01",to=period?.to||"9999-12-31";
 const view=key=>(d[key]||[]).filter(r=>{const date=dateOf(r[defs[key][1]]||r.created_at);return date>=from&&date<=to});
 const label=period?.explicit?period.label:"em todo o histórico disponível";
 if(kind==="summary")return "Movimentações "+label+": "+keys.map(k=>defs[k][0]+": "+fmt(total(view(k))+" registro(s) de quantidade")).join("; ")+". As retiradas de cestas são separadas das saídas de alimentos.";
 const rows=view(kind),qty=total(rows);
 const name=defs[kind][0];
 const details=kind==="withdrawals"?new Map():null;
 if(details){for(const r of rows){const key=String(r.cesta_nome||"Cesta");details.set(key,(details.get(key)||0)+(Number(r.quantidade)||0))}}
 const foods=kind!=="withdrawals"?grouped(rows,d):[...details].map(([label,qty])=>({label,qty})).sort((a,b)=>b.qty-a.qty);
 const requestedFood=foods.filter(x=>x.label.length>2&&clean(q).includes(clean(x.label)));
 const filtered=requestedFood.length?requestedFood:foods,displayTotal=requestedFood.length?filtered.reduce((n,x)=>n+x.qty,0):qty;
 const askDetail=/por alimento|por tipo|quais|detalh|lista|todos/.test(clean(q));
 const limit=askDetail?60:7;
 return name+" "+label+": "+fmt(displayTotal)+" unidades em "+rows.length+" lançamento(s)"+
  (filtered.length?". "+filtered.slice(0,limit).map(x=>x.label+": "+fmt(x.qty)).join("; ")+(filtered.length>limit?"; mais "+(filtered.length-limit)+" itens":"")+".":".");
}
async function answer(question){
 const categoryId=category(question);
 if(!categoryId)return null;
 const period=periodFrom(question);
 if(period&&!period.valid)return "O período informado tem uma data inválida ou invertida. Confira o dia, mês e ano.";
 const s=snapshot();
 if(categoryId==="ambiguousStock")return "Você quer o estoque de alimentos ou o estoque de cestas? São saldos diferentes no ACE.";
 if(categoryId==="bothStock")return foodStock(s,period,question)+"\n\n"+basketStock(s,question);
 if(categoryId==="foodStock")return foodStock(s,period,question);
 if(categoryId==="basketStock")return basketStock(s,question);
 if(categoryId==="basketBuilt"){
  const err=requireAccess(s,["stocks"]);if(err)return err;
  const rows=(s.data.stocks||[]).filter(r=>{const dt=dateOf(r.data_montagem);return !period||dt>=period.from&&dt<=period.to;});
  return "Cestas montadas "+(period?.label||"no histórico")+": "+fmt(total(rows,"quantidade_montada"))+" unidades registradas. Isso não representa o saldo disponível nem as retiradas.";
 }
 return movement(s,categoryId,period,question);
}
window.AceQuery={clean,periodFrom,category,answer,snapshot,foodStock,stockRows,requireAccess};
})();