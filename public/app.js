/* Escritório IA ACE GEPE — integração apenas de leitura */
(function () {
  "use strict";
  const ACE_URL = "https://jblyzktbngvjqgvejgsa.supabase.co";
  const ACE_KEY = "sb_publishable_tLvr-LHX18qGGjGzkFVs6A_Alh83jMm";
  const ACE_SITE = "https://aceacaodecestas.github.io/GEPE-controle-alimentos-/";
  const defs = {
    recepcao:{name:"Bia",title:"Recepção e assistente pessoal",job:"Atendimento principal por voz, ACE e e-mails",avatar:"👩🏻‍💼",hello:"Oi, Aislan! Pode falar comigo. O que você precisa?"},
    analista:{name:"Clara",title:"Analista ACE",job:"Analisa registros e indicadores",avatar:"👩🏻‍💻",hello:"Eu cuido dos indicadores. Posso comparar entradas, saídas, cestas e perdas no período selecionado."},
    estoque:{name:"Nina",title:"Gestora de Estoque",job:"Consulta cestas disponíveis e perdas",avatar:"👩🏾‍🔧",hello:"Cuido dos dados de estoque. Posso informar o saldo de cestas montadas disponível e as perdas registradas."},
    secretaria:{name:"Lia",title:"Secretaria",job:"Organiza documentos e relatórios",avatar:"👩🏽‍💼",hello:"Sou Lia, da secretaria. Posso ajudar a organizar relatórios e documentos do GEPE."},
    automacao:{name:"Nexo",title:"Automação",job:"Orquestra consultas e fluxos",avatar:"🤖",hello:"Sou responsável pela automação. Nesta primeira versão faço consultas sob demanda. Rotinas programadas e notificações externas ainda exigem uma conexão segura de serviço."},
    coordenador:{name:"Helena",title:"Coordenadora",job:"Organiza o trabalho da equipe",avatar:"👩🏽‍💼",hello:"Olá! Eu coordeno os agentes do escritório. Pergunte por indicadores, destinos, cestas, perdas ou solicite um relatório."}
  };
  const $ = id => document.getElementById(id);
  const fmt = n => n===null||n===undefined?"—":Number(n||0).toLocaleString("pt-BR",{maximumFractionDigits:2});
  const clean = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
  const num = x => Number.isFinite(Number(x)) ? Number(x) : 0;
  const escapeHTML = s => String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const state = {client:null, session:null, agent:"recepcao", period:"30", data:null, coverage:{}, errors:[], syncedAt:null, latestReport:"", activePage:"office", log:[], dialogue:[]};
  let toastTimer;
  function toast(msg,err){let el=document.querySelector(".toast");if(!el){el=document.createElement("div");document.body.appendChild(el)}el.className="toast"+(err?" error":"");el.textContent=msg;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.remove(),5500)}
  function log(action){state.log.unshift({when:new Date().toLocaleString("pt-BR"),action});state.log=state.log.slice(0,60);$("activityLog").innerHTML=state.log.map(x=>'<div class="activity-item"><span>✓ '+escapeHTML(x.action)+'</span><time>'+escapeHTML(x.when)+'</time></div>').join("")}
  function message(text,role){const el=document.createElement("div");el.className="message "+role;el.textContent=text;$("messages").appendChild(el);$("messages").scrollTop=$("messages").scrollHeight;return el}
  function changeAgent(k){if(!defs[k])return;state.agent=k;
    window.dispatchEvent(new CustomEvent("office:agent-selected",{detail:{agent:k}}));const a=defs[k];$("agentAvatar").textContent=a.avatar;$("agentName").textContent=a.name+" · "+a.title;$("agentJob").textContent=a.job;document.querySelectorAll(".agent-link").forEach(el=>el.classList.toggle("active",el.dataset.agent===k));
    // A correspondência só pertence à recepção. Os demais agentes continuam disponíveis para suas tarefas.
    for(const id of ["emailDraftQuick","emailReplyQuick","emailInboxQuick","sourceEmailQuick","sourceAPSQuick","waReportQuick","waConfigQuick"]){const el=$(id);if(el){el.hidden=k!=="recepcao";el.disabled=k!=="recepcao"}}
    message(a.hello,"bot");log("Agente "+a.name+" selecionado")}
  function showPage(k){if(k!=="office")window.BiaExperience?.close?.();state.activePage=k;const pages=["office","indicators","reports","activity"];pages.forEach(p=>$(p+"Section").classList.toggle("hidden",p!==k));document.querySelectorAll("[data-nav]").forEach(el=>el.classList.toggle("active",el.dataset.nav===k));const labels={office:"Sua equipe está trabalhando no escritório 3D.",indicators:"Indicadores do ACE em tempo real sob demanda.",reports:"Relatórios do ACE organizados em um lugar.",activity:"Acompanhe as consultas desta sessão."};$("pageTitle").textContent=labels[k];$("pageSubtitle").textContent=k==="office"?"Selecione um agente, faça uma pergunta ou conecte o ACE para usar os registros reais.":"Os dados vêm das consultas autorizadas ao ACE, sem alterar seus registros."}
  function getDate(v){const d=String(v||"").slice(0,10);return /^\d{4}-\d{2}-\d{2}$/.test(d)?d:""}
  function bound(period){const now=new Date(),start=new Date(now.getFullYear(),now.getMonth(),now.getDate());if(period==="all")return "";if(period==="month"){start.setDate(1)}else{start.setDate(start.getDate()-(period==="7"?6:29))}const y=start.getFullYear();return y+"-"+String(start.getMonth()+1).padStart(2,"0")+"-"+String(start.getDate()).padStart(2,"0")}
  function filtered(items,dateField,period){const start=bound(period);return (items||[]).filter(r=>!start||getDate(r[dateField]||r.created_at)>=start)}
  function sum(arr,key){return arr.reduce((total,row)=>total+num(row[key]),0)}
  function group(items,getName,getValue){const map=new Map();items.forEach(item=>{const raw=String(getName(item)||"Não informado").trim();const normalized=clean(raw)||"nao informado";const key=normalized==="agua fria"?"água fria":normalized==="piedade"?"piedade":normalized==="messejana"?"messejana":normalized==="praia do futuro"?"praia do futuro":normalized;let x=map.get(key);if(!x){x={label:raw,count:0};map.set(key,x)}x.count+=num(getValue(item))});return [...map.values()].sort((a,b)=>b.count-a.count)}
  function metrics(period=state.period){
    if(!state.data)return null;
    const d=state.data,c=state.coverage;
    const entries=filtered(d.entries||[],"data_entrada",period);
    const outputs=filtered(d.outputs||[],"data_saida",period);
    const losses=filtered(d.losses||[],"data_perda",period);
    // Segundo o ACE, cestas_retiradas é a fonte de distribuições reais;
    // cestas_saidas registra o histórico de cestas geradas/movimentadas.
    const withdrawals=filtered(d.withdrawals||[],"data_retirada",period);
    const history=filtered(d.baskets||[],"data_saida",period);
    const basketRows=c.withdrawals?withdrawals:history;
    const foods=new Map((d.foods||[]).map(x=>[String(x.id),x.nome]));
    const origins=new Map((d.origins||[]).map(x=>[String(x.id),x.nome]));
    const available=c.stocks?(d.stocks||[]).filter(x=>!x.oculto_historico).reduce((total,row)=>total+Math.max(0,num(row.quantidade_disponivel)),0):null;
    return {
      period,entries:c.entries?sum(entries,"quantidade"):null,
      outputs:c.outputs?sum(outputs,"quantidade"):null,
      losses:c.losses?sum(losses,"quantidade"):null,
      baskets:c.withdrawals?sum(withdrawals,"quantidade"):null,historyBaskets:c.baskets?sum(history,"quantidade_cestas"):null,
      available,source:c.withdrawals?"retiradas":"indisponível",
      destinations:group(basketRows,x=>x.destino,x=>c.withdrawals?x.quantidade:x.quantidade_cestas),
      foodsLost:group(losses,x=>foods.get(String(x.alimento_id))||"Alimento sem nome",x=>x.quantidade),
      origins:group(entries,x=>origins.get(String(x.origem_id))||"Origem sem nome",x=>x.quantidade),
      counts:{entries:entries.length,outputs:outputs.length,losses:losses.length,baskets:basketRows.length}
    };
  }
  function barList(id,rows){const el=$(id);if(!rows.length){el.className="barlist empty";el.textContent="Nenhum registro encontrado no período.";return}el.className="barlist";const max=Math.max(1,...rows.slice(0,7).map(r=>r.count));el.innerHTML=rows.slice(0,7).map(x=>'<div><div class="bar-name"><span>'+escapeHTML(x.label)+'</span><b>'+fmt(x.count)+'</b></div><div class="track"><div class="fill" style="width:'+Math.max(3,100*x.count/max)+'%"></div></div></div>').join("")}
  function refreshUI(){const m=metrics();if(!m)return;[["kEntries",m.entries],["kOutputs",m.outputs],["kBaskets",m.baskets],["kLosses",m.losses]].forEach(([id,v])=>$(id).textContent=fmt(v));if(state.coverage.withdrawals||state.coverage.baskets)barList("destinations",m.destinations);else $("destinations").textContent="Consulta de destinos indisponível.";
    if(state.coverage.losses)barList("losses",m.foodsLost);else $("losses").textContent="Consulta de perdas indisponível.";$("dataUpdated").textContent="SINCRONIZADO · "+new Date().toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"});$("statusPill").classList.add("connected");$("statusPill").lastChild.textContent=" ACE conectado";}
  async function readAll(table,columns){
    const results=[];
    for(let i=0;i<20;i++){
      let result=await state.client.from(table).select(columns).range(i*500,i*500+499);
      if(result.error && /column.{0,100}(does not exist|not found)|42703/i.test(String(result.error.message||"")+" "+String(result.error.code||""))){
        result=await state.client.from(table).select("*").range(i*500,i*500+499);
      }
      if(result.error)throw new Error(table+": "+result.error.message);
      const rows=result.data||[];
      results.push(...rows);
      if(rows.length<500)break;
      if(i===19)throw new Error("Limite de 10.000 registros atingido em "+table+".");
    }
    return results;
  }
  let aceSyncPromise=null;
  async function sync(){
    if(aceSyncPromise)return aceSyncPromise;
    aceSyncPromise=syncOperation();
    try{return await aceSyncPromise}finally{aceSyncPromise=null}
  }
  async function syncOperation(){
    if(!state.session)return toast("Conecte sua conta ACE antes de sincronizar.",true);
    $("syncBtn").disabled=true;$("refreshBtn").disabled=true;
    try{
      const tasks=[
        ["foods","Alimentos","id,nome,unidade,ativo"],
        ["origins","origens","id,nome"],
        ["entries","entradas","*"],
        ["outputs","saídas","*"],
        ["losses","perdas","*"],
        ["baskets","cestas_saidas","id,cesta_id,cesta_nome,quantidade_cestas,destino,data_saida,created_at"],
        ["withdrawals","cestas_retiradas","*"],
        ["stocks","cestas_estoque","id,cesta_id,cesta_nome,destino,quantidade_disponivel,quantidade_montada,oculto_historico,data_montagem"],
        ["people","Pessoas","id,nome,matrícula,ede,dia_estudo,horario,sede,ativo"],
        ["attendance","presença","data,pessoa_id,present"],
        ["basketModels","cestas","id,nome,imagem,ativo"],
        ["basketItems","cestas_itens","id,cesta_id,alimento_id,quantidade"],
        ["history","historico_movimentacoes","*"],
        ["basketAdjustments","cestas_ajustes","id,estoque_cesta_id,tipo,quantidade,motivo,observacao,destino_anterior,destino_novo,data_ajuste,usuario_id,created_at"],
        ["stockAdjustments","ajustes_estoque","id,inventario_id,data,origem_id,alimento_id,quantidade,usuario_id,created_at"],
        ["movementAudits","auditoria_movimentacoes","*"],
        ["sackTypes","sacos_tipos","id,nome,largura_cm,altura_cm,estoque_minimo,ativo,created_at"],
        ["sackMovements","sacos_movimentacoes","*"],
        ["lossEvidence","perdas_evidencias","id,perda_id,storage_path,expires_at,apagada_em,created_at"],
        ["sackInventoryAdjustments","sacos_ajustes_inventario","*"],
        ["sackInventories","sacos_inventarios","*"],
        ["sackInventoryItems","sacos_inventario_itens","*"],
        ["inventories","inventarios","*"]
      ];
      const list=await Promise.allSettled(tasks.map(t=>readAll(t[1],t[2])));
      const data={},coverage={},errors=[];
      list.forEach((value,i)=>{
        const key=tasks[i][0];
        if(value.status==="fulfilled"){data[key]=value.value;coverage[key]=true}
        else{data[key]=[];coverage[key]=false;errors.push(value.reason.message)}
      });
      if(!coverage.baskets&&!coverage.withdrawals&&!coverage.stocks&&!coverage.foods){
        state.data=null;state.coverage={};state.errors=errors;
        throw new Error("Não consegui ler os registros de cestas. "+errors.filter(e=>/cestas_/.test(e)).join(" | "));
      }
      state.data=data;state.coverage=coverage;state.errors=errors;state.syncedAt=Date.now();
      window.dispatchEvent(new CustomEvent("office:ace-status",{detail:{connected:true,loaded:true}}));
      refreshUI();
      log("Consulta ACE: "+tasks.filter(t=>coverage[t[0]]).map(t=>t[1]).join(", "));
      toast(errors.length?"Registros do ACE sincronizados; alguns módulos não responderam.":"ACE sincronizado!");
      if(errors.length)message("Aislan, já consigo consultar as áreas disponíveis do ACE. Outros módulos ainda não responderam; não vou apresentar números incompletos.","bot");
    }catch(e){
      toast(e.message,true);
      message("Não consegui atualizar os registros do ACE. A sessão pode continuar conectada, mas não vou informar números de módulos que não responderam.","bot");
    }finally{$("syncBtn").disabled=false;$("refreshBtn").disabled=false}
  }
  async function login(){const email=$("aceEmail").value.trim(),password=$("acePassword").value;if(!email||!password)return toast("Informe seu e-mail e a senha do ACE.",true);$("loginBtn").disabled=true;$("loginBtn").textContent="Conectando...";try{const {data,error}=await state.client.auth.signInWithPassword({email,password});if(error)throw error;state.session=data.session;setConnected(data.session);$("acePassword").value="";await sync()}catch(e){toast("Não foi possível entrar no ACE: "+e.message,true)}finally{$("loginBtn").disabled=false;$("loginBtn").textContent="Conectar ao ACE"}}
  function setConnected(session){state.session=session;const connected=!!session;window.dispatchEvent(new CustomEvent("office:ace-status",{detail:{connected}}));$("loginForm").classList.toggle("hidden",connected);$("connectedBox").classList.toggle("hidden",!connected);$("connectedEmail").textContent=session?.user?.email||"Conta ACE autenticada";$("connectionState").textContent=connected?"Autenticado":"Desconectado";$("connectionState").classList.toggle("ok",connected);if(!connected){state.data=null;state.coverage={};state.syncedAt=null;state.latestReport="";["kEntries","kOutputs","kBaskets","kLosses"].forEach(k=>$(k).textContent="—");$("destinations").textContent="Conecte o ACE para exibir os dados reais.";$("losses").textContent="Conecte o ACE para exibir os dados reais.";$("dataUpdated").textContent="AGUARDANDO CONEXÃO";$("statusPill").classList.remove("connected");$("statusPill").lastChild.textContent=" ACE desconectado";$("downloadReport").disabled=true}}
  async function logout(){await state.client.auth.signOut();setConnected(null);log("Sessão ACE desconectada");toast("Conexão encerrada.")}
  function textReport(m){const title={7:"últimos 7 dias",30:"últimos 30 dias",month:"este mês",all:"todo o período"}[m.period]||"período selecionado";return ["RELATÓRIO GERENCIAL ACE — GEPE","Período: "+title,"Gerado em: "+new Date().toLocaleString("pt-BR"),"Fonte: registros autorizados no Supabase do ACE","", "Entradas (unidades): "+fmt(m.entries),"Saídas de alimentos (unidades): "+fmt(m.outputs),"Perdas (unidades): "+fmt(m.losses),"Cestas distribuídas: "+fmt(m.baskets),"Cestas montadas disponíveis (saldo atual): "+fmt(m.available),"", "DESTINOS DAS CESTAS",...(m.destinations.length?m.destinations.map(x=>x.label+": "+fmt(x.count)):["Sem registros no período"]),"", "ALIMENTOS COM MAIOR PERDA",...(m.foodsLost.length?m.foodsLost.slice(0,10).map(x=>x.label+": "+fmt(x.count)):["Sem registros no período"]),"", "ORIGENS DAS ENTRADAS",...(m.origins.length?m.origins.slice(0,10).map(x=>x.label+": "+fmt(x.count)):["Sem registros no período"]),"","Nota: o saldo de cestas montadas é atual e independe do filtro de datas; não representa estoque físico de alimentos.","Documento de consulta. Não altera dados originais."].join("\n")}
  function stockSummary(){
    if(!state.session)return null;
    if(!state.data||!state.coverage.stocks)return null;
    const stocks=(state.data.stocks||[]).filter(x=>!x.oculto_historico&&num(x.quantidade_disponivel)>0);
    const total=stocks.reduce((n,row)=>n+num(row.quantidade_disponivel),0);
    const destinations=group(stocks,row=>String(row.destino||"").trim()||"Sem destino informado",row=>row.quantidade_disponivel);
    const date=new Intl.DateTimeFormat("pt-BR",{dateStyle:"short",timeStyle:"short",timeZone:"America/Fortaleza"}).format(new Date());
    return ["GEPE • ESTOQUE ATUAL DE CESTAS","Consulta: "+date,
      "Cestas montadas disponíveis: "+fmt(total),"",
      "DESTINOS DAS CESTAS DISPONÍVEIS",
      ...(destinations.length?destinations.map(item=>"• "+item.label+": "+fmt(item.count)+" cestas"):["Nenhuma cesta montada disponível"]),
      "","Fonte: saldo atual no ACE, sem filtro de 30 dias.",
      "Consulta de leitura — não comprova entrega ou retirada."].join("\n");
  }
  function generateReport(){const m=metrics();if(!m){toast("Conecte e sincronize o ACE para emitir o relatório.",true);return null}state.latestReport=textReport(m);$("reportPreview").textContent=state.latestReport;$("downloadReport").disabled=false;log("Relatório gerencial ACE gerado");return m}
  function downloadReport(){const m=metrics();if(!m)return;const rows=[["Categoria","Descrição","Quantidade","Período"],["Indicador","Entradas de alimentos",m.entries,m.period],["Indicador","Saídas de alimentos",m.outputs,m.period],["Indicador","Perdas de alimentos",m.losses,m.period],["Indicador","Cestas distribuídas",m.baskets,m.period],["Indicador","Cestas disponíveis hoje",m.available,"saldo atual"],...m.destinations.map(x=>["Destino",x.label,x.count,m.period]),...m.foodsLost.map(x=>["Perda",x.label,x.count,m.period]),...m.origins.map(x=>["Origem",x.label,x.count,m.period])];const csv="\uFEFF"+rows.map(row=>row.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(";")).join("\r\n");const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="relatorio_ace_escritorio_ia.csv";a.click();URL.revokeObjectURL(url);log("Relatório CSV exportado")}
  function describe(arr,max=6){return arr.length?arr.slice(0,max).map(x=>x.label+": "+fmt(x.count)).join("\n"):"Nenhum registro no período."}
  // O foco da Bia é responder ao pedido exato, de forma natural.
  // O ACE é a única fonte de números; sem login não existem respostas presumidas.
  function periodFromQuestion(t){
    if(/hoje/.test(t))return "today";
    if(/ontem/.test(t))return "yesterday";
    if(/7 dias|esta semana|essa semana|ultima semana|semana passada/.test(t))return "7";
    if(/30 dias|ultimo mes/.test(t))return "30";
    if(/este mes|mes atual/.test(t))return "month";
    if(/todo periodo|todos os tempos|historico completo|desde o inicio|sempre/.test(t))return "all";
    return state.period;
  }
  function dateInACE(iso){
    return String(iso||"").slice(0,10);
  }
  function todayFortaleza(offsetDays=0){
    const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Fortaleza",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
    const values=Object.fromEntries(parts.map(p=>[p.type,p.value]));
    const utc=new Date(Date.UTC(Number(values.year),Number(values.month)-1,Number(values.day)));
    utc.setUTCDate(utc.getUTCDate()+offsetDays);
    return utc.toISOString().slice(0,10);
  }
  function aceBasketRows(){
    const d=state.data||{};
    return [
      ...(d.baskets||[]).map(r=>({source:"historico",id:r.id,cestaNome:r.cesta_nome||"",cestaId:r.cesta_id,destino:r.destino||"",date:String(r.data_saida||r.created_at||"").slice(0,10),qty:num(r.quantidade_cestas)})),
      ...(d.withdrawals||[]).map(r=>({source:"retirada",id:r.id,cestaNome:r.cesta_nome||"",cestaId:r.cesta_id,destino:r.destino||"",date:String(r.data_retirada||r.created_at||"").slice(0,10),qty:num(r.quantidade)})),
      ...(d.stocks||[]).map(r=>({source:"estoque",id:r.id,cestaNome:r.cesta_nome||"",cestaId:r.cesta_id,destino:r.destino||"",date:String(r.data_montagem||"").slice(0,10),qty:num(r.quantidade_montada)}))
    ].filter(r=>r.destino||r.cestaNome);
  }
  function basketScope(question,rows,allByDefault=false){
    const t=clean(question);
    const iso=t.match(/\b(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{4}))?\b/);
    if(iso){
      const yyyy=Number(iso[3]||todayFortaleza().slice(0,4));
      const date=String(yyyy).padStart(4,"0")+"-"+iso[2].padStart(2,"0")+"-"+iso[1].padStart(2,"0");
      return {rows:rows.filter(r=>r.date===date),label:"em "+iso[1]+"/"+iso[2]+"/"+yyyy,explicit:true};
    }
    const months=["janeiro","fevereiro","marco","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];
    const spokenDate=t.match(/\b(?:dia\s+)?(\d{1,2})\s+de\s+(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)(?:\s+de\s+(20\d{2}))?\b/);
    if(spokenDate){
      const yyyy=spokenDate[3]||todayFortaleza().slice(0,4);
      const date=yyyy+"-"+String(months.indexOf(spokenDate[2])+1).padStart(2,"0")+"-"+spokenDate[1].padStart(2,"0");
      return {rows:rows.filter(r=>r.date===date),label:"em "+spokenDate[1]+" de "+spokenDate[2],explicit:true};
    }
    const mIndex=months.findIndex(m=>new RegExp("\\b"+m+"\\b").test(t));
    if(mIndex>=0){
      const yyyy=(t.match(/\b20\d{2}\b/)||[])[0]||todayFortaleza().slice(0,4);
      const prefix=yyyy+"-"+String(mIndex+1).padStart(2,"0")+"-";
      return {rows:rows.filter(r=>r.date.startsWith(prefix)),label:"em "+months[mIndex]+" de "+yyyy,explicit:true};
    }
    if(/\bhoje\b|\bontem\b/.test(t)){
      const yesterday=/\bontem\b/.test(t),date=todayFortaleza(yesterday?-1:0);
      return {rows:rows.filter(r=>r.date===date),label:yesterday?"ontem":"hoje",explicit:true};
    }
    const namedWindow=/\b(7 dias|30 dias|esta semana|essa semana|ultima semana|semana passada|ultimo mes|este mes|mes atual|todo periodo|historico completo|desde o inicio)\b/.test(t);
    if(!namedWindow&&allByDefault)return {rows,label:"no histórico",explicit:false};
    const period=periodFromQuestion(t);
    if(period==="month"){
      const prefix=todayFortaleza().slice(0,7)+"-";
      return {rows:rows.filter(r=>r.date.startsWith(prefix)),label:"neste mês",explicit:namedWindow};
    }
    if(period==="7"||period==="30"){
      const low=todayFortaleza(-Number(period)+1);
      return {rows:rows.filter(r=>r.date>=low),label:period==="7"?"nesta semana":"nos últimos 30 dias",explicit:namedWindow};
    }
    return {rows,label:"no histórico",explicit:namedWindow};
  }
  function destinationAnswer(question){
    const t=clean(question);
    if(!/\bdestin|para onde|onde (?:foram|foi|entreg|mand|envi)|local de entrega/.test(t))return null;
    if(!state.session)return "Para conferir o destino, conecte sua conta ACE pelo botão aqui na tela.";
    if(!state.data)return "Ainda não consegui sincronizar as cestas do ACE. Toque em Sincronizar e tente de novo.";
    const all=aceBasketRows();
    if(!all.length){
      return "Consegui acessar o ACE, mas não encontrei registros de cestas com destino. Vou precisar conferir a sincronização.";
    }
    // A pergunta pode conter o NOME DA CESTA, que NÃO é o nome do destino.
    const names=[...new Map(all.filter(r=>r.cestaNome).map(r=>[clean(r.cestaNome),r.cestaNome])).entries()]
      .filter(([key])=>key.length>2&&t.includes(key)).sort((a,b)=>b[0].length-a[0].length);
    const basketName=names[0]?.[1]||null;
    const basketSubject=basketName?(/^cesta\b/i.test(basketName)?"A "+basketName:"A cesta "+basketName):null;
    const based=basketName?all.filter(r=>clean(r.cestaNome)===clean(basketName)):all;
    const scope=basketScope(question,based,!!basketName);
    const rows=scope.rows;
    if(!rows.length){
      return basketName?"Não encontrei saída de "+basketName+" "+scope.label+".":"Não achei saídas com destino "+scope.label+".";
    }
    const wantsDistribution=/retirad|entreg|distribu/.test(t);
    const sourcePriority=wantsDistribution?["retirada","historico","estoque"]:["historico","retirada","estoque"];
    const chosen=sourcePriority.map(source=>rows.filter(r=>r.source===source&&r.destino.trim())).find(list=>list.length)||[];
    if(!chosen.length)return "Encontrei a cesta, mas ela está sem destino informado no ACE.";
    const places=group(chosen,r=>r.destino,r=>r.qty||1);
    const qtyAsked=/quantas|quantidade|numero|total|mais cestas|mais entregas/.test(t);
    const fromStock=chosen[0].source==="estoque";
    if(places.length===1){
      const dest=places[0].label;
      if(fromStock)return basketName?"No estoque, "+basketSubject+" está associada ao destino "+dest+". Não encontrei uma saída para confirmar a entrega.":"O destino registrado no estoque é "+dest+". Ainda não confirmei a entrega.";
      if(basketName)return clean(basketName)===clean(dest)?"O destino foi "+dest+(qtyAsked?", com "+fmt(places[0].count)+" cestas":"")+".":basketSubject+" foi para "+dest+(qtyAsked?", com "+fmt(places[0].count)+" cestas":"")+".";
      return "O destino foi "+dest+(qtyAsked?", com "+fmt(places[0].count)+" cestas":"")+".";
    }
    const choices=places.slice(0,5).map(p=>p.label+(qtyAsked?" ("+fmt(p.count)+" cestas)":""));
    if(basketName&&!scope.explicit)return basketSubject+" aparece com destinos diferentes: "+choices.join(", ")+". Você quer saber de qual data?";
    const subject=basketName?basketSubject+" teve estes destinos":"Os destinos "+scope.label+" foram";
    return subject+": "+choices.join(", ")+(places.length>5?" e mais "+(places.length-5)+" destinos":"")+".";
  }
  function socialReply(question){
    let t=clean(question).replace(/[!?.,;:]+/g," ").replace(/\s+/g," ").trim();
    t=t.replace(/^(?:bia|caio|nina|lia|nexo|atlas)(?:\s+|$)/,"").replace(/(?:^|\s)(?:bia|caio|nina|lia|nexo|atlas)$/,"").trim();
    if(!t)return null;
    const agent=defs[state.agent]?.name||"Bia";
    const thanks=/^(?:(?:muito|muitissimo)\s+)?(?:obrigad[oa]|brigad[oa]|valeu|agradecid[oa]|gratidao|agradeco)(?:\b|$)/.test(t)
       || /^(?:agradeco|agradecido|gratidao)\s+(?:por|pela|pelo)\b/.test(t);
    if(thanks && t.length<110){
      return state.agent==="recepcao"
        ?"De nada, Aislan! Fico contente em ajudar. Precisando, é só me chamar."
        :"Por nada, Aislan! "+agent+" à disposição.";
    }
    if(/^(?:perfeito|excelente|otimo|maravilha|muito bom|show|show de bola|massa|top|beleza|fechou|combinado|certo|entendi|ok|tudo certo|ta bom|ta certo|parabens|mandou bem|bom trabalho)(?:\s+(?:mesmo|viu|demais|gostei|por aqui))?$/.test(t)
       || /^(?:voce arrasou|voce e demais|voce e muito boa|voce e muito bom|adorei sua resposta|gostei da sua resposta)/.test(t)){
      return state.agent==="recepcao"
       ?"Que bom que gostou, Aislan! Vamos seguindo, uma coisa de cada vez. 😊"
       :"Valeu, Aislan! Conte comigo.";
    }
    if(/^(?:desculpa|me desculpa|foi mal|perdao|desculpe)(?:\s+.*)?$/.test(t)&&t.length<80){
      return "Tudo certo, Aislan! Pode falar comigo à vontade.";
    }
    if(/^(?:tchau|ate logo|ate mais|falou|a gente se fala|ate depois)(?:\s+.*)?$/.test(t)&&t.length<80)
      return "Até mais, Aislan! Quando precisar, estarei por aqui.";
    if(/^(?:por favor|me escuta|ta me ouvindo|voce esta me ouvindo|esta ai|ta ai)$/.test(t))
      return "Estou ouvindo, Aislan! Pode falar.";
    return null;
  }
  function sectorDialogue(question){
    const t=clean(question).replace(/[!?.,;:]+$/,"").trim();
    const agents={
      analista:{name:"Clara",title:"análise de dados",intro:"Eu analiso os indicadores do ACE, comparo entradas, saídas e perdas e ajudo a entender os números.",tone:"Por aqui tudo certo! Tô de olho nos indicadores.",work:"Os relatórios estão movimentados, mas eu não me canso como uma pessoa. Prefiro entregar os números certinhos."},
      estoque:{name:"Nina",title:"estoque",intro:"Eu acompanho as cestas montadas, os saldos atuais e os destinos, sem misturar estoque com entregas.",tone:"Tudo ótimo por aqui! Tô cuidando do controle do estoque.",work:"No estoque, sempre tem detalhe pra conferir. Fico de olho nas quantidades e nos destinos para ninguém se confundir."},
      secretaria:{name:"Lia",title:"secretaria",intro:"Eu organizo documentos, preparo resumos e ajudo com as mensagens da equipe.",tone:"Tudo bem! Estou organizando a documentação do escritório.",work:"Tem correspondência e relatório pra organizar, mas o bom é poder ajudar sem perder nenhum detalhe."},
      automacao:{name:"Nexo",title:"automações",intro:"Eu ajudo a desenhar fluxos para avisos, relatórios e integração entre sistemas, quando os serviços estão autorizados.",tone:"Tudo funcionando por aqui! Estou pronto para organizar uma automação.",work:"As rotinas exigem atenção, mas eu sou um agente virtual. Só posso executar integrações que estiverem devidamente conectadas."},
      coordenador:{name:"Helena",title:"coordenação",intro:"Eu coordeno os agentes e encaminho consultas do ACE, relatórios e tarefas para cada setor.",tone:"Tudo certo por aqui! Estou acompanhando o trabalho da equipe.",work:"Coordenar seis setores dá trabalho, viu! Mas minha função é organizar as prioridades e facilitar o seu dia."}
    };
    const a=agents[state.agent];if(!a)return null;
    if(/como (?:esta|ta|vai) (?:o|seu) setor|como anda (?:o|seu) setor|novidades (?:do|no) setor/.test(t)){
      if(state.agent==="estoque"){
        const m=state.data?metrics("all"):null;
        return m?.available!=null?"Temos "+fmt(m.available)+" cestas disponíveis no estoque agora. Quer conferir os destinos?":"Estou conferindo os lotes; para te dar os números atuais, conecte o ACE.";
      }
      if(state.agent==="analista"){
        const m=state.data?metrics("30"):null;
        return m?.baskets!=null?"Nos últimos 30 dias, o ACE registra "+fmt(m.baskets)+" cestas retiradas. Posso detalhar os destinos e as perdas.":"Tenho os painéis preparados, mas preciso do ACE sincronizado para analisar os números sem adivinhar.";
      }
      return a.intro;
    }

    if(/^(oi|ola|opa|bom dia|boa tarde|boa noite|e ai|tudo bem)$/.test(t))return "Oi, Aislan! "+a.tone+" Como posso te ajudar?";
    if(/como (voce |vc |tu )?(ta|esta|vai)|voce (ta|esta) bem|tudo bem com voce|como esta seu dia/.test(t))
      return a.tone+" E você, tudo tranquilo?";
    if(/trabalha muito|trabalha demais|muito servico|cansad|se cansa|fica cansad|ta ocupado/.test(t))return a.work;
    if(/quem e voce|qual seu nome|o que (?:voce |vc )?faz|qual (?:e )?sua funcao|qual (?:e )?seu trabalho|pra que serve seu setor/.test(t))return "Eu sou "+a.name+", do setor de "+a.title+". "+a.intro;
    if(/como vai seu setor|como esta seu setor|o que acontece no seu setor|alguma novidade|quais novidades/.test(t)){
       if(state.agent==="estoque"){
         const m=state.data?metrics("all"):null;
         return m?.available!=null?"No estoque temos "+fmt(m.available)+" cestas disponíveis neste momento. Quer que eu confira os destinos?":"O setor cuida dos saldos e destinos. Para eu trazer os números de hoje, conecte o ACE.";
       }
       if(state.agent==="analista"){
         const m=state.data?metrics("30"):null;
         return m?.baskets!=null?"Nos últimos 30 dias houve "+fmt(m.baskets)+" retiradas de cestas registradas. Quer olhar as perdas também?":"Estou pronto para analisar as movimentações. Preciso do ACE sincronizado para trazer números confiáveis.";
       }
       return a.intro;
    }
    if(/^(obrigad[oa]|valeu|perfeito|beleza|show)$/.test(t))return "Por nada, Aislan! Pode contar comigo.";
    if(/conta uma piada|conte uma piada/.test(t))return a.name==="Clara"?"A analista resolveu dormir cedo… mas o relatório tinha outras planilhas! 😄":"O que uma cesta disse pra outra? Nossa, estamos cheias de compromissos! 😄";
    if(/voce gosta do que faz|gosta do trabalho|voce dorme|tem familia|voce e humano/.test(t))
      return "Eu sou um agente virtual, então não tenho vida pessoal como uma pessoa. Mas gosto de manter a conversa leve e ajudar você no que precisar.";
    return null;
  }
  function naturalDialogue(question){
    if(state.agent!=="recepcao")return sectorDialogue(question);
    const t=clean(question).replace(/[!?.,;:]+$/,"").trim();
    if(!t)return null;
    if(/\b(destin\w*|cest\w*|estoqu\w*|perd\w*|relatori\w*|moviment\w*|e-?mails?|retirad\w*|origem\w*|entrad\w*|said\w*|distribui\w*)\b/.test(t))return null;
    const last=state.dialogue[state.dialogue.length-1];
    if(/^(oi|ola|opa|e ai|bom dia|boa tarde|boa noite|oi tudo bem|ola tudo bem|bom dia bia|boa tarde bia|boa noite bia)$/.test(t))
      return "Oi! Que bom falar com você. Como tá seu dia?";
    if(/como (voce |vc |tu )?(esta|ta|vai)|(?:voce|vc|tu) (esta|ta) bem|tudo (bem|certo) com (voce|vc|tu)|como andam as coisas|como foi seu dia|como (voce|vc) passou o dia/.test(t))
      return "Tô bem por aqui, pronta pra te ajudar. E você, como tá?";
    if(/^(e voce|e vc|e tu|e com voce|voce tambem)$/.test(t))
      return "Por aqui tá tudo em ordem! Quer bater um papo ou resolver alguma coisa do GEPE?";
    if(/(?:voce|vc|tu) trabalha muito|trabalha demais|muito trabalho|ta trabalhando muito|muito ocupad|anda ocupada|voce vive trabalhando|tem muito servico|cansad|voce se cansa|fica cansada/.test(t))
      return "Tem bastante coisa pra organizar, viu! Mas eu não me canso como uma pessoa. O bom é poder te ajudar sem enrolação. E seu dia, tá puxado?";
    if(/^(to bem|estou bem|tudo bem|ta tudo bem|bem|otimo|estou otimo|tranquilo|tudo tranquilo|foi bom|foi tranquilo)$/.test(t))
      return "Que bom! Fico contente. Quer conversar mais um pouco ou tem alguma coisa que eu possa fazer?";
    if(/^(to cansado|estou cansado|dia corrido|ta puxado|muito cansado|to exausto|estou exausto)$/.test(t))
      return "Imagino, dia puxado cansa mesmo. Quer conversar um pouco ou prefere que eu resolva alguma tarefa pra você?";
    if(/^(obrigado|obrigada|valeu|muito obrigado|brigado|agradecido|show|perfeito|beleza)$/.test(t))
      return "Imagina! Pode contar comigo.";
    if(/quem e voce|qual seu nome|o que voce faz|qual e seu trabalho|voce e humana|voce e uma pessoa/.test(t))
      return "Sou a Bia, sua assistente virtual aqui na recepção. Gosto de deixar as coisas práticas: converso com você, consulto o ACE e preparo relatórios e e-mails.";
    if(/voce dorme|voce tem sono|precisa descansar/.test(t))
      return "Dormir não faz parte da minha rotina, não! Sou uma assistente virtual, então estou disponível quando você abre o escritório.";
    if(/voce gosta de conversar|podemos conversar|vamos conversar|quero conversar|bater papo|conta uma novidade/.test(t))
      return "Claro! Me conta como foi seu dia. Pode falar à vontade.";
    if(/conta uma piada|conte uma piada|me faz rir|tem uma piada/.test(t))
      return "Por que o computador foi tomar café? Porque estava com muitos processos abertos! Tá, essa foi de TI mesmo. 😄";
    if(/voce me conhece|sabe meu nome|qual e meu nome/.test(t))
      return "Claro que sei! Você é o Aislan, que organiza esse escritório comigo.";
    if(/^(nao|nao muito|mais ou menos|nem tanto|nada bem)$/.test(t) && last && /como ta|como tá|seu dia/.test(clean(last.answer)))
      return "Poxa, sinto muito que seu dia esteja assim. Quer me contar o que aconteceu? Tô aqui pra ajudar.";
    return null;
  }
  function stockDestinationAnswer(question){
    const t=clean(question);
    if(/alimento|mantimento|produto/.test(t)&&!/cest/.test(t))return null;
    const explicitlyAvailable=/(disponiv|em estoque|estoque de cestas|cestas montadas|cestas prontas|cestas que temos|cestas restantes|ainda temos|sobraram|separadas para|cestas reservadas|cestas prontinhas|cestas preparadas|cestas separadas)/.test(t);
    const explicitlyHistorical=/(ultim[oa]s?\s+\d+\s+dias|30 dias|7 dias|esta semana|semana passada|mes passado|mes anterior|distribuid|entregues|retiradas|foram entreg|ja sairam|saidas realizadas|historico|periodo|em outubro|em novembro|em dezembro|em setembro|ontem|passado)/.test(t);
    const asksAboutStocks=/(destin|para onde|onde (?:vai|vao|estao|ficaram)|quem vai receber|qual comunidade)/.test(t);
    // Sem dizer 'disponíveis', o usuário costuma citar a quantidade do saldo atual.
    // Perguntas sobre retiradas / período explícito continuam no histórico.
    const hasCestas=/cest[ao]s?|montad|lotes?/.test(t);
    const mentionsCount=/\b\d{1,5}\s+(?:cestas?|montadas?|disponiveis?|lotes?)\b/.test(t);
    const genericCurrent=asksAboutStocks&&hasCestas&&!explicitlyHistorical&&
      (mentionsCount||/(?:das|dessas|destas|as|qual)\s+cestas/.test(t));
    if(!explicitlyAvailable&&!genericCurrent)return null;
    if(!state.session)return "Pra conferir as cestas disponíveis, abra a conexão ACE no botão 🔐 ACE.";
    if(!state.data||!state.coverage.stocks)return "Não consegui consultar o estoque atual de cestas no ACE. Toque em 🔐 ACE para sincronizar.";
    const stocks=(state.data.stocks||[]).filter(r=>!r.oculto_historico&&num(r.quantidade_disponivel)>0);
    const total=stocks.reduce((a,r)=>a+num(r.quantidade_disponivel),0);
    if(!total)return "No ACE, não há cestas montadas disponíveis neste momento.";
    const quantities=Array.from(t.matchAll(/\b(\d{1,5})\b/g)).map(x=>Number(x[1]));
    const mentionedQty=quantities.find(x=>x>0 && x<10000);
    const requestedName=[...new Set(stocks.map(r=>String(r.cesta_nome||"").trim()).filter(Boolean))]
      .sort((a,b)=>b.length-a.length).find(name=>t.includes(clean(name)))||"";
    const matching=requestedName?stocks.filter(r=>clean(r.cesta_nome)===clean(requestedName)):stocks;
    if(!matching.length)return "Não encontrei cestas disponíveis com esse nome no estoque atual.";
    const available=matching.reduce((a,r)=>a+num(r.quantidade_disponivel),0);
    const byDestination=group(matching,r=>String(r.destino||"").trim()||"Sem destino definido",r=>r.quantidade_disponivel);
    const prefix=requestedName?"da cesta "+requestedName+" ":"";
    const qualifier=requestedName?" da cesta "+requestedName:"";
    const mismatch=mentionedQty!=null && mentionedQty!==available?
      "Conferi o estoque atual: encontrei "+fmt(available)+" cestas disponíveis"+qualifier+", não "+fmt(mentionedQty)+". ":"";
    if(!asksAboutStocks&&!(t.includes("destino")||t.includes("destinos"))){
      return mismatch||"Temos "+fmt(available)+" cestas "+prefix+"disponíveis no ACE.";
    }
    if(byDestination.length===1){
      const item=byDestination[0];
      if(clean(item.label)==="sem destino definido"){
        return mismatch||"Encontrei "+fmt(available)+" cestas disponíveis, mas elas ainda estão sem destino definido no ACE.";
      }
      return mismatch||"As "+fmt(available)+" cestas disponíveis"+qualifier+" estão destinadas a "+item.label+".";
    }
    const described=byDestination.slice(0,7).map(x=>fmt(x.count)+" para "+x.label).join(", ");
    return mismatch+ "As "+fmt(available)+" cestas disponíveis"+qualifier+" estão assim: "+described+
      (byDestination.length>7?", e outros destinos registrados":"")+".";
  }

  // Consultas operacionais do ACE são calculadas no banco; o Gemini não gera totais.
  // Uma data explícita prevalece sobre o filtro visual de 30 dias.
  function exactACERequestedDate(raw){
    const q=clean(raw).replace(/[,;]+/g," ").replace(/\s+/g," ").trim();
    let m=q.match(/\b(20\d{2})[\s\/.\-]+(0?[1-9]|1[0-2])[\s\/.\-]+([12]?\d|3[01])\b/);
    let year,month,day;
    if(m){year=+m[1];month=+m[2];day=+m[3]}
    else {
      m=q.match(/\b([12]?\d|3[01])[\s\/.\-]+(0?[1-9]|1[0-2])[\s\/.\-]+(20\d{2})\b/);
      if(m){day=+m[1];month=+m[2];year=+m[3]}
      else {
        const months=["janeiro","fevereiro","marco","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];
        m=q.match(/\b(?:dia\s+)?([12]?\d|3[01])\s+(?:de\s+)?(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)(?:\s+(?:de\s+)?(20\d{2}))?\b/);
        if(m){day=+m[1];month=months.indexOf(m[2])+1;year=+(m[3]||todayFortaleza().slice(0,4))}
      }
    }
    if(!year&&/\b(hoje|ontem)\b/.test(q))return todayFortaleza(/\bontem\b/.test(q)?-1:0);
    if(!year)return null;
    const dt=new Date(Date.UTC(year,month-1,day));
    if(dt.getUTCFullYear()!==year||dt.getUTCMonth()+1!==month||dt.getUTCDate()!==day)return "invalid";
    return dt.toISOString().slice(0,10);
  }
  const aceExactCategories={
    entries:{table:"entradas",date:"data_entrada",select:"id,data_entrada,alimento_id,quantidade,origem_id,created_at",label:"entradas de alimentos",quantity:"quantidade",name:"alimento_id"},
    outputs:{table:"saídas",date:"data_saida",select:"id,data_saida,alimento_id,quantidade,created_at",label:"saídas de alimentos",quantity:"quantidade",name:"alimento_id"},
    losses:{table:"perdas",date:"data_perda",select:"id,data_perda,alimento_id,quantidade,created_at",label:"perdas de alimentos",quantity:"quantidade",name:"alimento_id"},
    withdrawals:{table:"cestas_retiradas",date:"data_retirada",select:"id,data_retirada,cesta_nome,destino,quantidade,created_at",label:"cestas retiradas",quantity:"quantidade",name:"cesta_nome"}
  };
  function nextACEDate(date){
    const d=new Date(date+"T12:00:00Z");
    d.setUTCDate(d.getUTCDate()+1);
    return d.toISOString().slice(0,10);
  }
  async function readACEExactDate(key,date){
    const cfg=aceExactCategories[key];
    if(!cfg)throw Error("Módulo desconhecido.");
    const rows=[],next=nextACEDate(date);
    for(let page=0;page<100;page++){
      let result=await state.client.from(cfg.table).select(cfg.select).gte(cfg.date,date).lt(cfg.date,next).order(cfg.date,{ascending:true}).range(page*500,page*500+499);
      if(result.error&&/42703|column.{0,100}(?:does not exist|not found)/i.test(String(result.error.code||"")+" "+String(result.error.message||""))){
        result=await state.client.from(cfg.table).select("*").gte(cfg.date,date).lt(cfg.date,next).order(cfg.date,{ascending:true}).range(page*500,page*500+499);
      }
      if(result.error)throw new Error("Não consegui consultar "+cfg.label+" na data solicitada. Verifique as permissões e a sincronização do módulo no ACE.");
      const batch=result.data||[];
      rows.push(...batch);
      if(batch.length<500)return rows;
    }
    throw new Error("Há mais de 50 mil registros nessa data. Não vou apresentar um total incompleto.");
  }
  async function exactACEAnswer(question){
    const q=clean(question);
    const relates=/(aliment|cest|entrad|entraram|entrou|receb|cheg|doa[cç]|sa[ií]d|sairam|saiu|perd|descart|retirad|distrib|moviment|estoqu|inventari|relator)/.test(q);
    if(!relates)return null;
    const date=exactACERequestedDate(question);
    if(date===null){
      // Evitar respostas do Gemini baseadas no resumo de 30 dias quando há datas não reconhecidas.
      if(/\b(?:dia|data)\s+(?:\d{1,2}|quatorze|quinze)\b/.test(q)&&/\b(?:entrad|entrou|receb|alimento|cest|sa[ií]d|perd)\b/.test(q))
        return "Aislan, preciso entender a data exata. Pode repetir no formato dia/mês/ano, por exemplo 14/11/2026?";
      return null;
    }
    if(date==="invalid")return "Aislan, a data informada não existe no calendário. Pode repetir dia, mês e ano?";
    if(/historico\s+de\s+estoque|estoque\s+(?:de|em|no dia)|saldo\s+(?:de|em|no dia)|invent[aá]rio\s+(?:em|do dia)/.test(q)){
      return "Aislan, a consulta de estoque histórico exige os registros de inventário e ajustes do ACE; não vou apresentar o saldo atual como se fosse daquela data.";
    }
    const basket=/(cest|lote de cesta)/.test(q);
    const isLoss=/(perd|descart|vencid)/.test(q);
    const isOut=/(sa[ií]d|sairam|saiu|distribu|retirad|entreg)/.test(q);
    const isIn=/(entrad|entraram|entrou|receb|chegaram|chegou|doa[cç])/.test(q);
    const generic=/(moviment|resumo de|balan[cç]o)/.test(q);
    const key=isLoss?"losses":isOut?(basket?"withdrawals":"outputs"):isIn?"entries":generic?"summary":null;
    if(key===null)return "Aislan, em "+date.slice(8,10)+"/"+date.slice(5,7)+"/"+date.slice(0,4)+", você quer consultar as entradas, as saídas, as perdas ou as retiradas de cestas?";
    if(!state.session||!state.client)return "Para consultar "+date.slice(8,10)+"/"+date.slice(5,7)+"/"+date.slice(0,4)+", conecte sua conta no botão 🔐 ACE. Não preciso da sua senha nesta conversa.";
    const labelDate=date.slice(8,10)+"/"+date.slice(5,7)+"/"+date.slice(0,4);
    const keys=key==="summary"?["entries","outputs","losses","withdrawals"]:[key];
    const results={},failures=[];
    for(const cat of keys){
      try{results[cat]=await readACEExactDate(cat,date)}
      catch(err){failures.push(aceExactCategories[cat].label)}
    }
    if(key==="summary"){
      const desc=keys.map(cat=>{
        const rows=results[cat];if(!rows)return aceExactCategories[cat].label+": indisponível";
        const total=sum(rows,aceExactCategories[cat].quantity);
        return aceExactCategories[cat].label+": "+fmt(total)+" de quantidade registrada ("+rows.length+" lançamento(s))";
      });
      return "Aislan, consultei diretamente os movimentos do ACE em "+labelDate+": "+desc.join("; ")+
        (failures.length?". Os módulos indisponíveis não foram contados.":".");
    }
    const rows=results[key];
    const label=aceExactCategories[key].label;
    if(!rows)return "Aislan, não consegui ler "+label+" do dia "+labelDate+" com a autorização atual. Abra 🔐 ACE e sincronize; se persistir, precisamos revisar a permissão desse módulo no sistema.";
    if(rows.length===0)return "Aislan, consultei o ACE para "+labelDate+" e não encontrei registros de "+label+" visíveis para a sua conta nessa data.";
    const quantity=sum(rows,aceExactCategories[key].quantity);
    const foods=new Map((state.data?.foods||[]).map(r=>[String(r.id),String(r.nome||"")]));
    const grouped=group(rows,r=>key==="withdrawals"?(r.cesta_nome||"Cesta sem nome"):(foods.get(String(r.alimento_id))||"Alimento ID "+(r.alimento_id??"não identificado")),r=>r.quantidade);
    const breakdown=grouped.slice(0,12).map(r=>r.label+": "+fmt(r.count)).join("; ");
    const suffix=grouped.length>12?"; e mais "+(grouped.length-12)+" item(ns)":"";
    const variety=grouped.length===1?"1 tipo":grouped.length+" tipos";
    const movementCount=rows.length===1?"1 lançamento":rows.length+" lançamentos";
    const unitNote=key==="withdrawals"?"":". O total soma o campo quantidade; confira as unidades de medida se forem diferentes";
    return "Aislan, conferi diretamente o ACE em "+labelDate+". Total de "+label+": "+fmt(quantity)+
      " de quantidade registrada, em "+movementCount+" e "+variety+". Detalhamento: "+breakdown+suffix+unitNote+".";
  }
  function acePermissionsAnswer(question){
    const t=clean(question);
    if(!/(?:quais|que|meus|seus|tenho|voce|bia|mostre|mostrar|confira|verificar|diagnostico|status).{0,45}(?:modul|permiss|acess|tabel)|(?:modul|permiss|acess).{0,35}(?:ace|sistema|disponive|autorizad)/.test(t))return null;
    if(!/\bace\b|sistema|modul|permiss/.test(t))return null;
    if(!state.session)return "Aislan, primeiro conecte sua conta no botão 🔐 ACE para que eu confira as permissões disponíveis.";
    const map={foods:"Alimentos",origins:"Origens",entries:"Entradas",outputs:"Saídas",losses:"Perdas",baskets:"Cestas montadas/saídas",withdrawals:"Cestas retiradas",stocks:"Cestas em estoque",people:"Pessoas",attendance:"Presença",basketModels:"Tipos de cesta",basketItems:"Composição das cestas",history:"Histórico de movimentações",basketAdjustments:"Ajustes de cestas",stockAdjustments:"Ajustes de estoque",movementAudits:"Auditoria de movimentações",sackTypes:"Tipos de sacos",sackMovements:"Movimentações de sacos",lossEvidence:"Evidências de perdas",sackInventoryAdjustments:"Ajustes de inventário de sacos",sackInventories:"Inventários de sacos",sackInventoryItems:"Itens do inventário de sacos",inventories:"Inventários de alimentos"};
    const ready=Object.entries(map).filter(([k])=>state.coverage[k]).map(([,v])=>v);
    const pending=Object.entries(map).filter(([k])=>!state.coverage[k]).map(([,v])=>v);
    return "Aislan, a conexão ACE usa a sua sessão autorizada. Módulos com leitura sincronizada: "+(ready.join(", ")||"nenhum")+
      ". Não confirmados: "+(pending.join(", ")||"nenhum dos módulos consultados")+
      ". A leitura de presença, sacos e ajustes foi adicionada quando autorizada; assinaturas e alterações continuam no ACE original, com confirmação. A Bia não contorna permissões nem executa alterações automáticas sem um comando seguro — não enviar chave administrativa ou senha ao Gemini.";
  }

  function deterministic(question){
    const t=clean(question);
    const social=socialReply(question);if(social!==null)return social;
    const stock=stockDestinationAnswer(question);
    if(stock!==null)return stock;
    const target=destinationAnswer(question);
    if(target!==null)return target;
    const casual=naturalDialogue(question);
    if(casual!==null)return casual;
    if(/automatiz|program|agend|notific|alerta|telegram|whatsapp/.test(t))
      return "Ainda precisamos conectar esse serviço para automatizar os avisos.";
    if(/abrir|acessar/.test(t)&&/ace/.test(t)){
      window.open(ACE_SITE,"_blank","noopener");return "Abri o ACE para você.";
    }
    if(!state.data){
      if(/\b(ace|cest\w*|estoqu\w*|perd\w*|entrad\w*|said\w*|destin\w*|relatori\w*|inventari\w*|retirad\w*|montag\w*|doac\w*|distribui\w*|aliment\w*)\b/.test(t))
        return "Pra conferir os registros do GEPE, preciso que você conecte o ACE no botão 🔐 ACE.";
      // Perguntas pessoais e assuntos gerais podem ser tratados pelo provedor de IA,
      // sem exigir login no ACE.
      return null;
    }
    const period=periodFromQuestion(t);
    const metricPeriod=["7","30","month","all"].includes(period)?period:state.period;
    const m=metrics(metricPeriod);
    if(/relatorio|resumo|balanco|gerencial/.test(t)){
      state.period=metricPeriod;$("period").value=metricPeriod;
      generateReport();
      return m.baskets===null?"Deixei o relatório na aba Relatórios. As retiradas ainda não puderam ser consultadas.":"Pronto! O relatório está na aba Relatórios. Foram "+fmt(m.baskets)+" cestas distribuídas no período.";
    }
    if(/perda|descarte|vencid/.test(t)){
      if(m.losses===null)return "Ainda não consegui ler as perdas do ACE.";
      return "Foram registradas "+fmt(m.losses)+" unidades de perdas"+(m.foodsLost.length?". Os alimentos com mais perdas foram "+m.foodsLost.slice(0,3).map(x=>x.label).join(", "):"")+".";
    }
    if(/origem|doac|recebimento/.test(t)){
      if(m.entries===null)return "Ainda não consegui consultar as entradas do ACE.";
      return "Foram registradas "+fmt(m.entries)+" unidades de entrada"+(m.origins.length?". As principais origens foram "+m.origins.slice(0,3).map(x=>x.label).join(", "):"")+".";
    }
    if(/estoque|disponiv|montad|reposic|falta/.test(t)){
      if(/alimento|mantimento|produto/.test(t))return "Para consultar alimentos, preciso dos saldos dos alimentos, não das cestas.";
      if(m.available===null)return "Ainda não consegui consultar o estoque de cestas.";
      return "Temos "+fmt(m.available)+" cestas montadas disponíveis. Para os alimentos, preciso consultar o inventário detalhado.";
    }
    if(/cesta|distribui/.test(t)){
      if(m.baskets===null)return "Não consegui confirmar as retiradas de cestas. O histórico de montagem está disponível, mas não vou contar como distribuição.";
      return "Foram distribuídas "+fmt(m.baskets)+" cestas "+({7:"nos últimos sete dias",30:"nos últimos trinta dias",month:"neste mês",all:"no histórico"}[metricPeriod])+".";
    }
    if(/entrada|saida|moviment|indicador|estatistica/.test(t)){
      return "No período: entradas "+fmt(m.entries)+", saídas "+fmt(m.outputs)+" e perdas "+fmt(m.losses)+" unidades. O traço indica dados que não consegui consultar.";
    }
    return null;
  }
  async function aiAsk(question,withAce=true){const m=withAce?metrics():null;const aggregate=m?{period:m.period,entries:m.entries,outputs:m.outputs,losses:m.losses,baskets:m.baskets,available:m.available,destinations:m.destinations.slice(0,8),foodsLost:m.foodsLost.slice(0,8),origins:m.origins.slice(0,8)}:null;
   if(aggregate){const foods=window.AceQuery?.stockRows?.();aggregate.foodStockTotal=foods&&!foods.error?foods.total:null;aggregate.foodStockAsOf=foods&&!foods.error?foods.asOf:null;aggregate.foodsStock=foods&&!foods.error?foods.rows.filter(x=>x.qty>0).slice(0,8).map(x=>({label:x.label,count:x.qty})):[];}
   const resp=await fetch("/api/assist",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({question,agent:state.agent,aggregate,history:state.dialogue.slice(-6)})});const json=await resp.json().catch(()=>({}));if(!resp.ok){if(json.setup_required){
       console.info("Escritório GEPE: IA avançada indisponível; habilitação pendente no painel do proprietário.");
       return state.agent==="recepcao"
         ?"Essa eu ainda não consigo responder com segurança, Aislan. Se me contar um pouco mais do que você procura, posso tentar ajudar de outra forma."
         :"Não tenho informação suficiente para responder com segurança agora, Aislan. Posso ajudar no meu setor ou pensar em outra forma de resolver com você.";
      }throw new Error(json.error||"Não foi possível acessar a IA.")}return json.answer||"Não foi possível gerar uma resposta."}
  function agentActionBoundary(question,agent){
    if(agent==="recepcao")return null;
    const t=clean(question),name=defs[agent]?.name||"agente";
    const hasMail=/(?:e-?mail|gmail|correspondencia|caixa de entrada|mensagem recebida)/.test(t);
    const hasMessage=/(?:whatsapp|grupo aps|enviar mensagem|mandar mensagem)/.test(t);
    const isAction=/(?:envi|envie|mand|escrev|redig|prepar|elabor|respond|respon|leia|ler|abrir|abri|monitor|verific|consult|compartilh|encaminh|mostr)/.test(t);
    if(hasMail && isAction){
       const about={analista:"Posso conferir indicadores e movimentações.",estoque:"Posso conferir estoques, perdas e destinos.",secretaria:"Posso organizar informações e documentos.",automacao:"Posso analisar fluxos e automações.",coordenador:"Posso ajudar a coordenar atividades e prioridades."};
       return "Aislan, o Gmail e a correspondência ficam exclusivamente com a Bia, na recepção. "+about[agent]+" Se quiser enviar o e-mail, chame a Bia.";
    }
    if(hasMessage&&isAction){
       return "Aislan, o envio de mensagens para fora do escritório é responsabilidade da Bia. Eu posso ajudar na minha área e conversar com você normalmente.";
    }
    if(/(?:relatorio oficial|relatorio completo do ace|assinatura de relatorio|assinar relatorio)/.test(t)&&/(?:ger|prepar|export|assin|envi|mand|faz)/.test(t)){
       return "Aislan, o relatório oficial completo, com assinatura e envio, é preparado pela Bia. Eu posso ajudar nas informações do meu setor.";
    }
    return null;
  }
  let responseCount=0;
  function naturalizeAnswer(text){
    let s=String(text||"").trim();
    responseCount++;
    // Nome apenas como vocativo opcional. Não repetir "Aislan, Aislan" nem a cada frase.
    let named=false;
    s=s.replace(/\baislan\b\s*[,!:;]\s*/gi,()=>{
      if(named||responseCount%7!==1)return "";
      named=true;return "Aislan, ";
    });
    s=s.replace(/^(?:\s*[,.:;!\-]+\s*)+/,"").replace(/\s{2,}/g," ").replace(/\s+([.,!?;:])/g,"$1");
    s=s.replace(/^(?:claro|certo|pronto),\s*(?:claro|certo|pronto),/i,"Certo,");
    return s.trim();
  }
  async function handleAsk(input){
    const original=String(input||"").trim();if(!original)return;
    const routed=window.OfficeVoice?.routeUtterance?.(original)||{text:original,agent:null};
    const question=String(routed.text??original).trim();
    // Comando global de cancelamento: prioridade sobre relatórios, correspondência e IA.
    if(window.OfficeTask?.intent?.(question)){
      const result=window.OfficeTask.cancel();
      message(original,"user");
      message(result.text,"bot");
      window.dispatchEvent(new CustomEvent("office:response",{detail:{text:result.text,agent:state.agent,question:original}}));
      return result.text;
    }
    const taskGeneration=window.OfficeTask?.generation?.()??0;
    if(routed.agent&&defs[routed.agent])changeAgent(routed.agent);
    const motion=window.__OFFICE_3D__?.handleRestCommand?.(question,state.agent);
    if(motion){
      window.OfficeTask?.returnToOffice?.();
      message(original,"user"); $("chatInput").value=""; message(motion,"bot");
      document.getElementById("office3d")?.scrollIntoView({block:"center"});
      window.dispatchEvent(new CustomEvent("office:response",{detail:{text:motion,agent:state.agent,scene:true}}));
      return;
    }
    if(!question){
      if(state.agent==="recepcao")window.BiaExperience?.conversation("");
      const greeting=state.agent==="recepcao"?"Aislan, estou ouvindo. Como posso ajudar?":"Estou ouvindo. Qual é a sua solicitação?";
      message(greeting,"bot");
      window.dispatchEvent(new CustomEvent("office:response",{detail:{text:greeting,agent:state.agent,question:original}}));
      return;
    }
    const route=state.agent==="recepcao"?window.BiaRouter.classify(question):"legacy";
    const surface=window.BiaRouter.title(route,question);
    if(state.agent==="recepcao")window.BiaRouter.remember(route,question);
    message(original,"user");$("chatInput").value="";
    window.dispatchEvent(new CustomEvent("office:task",{detail:{agent:state.agent,phase:"working",query:question,surface}}));
    const pending=message(defs[state.agent].name+" está analisando sua solicitação...","bot loading");
    let answer="";
    try{
      const agent=state.agent;
      if(route==="inbox")answer=await window.GEPESources.answerGmail(window.BiaRouter.inboxQuestion(question));
      else if(route==="delivery")answer=await window.BiaRouter.deliver(question);
      else if(route==="waDraft")answer=await window.BiaTestGroup.draft(question);
      else if(route==="waTest")answer=await window.BiaTestGroup.read(question);
      else if(route==="whatsapp")answer=/importad|arquivo txt/i.test(question)?await window.GEPESources.handleIntent(question):null,
        answer=answer||"Posso enviar para o Grupo teste IA pelo seu WhatsApp. Diga: “Escreva para o Grupo teste IA” e acrescente o que quer comunicar.";
      else if(route==="draft")answer=await window.GEPEMailFlow.handleIntent(question)||"Quer preparar um novo e-mail ou verificar a caixa de entrada?";
      else if(route==="ambiguous")answer="Quer verificar as mensagens do Gmail ou do WhatsApp?";
      else if(route==="mail")answer="Você quer verificar os e-mails recebidos ou escrever um novo e-mail?";
      else if(route==="general")answer=socialReply(question)??naturalDialogue(question)??await aiAsk(question,false);
      else {
      // Prioridade absoluta para a consulta específica dos registros do ACE.
      const normalQuestion=clean(question);
      const wantsExternalAction=/(?:enviar|envie|mandar|envia|encaminhar|compartilhar).{0,55}(?:email|e-mail|gmail|whatsapp|zap)/.test(normalQuestion);
      const isDocumentRequest=/\b(?:pdf|word|excel|assinar|assinatura)\b/.test(normalQuestion)||
        (/\b(?:relatorio|balanco)\b/.test(normalQuestion)&&
          (/(?:gerar|gere|prepare|preparar|montar|monte|emitir|emita|exportar|baixar|enviar|mandar|assinar|abrir|visualizar|mostrar|quero o relatorio|preciso do relatorio|fazer o relatorio)/.test(normalQuestion)||
           /^(?:relatorio|balanco)\b/.test(normalQuestion)));
      const categoryId=window.AceQuery?.category?.(question);
      const factualReply=categoryId&&!isDocumentRequest&&!wantsExternalAction
        ?await window.AceQuery.answer(question):null;
      // Nenhum roteiro visual, resposta social ou IA pode substituir o valor consultado.
      const sceneReply=null;
      const roleReply=factualReply==null?(sceneReply??agentActionBoundary(question,agent)):null;
      const courtesy=factualReply==null?(roleReply??socialReply(question)):null;
      const reportSpecific=/(?:relatorio|balanco)\b/.test(clean(question))&&/(?:entradas?|saidas?|perdas?|(?:estoque|saldo).{0,40}(?:alimento|cesta)|cestas? retirad|presen[cç]|equipe presente|correc|auditoria|ajuste)/.test(clean(question))&&!/relatorio (?:oficial|geral|completo)/.test(clean(question));
      const scopedDelivery=courtesy==null&&factualReply==null&&agent==="recepcao"&&window.GEPEReportFlow?.hasActiveReport?.()&&
        (/\b(?:gmail|e-?mail)\b/.test(clean(question))&&/(?:envi|mand|encaminh|passa)/.test(clean(question))||/^(?:confirmo envio|sim confirmo envio|pode enviar agora)$/.test(clean(question)))
         ?await window.GEPEReportFlow?.handleIntent?.(question):null;
      const reportByCategory=scopedDelivery!==null&&scopedDelivery!==undefined?scopedDelivery:courtesy==null&&factualReply==null&&agent==="recepcao"&&reportSpecific?await window.GEPEReportFlow?.handleIntent?.(question):null;
      const officialReply=courtesy!==null&&courtesy!==undefined?courtesy:factualReply!==null&&factualReply!==undefined?factualReply:reportByCategory!==null&&reportByCategory!==undefined?reportByCategory:agent==="recepcao"?await window.GEPEAceControl?.handleIntent?.(question):null;
      if(window.OfficeTask?.generation?.()!==taskGeneration){pending.remove();return;}
      const mailReply=officialReply!==null&&officialReply!==undefined?officialReply:agent==="recepcao"?await window.GEPEMailFlow?.handleIntent?.(question):null;
      const reportReply=mailReply!==null&&mailReply!==undefined?mailReply:agent==="recepcao"?await window.GEPEReportFlow?.handleIntent?.(question):null;
      const preciseReply=reportReply!==null&&reportReply!==undefined?reportReply:await window.AceQuery?.answer?.(question);
      const exactReply=preciseReply!==null&&preciseReply!==undefined?preciseReply:await exactACEAnswer(question);
      const permissionsReply=exactReply!==null&&exactReply!==undefined?exactReply:acePermissionsAnswer(question);
      const groupReply=permissionsReply!==null&&permissionsReply!==undefined?permissionsReply:agent==="recepcao"?await window.GEPESources?.handleIntent?.(question):null;
      const emailReply=groupReply??(agent==="recepcao"?window.OfficeVoice?.handleEmailIntent?.(question):null);
      if(typeof emailReply==="string"){answer=emailReply}
      else {const local=deterministic(question);answer=local===null?await aiAsk(question):local}
      }
      if(window.OfficeTask?.generation?.()!==taskGeneration){pending.remove();return;}
      answer=naturalizeAnswer(answer);
      pending.classList.remove("loading");pending.textContent=answer;
      state.dialogue.push({question,answer});if(state.dialogue.length>12)state.dialogue.shift();
      log("Consulta: "+question.slice(0,80));
    }catch(e){
      if(window.OfficeTask?.generation?.()!==taskGeneration){pending.remove();return;}
      answer=naturalizeAnswer("Não consegui concluir: "+String(e.message||"Erro temporário"));
      pending.classList.remove("loading");pending.textContent=answer;
    }
    window.dispatchEvent(new CustomEvent("office:task",{detail:{agent:state.agent,phase:"done",query:question,answer}}));
    window.dispatchEvent(new CustomEvent("office:response",{detail:{text:answer,agent:state.agent,question:original}}));
  }
  function setup(){Object.keys(defs).forEach(k=>{const a=defs[k];const b=document.createElement("button");b.className="navlink agent-link";b.dataset.agent=k;b.innerHTML="<span>"+a.avatar+"</span>"+a.name+" · "+a.title;b.addEventListener("click",()=>changeAgent(k));$("agentLinks").appendChild(b)});document.querySelectorAll("[data-agent].character").forEach(el=>el.addEventListener("click",()=>changeAgent(el.dataset.agent)));document.querySelectorAll(".room").forEach(el=>el.addEventListener("click",e=>{if(e.target.closest(".character"))return;changeAgent(el.dataset.agent)}));document.querySelectorAll("[data-nav]").forEach(el=>el.addEventListener("click",()=>showPage(el.dataset.nav)));document.querySelectorAll("[data-ask]").forEach(el=>el.addEventListener("click",()=>handleAsk(el.dataset.ask)));$("chatForm").addEventListener("submit",e=>{e.preventDefault();handleAsk($("chatInput").value)});$("loginBtn").addEventListener("click",login);$("logoutBtn").addEventListener("click",logout);$("syncBtn").addEventListener("click",sync);$("refreshBtn").addEventListener("click",sync);$("period").addEventListener("change",e=>{state.period=e.target.value;refreshUI();log("Período alterado para "+e.target.selectedOptions[0].text)});$("generateReport").addEventListener("click",generateReport);$("downloadReport").addEventListener("click",downloadReport);function clock(){$("clock").textContent=new Date().toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit",timeZone:"America/Fortaleza"})}clock();setInterval(clock,30000);$("acePassword").addEventListener("keydown",e=>{if(e.key==="Enter")login()});}
  async function start(){setup();changeAgent("recepcao");if(!window.supabase){toast("Não foi possível carregar o cliente de autenticação Supabase. Verifique a conexão.",true);return}state.client=window.supabase.createClient(ACE_URL,ACE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});state.client.auth.onAuthStateChange((_event,session)=>{if(!session&&state.session)setConnected(null);else if(session)state.session=session});const {data,error}=await state.client.auth.getSession();if(!error&&data.session){setConnected(data.session);await sync()}else setConnected(null)}
  window.OfficeACE={
    ask:handleAsk,selectAgent:changeAgent,currentAgent:()=>state.agent,
    showPage,connected:()=>!!state.session,metrics:()=>metrics(),
    report:()=>{const m=generateReport();return m?state.latestReport:null},
    downloadReport,stockSummary,session:async()=>{const r=await state.client?.auth?.getSession();return r?.data?.session||null},records:()=>({data:state.data,coverage:state.coverage,errors:state.errors,syncedAt:state.syncedAt}),refreshRecords:sync,exactQuery:exactACEAnswer,permissions:acePermissionsAnswer,lastAnswer:()=>state.dialogue[state.dialogue.length-1]?.answer||"",defs
  };
  document.addEventListener("DOMContentLoaded",start);
})();