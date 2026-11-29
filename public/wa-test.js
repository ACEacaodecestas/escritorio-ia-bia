(()=>{
 const box=document.createElement("section");box.className="bia-flow-activity";box.hidden=true;
 const heading=document.createElement("strong"),content=document.createElement("p");heading.textContent="WhatsApp · Teste IA";content.style.whiteSpace="pre-wrap";box.append(heading,content);
 let generation=0,timer;
 function close(){generation++;clearTimeout(timer);box.hidden=true;}
 async function read(question){
  const summary=/\bresum/i.test(question||"");
  close();const current=generation;document.getElementById("biaFlowActivity")?.after(box);box.hidden=false;
  async function refresh(){
   if(current!==generation)return;
   let status;
   try{const resp=await fetch(summary?"/api/wa-test?summary=1":"/api/wa-test",{cache:"no-store",credentials:"same-origin"});
    const data=await resp.json();if(!resp.ok)throw Error(data.error||"");
    status=data.connected?(summary?data.summary:(data.entries.length?data.entries.map(m=>m.time+" · "+m.text).join("\n"):"Nenhum texto entre as últimas dez mensagens.")):data.info;
    if(current===generation&&data.connected&&!summary)timer=setTimeout(()=>{if(document.hidden||document.getElementById("biaExperience")?.classList.contains("hidden"))close();else refresh();},15000);
   }catch(error){status=summary&&error.message?error.message:"Não consegui consultar o grupo Teste IA nesta sessão.";}
   if(current===generation)content.textContent=status;return status;
  }
  return await refresh();
 }
 window.addEventListener("office:task",ev=>{if(ev.detail?.phase==="working")close()});window.addEventListener("office:activity-closed",close);window.addEventListener("office:agent-selected",close);

 const draftBox=document.createElement("section");
 draftBox.className="bia-flow-activity";
 draftBox.hidden=true;
 const title=document.createElement("strong");
 title.textContent="Mensagem para o Grupo teste IA";
 const editor=document.createElement("textarea");
 editor.rows=6; editor.maxLength=4000; editor.style.width="100%";
 editor.setAttribute("aria-label","Mensagem para revisar");
 const note=document.createElement("p");
 const sendButton=document.createElement("button");
 sendButton.type="button";
 sendButton.textContent="Pedir à BIA para enviar";
 sendButton.addEventListener("click",async()=>{
   sendButton.disabled=true;
   try { note.textContent=await sendDraft(); }
   finally { sendButton.disabled=false; }
 });
 note.setAttribute("role","status");
 draftBox.append(title,editor,sendButton,note);
 function isSendCommand(input){
   const text=String(input||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim()
     .replace(/^bia\b[,!: ]*/, "").replace(/^sim\b[, ]*/, "").replace(/[.!?]+$/, "").trim();
   return /^(?:(?:pode|poderia) )?(?:enviar|envie|manda|mande|mandar|encaminhe|encaminhar|confirmo (?:o )?envio)(?: (?:essa|esta|a) mensagem| (?:isso|esse texto|esta mensagem))?(?: (?:para (?:o )?|no )grupo teste ia)?(?: agora)?$/.test(text);
 }
 let sending=false, pendingNotes="";
 async function sendDraft(){
   if(sending)return "Estou colocando a mensagem na fila.";
   if(pendingNotes)return "Diga o que deve entrar na mensagem primeiro.";
   if(!editor.value.trim())return "Peça primeiro uma mensagem para o Grupo teste IA.";
   const text=editor.value.trim();
   sending=true;
   try {
     const response=await fetch("/api/wa-enqueue",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text})});
     const data=await response.json();
     if(!response.ok)return data.error||"Não consegui colocar a mensagem na fila.";
     editor.value="";
     return "Mensagem na fila do Automate. O envio pelo WhatsApp ainda não foi confirmado.";
   } catch {
     return "Não consegui confirmar se a mensagem entrou na fila.";
   } finally { sending=false; }
 }
 let draftVersion=0;
 function hideDraft(){draftVersion++;draftBox.hidden=true;editor.value="";pendingNotes="";}
 window.addEventListener("office:activity-closed",hideDraft);
 window.addEventListener("office:agent-selected",hideDraft);
 function showDraft(text){
   document.getElementById("biaOpenWhatsAppDraft")?.after(draftBox);
   editor.value=text;
   draftBox.hidden=false;
   note.textContent="Confira o texto e toque em “Pedir à BIA para enviar”.";
   requestAnimationFrame(()=>draftBox.scrollIntoView({block:"center"}));
 }
 document.getElementById("biaOpenWhatsAppDraft")?.addEventListener("click",()=>{
   draftVersion++;
   pendingNotes="";
   showDraft(document.getElementById("biaTextInput")?.value.trim()||editor.value);
   if(!editor.value)editor.focus();
 });
 async function draft(notes){
   if(isSendCommand(notes))return sendDraft();
   const previousNotes=pendingNotes;
   const previousDraft=editor.value.trim();
   const version=++draftVersion;
   editor.value="";
   draftBox.hidden=true;
   const literal=notes.match(/(?:^|\s)(?:apenas|somente|s[oó]|exatamente)\s+(?:como\s+)?["“]([^"”]+)["”]/i)?.[1]?.trim();
   try {
     let data={text:literal};
     if(!literal){
     const response=await fetch("/api/wa-draft",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({notes:previousNotes ? previousNotes.slice(0,1800)+"\nComplemento: "+notes.slice(0,2000) : previousDraft ? "Rascunho anterior: "+previousDraft.slice(0,1800)+"\nPedido: "+notes.slice(0,2000) : notes})});
     data=await response.json();
     if(!response.ok)return data.error||"Não consegui preparar a mensagem.";
     }
     if(version!==draftVersion)return "A preparação da mensagem foi interrompida.";
     if(data.question){
       pendingNotes=(previousNotes ? previousNotes+"\n"+notes : notes).slice(-1800);
       return data.question;
     }
     if(typeof data.text!=="string"||!data.text.trim())return "Não consegui preparar a mensagem.";
     pendingNotes="";
     showDraft(data.text);
     return data.text + "\n\nDiga “Pode enviar” quando estiver pronto.";
   } catch {
     return "Não consegui preparar a mensagem nesta sessão.";
   }
 }
 window.BiaTestGroup={read,draft,isSendCommand,hasDraft:()=>Boolean(editor.value.trim()),needsDetails:()=>Boolean(pendingNotes)};
})();