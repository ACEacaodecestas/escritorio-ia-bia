/* Escritório GEPE • Atendimento por voz mobile-first, com Bia como recepcionista padrão.
   Microfone e TTS usam recursos nativos do navegador. Nenhuma senha ou token Gmail é armazenado aqui. */
(function(){
"use strict";
const $=id=>document.getElementById(id);
const norm=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
const routes=[["recepcao",["bia"]],["secretaria",["lia"]],["analista",["clara"]],["estoque",["nina"]],["automacao",["nexo"]],["coordenador",["helena"]]];
let recognizing=false,recognition=null,ttsOn=true,spokenByUser=false,finalText="";
function setStatus(label,mode){
 for(const id of ["voiceStatus","sceneVoiceStatus","biaOverlayVoiceStatus"]){const el=$(id);if(el)el.textContent=label}
 window.BiaExperience?.voiceStatus?.(label,mode==="listening");
  window.dispatchEvent(new CustomEvent("office:voice-status",{detail:{label,mode}}));
 for(const id of ["voiceMic","sceneVoiceMic","biaOverlayMic"]){
  const button=$(id);
  if(button){button.classList.toggle("listening",mode==="listening");button.setAttribute("aria-pressed",String(mode==="listening"))}
 }
}
function routeUtterance(raw){
 let text=String(raw||"").trim().replace(/^[\s,.:;!?]+/,"");
 const normalized=norm(text);
 // Ativa o agente pelo nome dito no começo, sem interpretar nomes no corpo do texto.
 for(const [key,aliases] of routes){
   for(const alias of aliases){
     const prefix="^(?:(?:oi|ola|ei|bom dia|boa tarde|boa noite|por favor|chama|chame|falar com|quero falar com|atendente|assistente)[\\s,!.:;]+){0,3}(?:a\\s+|o\\s+)?"+alias+"(?:\\s*[,.:;!?-]\\s*|\\s+|$)";
     const re=new RegExp(prefix,"i");
     const match=normalized.match(re);
     if(match){
       // Recorte pela extensão correspondente ao texto original; preserva acentos.
       const rest=text.slice(match[0].length).replace(/^[\s,:;.!?-]+/,"").trim();
       return {agent:key,text:rest,spokenName:alias};
     }
   }
 }
 return {text,agent:null};
}
let speechSerial=0;
function stopSpeaking(){
 speechSerial++;window.dispatchEvent(new Event("bia:silent"));
 if("speechSynthesis" in window)try{window.speechSynthesis.cancel()}catch{}
}
const agentNames={recepcao:"Bia",analista:"Clara",estoque:"Nina",secretaria:"Lia",automacao:"Nexo",coordenador:"Helena"};
const maleAgents=new Set(["automacao"]);
const voiceMaleMatch=/(antonio|ant[oô]nio|f[aá]bio|fabio|ricardo|daniel|felipe|paulo|rafael|thiago|and[rée]|gustavo|bruno|jo[aã]o|carlos|miguel|jorge|duarte|h[eé]lio|hugo|raul|lu[ií]s|lucas|henrique|rodrigo|\bmale\b|masculin|man voice|\bmale[_ #-]?\d+)/i;
const voiceFemaleMatch=/(maria|luciana|francisca|helena|brenda|camila|fernanda|juliana|femin|female|carolina|vit[oó]ria|raquel|lucia|l[uú]cia|alice|sofia|leticia|let[ií]cia|francisca|female[_ #-]?\d+)/i;
const voicePrefKey="gepe_voice_choice_v29";
function getVoicePrefs(){try{return JSON.parse(localStorage.getItem(voicePrefKey)||"{}")}catch{return {}}}
function saveVoicePref(key,value){try{const prefs=getVoicePrefs();prefs[key]=value;localStorage.setItem(voicePrefKey,JSON.stringify(prefs))}catch{}}
function speechVoices(){return "speechSynthesis" in window?(window.speechSynthesis.getVoices()||[]):[]}
function namedVoice(v){return [v.name,v.voiceURI].filter(Boolean).join(" ")}

let activeAgent="recepcao";
function updateAgentMicrophone(agent){
 if(!agentNames[agent])return;
 activeAgent=agent;
 const name=agentNames[agent];
 for(const id of ["voiceMicText","sceneVoiceMicText","biaOverlayMicText"]){const label=$(id);if(label&&!recognizing)label.textContent="Falar com "+name}
 for(const id of ["voiceMic","sceneVoiceMic","biaOverlayMic"]){const button=$(id);if(button)button.setAttribute("aria-label","Falar com "+name)}
 for(const id of ["voiceStatus","sceneVoiceStatus","biaOverlayVoiceStatus"]){const help=$(id);if(help&&!recognizing)help.textContent="Atendendo: "+name}
}
function chooseVoice(agent){
 const voices=speechVoices(),male=maleAgents.has(agent);
 const prefs=getVoicePrefs(),manual=prefs[male?"male":"female"];
 if(manual){const chosen=voices.find(v=>v.voiceURI===manual||v.name===manual);if(chosen)return chosen}
 const portuguese=voices.filter(v=>/^pt(?:[-_]|$)/i.test(v.lang));
 const ptbr=portuguese.filter(v=>/pt[-_]BR/i.test(v.lang));
 const priority=v=>male?voiceMaleMatch.test(namedVoice(v))&&!voiceFemaleMatch.test(namedVoice(v))
                        :voiceFemaleMatch.test(namedVoice(v))&&!voiceMaleMatch.test(namedVoice(v));
 // Busca primeiro timbre masculino real em português brasileiro; depois Portugal.
 const selected=ptbr.find(priority)||portuguese.find(priority);
 if(selected)return selected;
 // Se o dispositivo tiver só vozes sem gênero informado, usa uma compatível,
 // mas a UI não declara falsamente que é masculina.
 return ptbr.find(v=>!voiceFemaleMatch.test(namedVoice(v)))
  ||portuguese.find(v=>!voiceFemaleMatch.test(namedVoice(v)))
  ||ptbr[0]||portuguese[0]||null;
}
function voiceHasVerifiedGender(v,male){
 if(!v)return false;
 const desc=namedVoice(v);
 return male?voiceMaleMatch.test(desc)&&!voiceFemaleMatch.test(desc):voiceFemaleMatch.test(desc)&&!voiceMaleMatch.test(desc);
}
function voiceSelectionOptions(){
 const v=speechVoices().filter(x=>/^pt(?:[-_]|$)/i.test(x.lang));
 const status=$("voiceSettingsStatus");
 const maleBox=$("maleVoiceSelect"),femaleBox=$("femaleVoiceSelect"),prefs=getVoicePrefs();
 if(!maleBox||!femaleBox)return;
 for(const [select,kind] of [[maleBox,"male"],[femaleBox,"female"]]){
  select.replaceChildren();
  const auto=document.createElement("option");auto.value="";auto.textContent=kind==="male"?"Automático (priorizar masculina)":"Automático (priorizar feminina)";select.appendChild(auto);
  for(const voice of v){
   const opt=document.createElement("option");opt.value=voice.voiceURI||voice.name;
   const identified=voiceHasVerifiedGender(voice,kind==="male");
   opt.textContent=voice.name+" ("+voice.lang+")"+(identified?" · voz "+(kind==="male"?"masculina":"feminina"):" · testar");
   select.appendChild(opt);
  }
  select.value=prefs[kind]||"";
 }
 const hasMale=v.some(voice=>voiceHasVerifiedGender(voice,true));
 if(status)status.textContent=hasMale
 ? "Voz masculina identificada no dispositivo. Se preferir outra, escolha e toque em Testar."
 : "Seu navegador ainda não informou uma voz masculina identificável em português. Você pode testar as vozes disponíveis. Baixar uma voz masculina nas configurações de texto para fala do celular pode melhorar o resultado.";
}
function openVoiceSettings(){
 voiceSelectionOptions();
 $("voiceSettingsBackdrop")?.classList.remove("hidden");
}
function closeVoiceSettings(){
 $("voiceSettingsBackdrop")?.classList.add("hidden");
}
function speak(text,agent){
 if(!ttsOn||!("speechSynthesis" in window))return;
 let s=String(text||"").replace(/[*_#•]/g,"").replace(/https?:\/\/\S+/g,"link disponível").trim();
 if(!s)return;
 // Resumos grandes ficam completos na tela; evita leitura de dezenas de minutos no celular.
 if(s.length>1200)s=s.slice(0,1150).replace(/\s+\S*$/,"")+" ... O restante está disponível por escrito na conversa.";
 // A fala deve ser idêntica à resposta escrita: não inserir automaticamente o nome.
 let named=false;
 s=s.replace(/\baislan\b\s*[,!:;]\s*/gi,()=>{
   if(named)return "";
   named=true;return "Aislan, ";
 });
 s=s.replace(/\s{2,}/g," ").replace(/\s+([.,!?;:])/g,"$1").trim();
 stopSpeaking();
 try{
  const u=new SpeechSynthesisUtterance(s), serial=speechSerial;
  const male=maleAgents.has(agent);
  const voice=chooseVoice(agent);
  u.lang=voice?.lang||"pt-BR";
  u.rate=male?0.98:1.0;
  // Uma voz feminina mais grave não vira voz masculina: usar pitch baixo só como
  // último recurso se o sistema não tiver voz masculina identificada.
  u.pitch=male?(voiceHasVerifiedGender(voice,true)?0.98:0.93):1.0;
  u.volume=1;
  if(voice)u.voice=voice;
  u.onboundary=()=>{if(serial===speechSerial&&agent==='recepcao')window.dispatchEvent(new Event('bia:syllable'))};
  u.onstart=()=>{if(serial!==speechSerial)return;if(agent==='recepcao')window.dispatchEvent(new Event('bia:speaking'));if(!recognizing)setStatus("Respondendo por voz","speaking")};
  u.onend=()=>{if(serial!==speechSerial)return;window.dispatchEvent(new Event('bia:silent'));if(!recognizing)setStatus("Toque para falar","idle")};
  u.onerror=()=>{if(serial!==speechSerial)return;window.dispatchEvent(new Event('bia:silent'));if(!recognizing)setStatus("Resposta disponível em texto","idle")};
  window.speechSynthesis.speak(u);
 }catch(e){setStatus("Áudio indisponível neste navegador","error")}
}
function micSupport(){return window.SpeechRecognition||window.webkitSpeechRecognition||null}
let audioRecorder=null,audioStream=null,audioChunks=[],speechFallback=false,micError="",manualStop=false,recordingBusy=false;
function visualListening(active,phase="idle"){
 window.dispatchEvent(new CustomEvent("bia:microphone",{detail:{active,phase}}));
 for(const id of ["voiceMicText","sceneVoiceMicText","biaOverlayMicText"]){const e=$(id);if(e)e.textContent=active?"Parar gravação":"Falar com "+agentNames[activeAgent]}
}
let finishSubjectAfterCapture=false;
function finishSubject(){if(recognizing){finishSubjectAfterCapture=true;listen();return;}const field=$("biaTextInput");const part=field?.value.trim()||"";if(field)field.value="";window.OfficeACE.ask((part+" terminei o assunto").trim());}
function deliverSpoken(heard){
 if(finishSubjectAfterCapture&&window.GEPEMailFlow.takingSubject()&&!/terminei o assunto[.!? ]*$/i.test(heard))heard+=" terminei o assunto";finishSubjectAfterCapture=false;
 const text=String(heard||"").trim();if(!text){setStatus("Não consegui entender. Toque para tentar novamente.","error");return}
 const input=$("chatInput");if(input)input.value=text;
 setStatus("Bia está registrando sua fala…","working");
 visualListening(false,"processing");
 Promise.resolve().then(()=>{
   if(typeof window.OfficeACE?.ask!=="function")throw Error("Chat indisponível");
   return window.OfficeACE.ask(text);
 }).catch(()=>setStatus("Não consegui enviar sua fala à Bia. Tente de novo ou use o campo de texto.","error"));
}
function endVisual(){recognizing=false;visualListening(false,"idle");}
async function finishRecording(){
 if(!audioRecorder||audioRecorder.state==="inactive")return;
 audioRecorder.stop();
}
async function beginRecorder(){
 if(recordingBusy)return;
 if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){
  endVisual();setStatus("Este navegador não permite gravação. Use o campo de texto.","error");
  document.querySelector("#chatInput")?.focus();return;
 }
 recordingBusy=true;
 recognizing=true;visualListening(true,"starting");setStatus("Abrindo microfone…","listening");
 try{
  audioStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:false});
  const types=["audio/webm;codecs=opus","audio/webm","audio/mp4"];
  const type=types.find(t=>MediaRecorder.isTypeSupported(t));
  audioRecorder=new MediaRecorder(audioStream,type?{mimeType:type}:undefined);
  audioChunks=[];manualStop=false;
  audioRecorder.ondataavailable=e=>{if(e.data?.size)audioChunks.push(e.data)};
  audioRecorder.onstart=()=>{setStatus("● Ouvindo. Toque no botão vermelho para terminar.","listening");visualListening(true,"listening")};
  audioRecorder.onerror=()=>{endVisual();setStatus("Falha na captura do áudio. Tente novamente.","error")};
  audioRecorder.onstop=async()=>{
   audioStream?.getTracks().forEach(t=>t.stop());audioStream=null;recordingBusy=false;endVisual();
   const blob=new Blob(audioChunks,{type:audioRecorder?.mimeType||"audio/webm"});
   if(blob.size<700){setStatus("Não identifiquei áudio. Fale e depois toque para parar.","error");return}
   if(blob.size>4*1024*1024){setStatus("Áudio longo demais. Divida sua fala em partes menores.","error");return}
   setStatus("Transcrevendo a fala…","working");visualListening(false,"processing");
   try{
    const b64=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=()=>reject(Error("Leitura do áudio falhou"));reader.onload=()=>resolve(String(reader.result).split(",")[1]);reader.readAsDataURL(blob)});
    const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),28000);
    let resp;
    try{resp=await fetch("/api/transcribe-voice",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({audio:b64,mimeType:blob.type}),signal:controller.signal})}
    finally{clearTimeout(timeout)}
    const data=await resp.json().catch(()=>({}));
    if(!resp.ok||!data.text)throw Error(data.error||"Transcrição indisponível");
    deliverSpoken(data.text);
   }catch(error){setStatus("Não consegui transcrever: "+String(error.message||error).slice(0,100),"error");window.dispatchEvent(new CustomEvent("bia:microphone",{detail:{active:false,phase:"error"}}))}
  };
  audioRecorder.start();
 }catch(err){
  audioStream?.getTracks().forEach(t=>t.stop());audioStream=null;audioRecorder=null;recordingBusy=false;endVisual();
  setStatus(err?.name==="NotAllowedError"?"Permita o acesso ao microfone nas configurações do navegador.":"Não foi possível abrir o microfone. "+String(err?.message||"").slice(0,55),"error");
 }
}
function listen(){
 if(recognizing){
   manualStop=true;
   if(audioRecorder?.state==="recording"){finishRecording();return}
   try{recognition?.stop()}catch(e){endVisual()}
   setStatus("Finalizando sua fala…","working");
   return;
 }
 finishSubjectAfterCapture=false;manualStop=false;stopSpeaking();finalText="";spokenByUser=false;micError="";visualListening(true,"starting");setStatus("Abrindo microfone…","listening");
 const Native=micSupport();
 if(!Native||speechFallback){beginRecorder();return}
 try{
  recognition=new Native();
  recognition.lang="pt-BR";recognition.continuous=!!window.GEPEMailFlow?.takingSubject?.();recognition.interimResults=true;recognition.maxAlternatives=1;
  recognizing=true;
  const session=recognition;
  let watchdog;
  const waitForSpeech=(ms)=>{
    clearTimeout(watchdog);
    watchdog=setTimeout(()=>{
      if(recognition!==session)return;
      const heard=finalText.trim();
      recognition=null;endVisual();finalText="";
      try{session.abort()}catch{}
      if(heard)deliverSpoken(heard);
      else if(!manualStop){speechFallback=true;beginRecorder();}
      else setStatus("Não ouvi sua fala. Toque para tentar novamente.","error");
    },ms);
  };
  recognition.onstart=()=>{if(recognition!==session)return;waitForSpeech(15000);setStatus("● Ouvindo você. O botão está vermelho.","listening");visualListening(true,"listening")};
  recognition.onresult=ev=>{
    if(recognition!==session)return;
    waitForSpeech(session.continuous?15000:2500);
    let parts=[];
    for(let i=0;i<ev.results.length;i++){
      const result=ev.results[i],t=result[0]?.transcript||"";
      if(t)parts.push(t);
    }
    const content=parts.join(" ").trim();
    const input=$("chatInput");if(input)input.value=content;
    finalText=content;
    if(recognition.continuous&&ev.results[ev.results.length-1].isFinal&&/(?:terminei o assunto|concluir assunto|assunto concluído)[.!? ]*$/i.test(content))recognition.stop();
    setStatus(content?"Entendendo: "+content.slice(0,48):"● Ouvindo você…","listening");
  };
  recognition.onerror=ev=>{
    if(recognition!==session)return;
    micError=ev.error||"unknown";
    if(["network","service-not-allowed","language-not-supported"].includes(micError))speechFallback=true;
    const messages={
      "not-allowed":"Permita o uso do microfone no navegador.",
      "audio-capture":"Microfone não encontrado.",
      "network":"Falha no reconhecimento do navegador. Toque novamente para gravar pela Bia.",
      "service-not-allowed":"Reconhecimento bloqueado. Toque novamente para gravar pela Bia.",
      "no-speech":"Não ouvi sua fala. Toque novamente.",
      "aborted":"Escuta interrompida."
    };
    setStatus(messages[micError]||"Falha no reconhecimento. Tente novamente.","error");
  };
  recognition.onend=()=>{
    clearTimeout(watchdog);
    if(recognition!==session)return;
    const heard=finalText.trim(),error=micError;
    recognition=null;endVisual();finalText="";
    if(heard){deliverSpoken(heard);return}
    if(speechFallback&&!manualStop){beginRecorder();return}
    if(error){window.dispatchEvent(new CustomEvent("bia:microphone",{detail:{active:false,phase:"error"}}));return}
    setStatus("Não ouvi sua fala. Toque para tentar novamente.","error");
  };
  recognition.start();waitForSpeech(6000);
 }catch(e){
  recognizing=false;recognition=null;speechFallback=true;
  // Em navegadores sem motor de reconhecimento, usa a gravação nativa.
  beginRecorder();
 }
}
function toggleTTS(){
 ttsOn=!ttsOn;
 for(const id of ["voiceSound","sceneVoiceSound","biaOverlaySound"]){
  const el=$(id);
  if(el){el.textContent=ttsOn?"🔊":"🔇";el.setAttribute("aria-pressed",String(ttsOn));el.setAttribute("aria-label",ttsOn?"Desativar respostas faladas":"Ativar respostas faladas");el.title=ttsOn?"Respostas por voz ativadas":"Respostas por voz desativadas"}
 }
 if(!ttsOn)stopSpeaking();
 setStatus(ttsOn?"Respostas faladas ativadas":"Respostas somente em texto","idle");
}
function openEmail({to="",subject="",body="",reply=false}={}){
 if(window.OfficeACE?.currentAgent?.()!=="recepcao")return;
 const panel=$("emailBackdrop");if(!panel)return;
 $("emailTitle").textContent=reply?"Preparar resposta":"Preparar e-mail";
 $("emailTo").value=to;
 $("emailSubject").value=subject;
 $("emailBody").value=body;
 panel.classList.remove("hidden");
 document.body.classList.add("email-open");
 window.dispatchEvent(new CustomEvent("office:task",{detail:{agent:"recepcao",phase:"working",query:reply?"Responder e-mail recebido":"Escrever e-mail para revisão"}}));
 $("emailTo").focus();
}
function closeEmail(){
 $("emailBackdrop")?.classList.add("hidden");
 document.body.classList.remove("email-open");
}
function parseEmail(text){
 const addr=(String(text).match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)||[])[0]||"";
 const subjectMatch=String(text).match(/\bassunto\s*[:\-]?\s*(.+?)(?=\s+(?:mensagem|texto|corpo)\s*[:\-]?|$)/i);
 const bodyMatch=String(text).match(/(?:\bmensagem\b|\btexto\b|\bcorpo\b)\s*[:\-]?\s*(.+)$/i);
 return {to:addr,subject:subjectMatch?.[1]?.trim()||"",body:bodyMatch?.[1]?.trim()||""};
}
function handleEmailIntent(question){
 if(window.OfficeACE?.currentAgent?.()!=="recepcao")return null;
 if(window.OfficeACE?.currentAgent?.()!=="recepcao")return null;
 const raw=String(question||"");const t=norm(raw);
 // Sem OAuth independente no site: não fingir acesso à caixa postal vinculada ao ChatGPT.
 if(!/(email|e-mail|gmail|correio eletronico|caixa de entrada)/.test(t))return null;
 const read=/(ler|leia|recebi|chegou|recebidos|novos|responder (?:aos |os |meus )?emails|responda (?:aos |os |meus )?emails|caixa de entrada|ver meus)/.test(t);
 const compose=/(enviar|envie|manda|mandar|passar|passe|escrever|escreva|prepare|preparar|redigir|redija|responder|responda)/.test(t);
 const wantsReport=/(relatorio|movimentac|cestas|estoque|saidas|entradas|perdas)/.test(t);
 if(read&&!/(responder|responda)/.test(t)){
   return "Ainda não tenho autorização para ler sua caixa Gmail diretamente neste escritório. Posso abrir o Gmail para você verificar as mensagens. A conexão que você fez no ChatGPT é independente do login deste site.";
 }
 if(read&&/(responder|responda)/.test(t)){
   openEmail({reply:true,subject:"Re: "});
   return "Para responder um e-mail, confira a mensagem original no Gmail e informe o destinatário e o texto da resposta. Abri o formulário para você revisar antes de enviar.";
 }
 if(!compose)return "Posso preparar mensagens de e-mail e abrir sua caixa do Gmail. Para ler ou responder diretamente pela Bia, ainda será necessária uma integração autorizada da sua conta neste escritório.";
 const parsed=parseEmail(raw);
 if(wantsReport&&window.OfficeACE){
   if(!window.OfficeACE.connected())return "Para encaminhar um relatório do ACE, conecte sua conta no painel ACE primeiro. Não vou gerar números sem consultar os registros.";
   const body=window.OfficeACE.report();
   if(!body)return "Não consegui gerar o relatório do ACE. Tente sincronizar os dados antes de pedir o envio.";
   openEmail({to:parsed.to,subject:parsed.subject||"Resumo gerencial ACE — GEPE",body});
   return "Preparei o resumo do ACE no formulário de e-mail. Confira o destinatário, o assunto e os números. Para enviar, abra seu aplicativo de e-mail e confirme por lá.";
 }
 openEmail({to:parsed.to,subject:parsed.subject,body:parsed.body});
 return "Abri o rascunho do e-mail. Confira o destinatário, o assunto e a mensagem. Quando estiver tudo certo, abra seu aplicativo de e-mail para confirmar o envio.";
}
function launchEmail(){
 if(window.OfficeACE?.currentAgent?.()!=="recepcao")return;
 const to=$("emailTo").value.trim();
 const subject=$("emailSubject").value.trim();
 const body=$("emailBody").value.trim();
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)){
  $("emailTo").focus();setStatus("Informe um endereço de e-mail válido","error");return;
 }
 if(!subject||!body){setStatus("Preencha assunto e mensagem antes de enviar","error");(!subject?$("emailSubject"):$("emailBody")).focus();return}
 const mailto="mailto:"+encodeURIComponent(to)+"?subject="+encodeURIComponent(subject)+"&body="+encodeURIComponent(body);
 // O sistema operacional abre o aplicativo configurado. Apenas o usuário autoriza o envio.
 window.location.href=mailto;
 setStatus("Revise e confirme o envio no aplicativo de e-mail","idle");
}
async function copyEmail(){
 const body="Para: "+$("emailTo").value.trim()+"\nAssunto: "+$("emailSubject").value.trim()+"\n\n"+$("emailBody").value.trim();
 try{await navigator.clipboard.writeText(body);setStatus("Rascunho copiado","idle")}
 catch{
   $("emailBody").select();setStatus("Selecione e copie o texto do e-mail","idle");
 }
}
function dictateEmail(){
 const Native=micSupport(),btn=$("emailDictate");
 if(!Native){$("emailDictationStatus").textContent="Use o microfone do teclado para ditar nesta caixa.";const textarea=$("emailBody");textarea?.focus();return}
 if(recognizing){setStatus("Microfone já está ativo","listening");return}
 stopSpeaking();
 let finished="",interim="";
 let rec;
 try{
  rec=new Native();rec.lang="pt-BR";rec.continuous=false;rec.interimResults=true;rec.maxAlternatives=1;
  btn.disabled=true;btn.textContent="🔴 Ouvindo…";
  $("emailDictationStatus").textContent="Fale o assunto e a mensagem. Você poderá revisar tudo antes do envio.";
  rec.onresult=event=>{
   interim="";
   for(let i=event.resultIndex;i<event.results.length;i++){
    const alternative=event.results[i];
    if(alternative.isFinal)finished=(finished+" "+alternative[0].transcript).trim();
    else interim+=(alternative[0].transcript+" ");
   }
   $("emailDictationStatus").textContent=(finished+" "+interim).trim()||"Ouvindo…";
  };
  rec.onerror=event=>{
   $("emailDictationStatus").textContent=event.error==="not-allowed"?"Permita o microfone nas configurações do navegador.":"Não foi possível ouvir. Toque para tentar novamente.";
   finished="";
  };
  rec.onend=()=>{
   btn.disabled=false;btn.textContent="🎙️ Ditar assunto e mensagem";
   const words=finished.trim();
   if(!words)return;
   const parts=parseEmail(words);
   if(parts.to&&!$("emailTo").value.trim())$("emailTo").value=parts.to;
   if(parts.subject)$("emailSubject").value=parts.subject;
   let body=parts.body;
   if(!body&&!parts.subject)body=words;
   if(body)$("emailBody").value=($("emailBody").value.trim()?$("emailBody").value.trim()+"\n\n":"")+body;
   $("emailDictationStatus").textContent="Ditado preenchido. Revise os campos antes de abrir o aplicativo de e-mail.";
   speak("Aislan, registrei seu ditado. Por favor, confira a mensagem antes de enviar.","recepcao");
  };
  rec.start();
 }catch(err){btn.disabled=false;btn.textContent="🎙️ Ditar assunto e mensagem";$("emailDictationStatus").textContent="O microfone não pôde ser ativado."}
}
function syncAceButton(){
 const btn=$("voiceAce");if(!btn)return;
 const connected=!!window.OfficeACE?.connected?.();
 btn.textContent=connected?"↻ ACE":"🔐 ACE";
 btn.title=connected?"Sincronizar dados do ACE":"Conectar ao ACE para localizar destinos";
 btn.setAttribute("aria-label",btn.title);
}
function openAceFromDock(){
 if(window.OfficeACE?.connected?.()){
   $("syncBtn")?.click();
   setStatus("Atualizando os dados do ACE…","working");
   return;
 }
 const target=document.querySelector(".connection-card");
 if(target){
   target.scrollIntoView({behavior:"smooth",block:"center"});
   window.setTimeout(()=>$("aceEmail")?.focus({preventScroll:true}),350);
 }
 setStatus("Entre com sua conta ACE para consultar destinos.","idle");
}
function bindUI(){
 $("voiceSettingsOpen")?.addEventListener("click",openVoiceSettings);
 $("voiceSettingsClose")?.addEventListener("click",closeVoiceSettings);
 $("voiceSettingsBackdrop")?.addEventListener("click",event=>{if(event.target===$("voiceSettingsBackdrop"))closeVoiceSettings()});
 $("maleVoiceSelect")?.addEventListener("change",event=>{saveVoicePref("male",event.target.value);voiceSelectionOptions()});
 $("femaleVoiceSelect")?.addEventListener("change",event=>{saveVoicePref("female",event.target.value);voiceSelectionOptions()});
 $("voiceTestMale")?.addEventListener("click",()=>speak("Olá! Sou o Nexo e continuo responsável pela automação.","automacao"));
 $("voiceTestFemale")?.addEventListener("click",()=>speak("Oi, Aislan. Aqui é a Bia. Estou à disposição na recepção.","recepcao"));
 try{window.speechSynthesis?.addEventListener?.("voiceschanged",voiceSelectionOptions)}catch{}
 $("voiceMic")?.addEventListener("click",listen);
 $("sceneVoiceMic")?.addEventListener("click",listen);
 $("voiceSound")?.addEventListener("click",toggleTTS);
 $("sceneVoiceSound")?.addEventListener("click",toggleTTS);
 $("biaOverlaySound")?.addEventListener("click",toggleTTS);
 $("voiceAce")?.addEventListener("click",openAceFromDock);
 window.addEventListener("office:agent-selected",ev=>updateAgentMicrophone(ev.detail?.agent));
 updateAgentMicrophone(activeAgent);
 window.addEventListener("office:ace-status",syncAceButton);
 syncAceButton();
 $("emailDraftQuick")?.addEventListener("click",()=>window.OfficeACE?.ask?.("Bia, quero escrever um e-mail"));
 $("emailInboxQuick")?.addEventListener("click",()=>window.open("https://mail.google.com/mail/u/0/#inbox","_blank","noopener,noreferrer"));
 $("emailClose")?.addEventListener("click",closeEmail);
 $("emailBackdrop")?.addEventListener("click",ev=>{if(ev.target===$("emailBackdrop"))closeEmail()});
 $("emailLaunch")?.addEventListener("click",launchEmail);
 $("emailCopy")?.addEventListener("click",copyEmail);
 $("emailDictate")?.addEventListener("click",dictateEmail);
 $("emailTalkBia")?.addEventListener("click",listen);
 $("emailAlwaysMic")?.addEventListener("click",listen);
 $("aceModalTalk")?.addEventListener("click",listen);
 $("aceModalSound")?.addEventListener("click",toggleTTS);
 window.addEventListener("keydown",e=>{if(e.key==="Escape")closeEmail()});
 let lastVoiceReply="",lastVoiceAt=0;
 window.addEventListener("office:response",ev=>{
   const d=ev.detail||{};
   const phrase=String(d.text||"").trim();
   if(!phrase)return;
   const now=Date.now(),key=String(d.agent||activeAgent)+"|"+phrase;
   if(key===lastVoiceReply&&now-lastVoiceAt<2200)return;
   lastVoiceReply=key;lastVoiceAt=now;
   speak(phrase,d.agent);
 });
 // Altera dica do botão, sem ativação automática do microfone.
 if(!micSupport())setStatus("Toque para gravar com a Bia","idle");
 if(!("speechSynthesis" in window)){
   ttsOn=false;$("voiceSound").disabled=true;$("voiceSound").textContent="🔇";
 }
}
window.OfficeVoice={finishSubject,routeUtterance,handleEmailIntent,speak,openEmail,listen,stopSpeaking,updateAgentMicrophone,chooseVoice,openVoiceSettings,getStatus:()=>({recognizing,ttsOn,supportsRecognition:!!micSupport(),supportsTTS:"speechSynthesis" in window})};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",bindUI);else bindUI();
})();