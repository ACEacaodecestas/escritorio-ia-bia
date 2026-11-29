import { api } from "hatchable";
export const access = "admin";
export const methods = ["GET"];
function cleanText(s,max=450){return String(s||"").replace(/[\u0000-\u001f\u007f]/g," ").replace(/\s+/g," ").trim().slice(0,max)}
function header(msg,name){return cleanText((msg?.payload?.headers||[]).find(h=>String(h.name||"").toLowerCase()===name.toLowerCase())?.value||"",250)}
export default async function(req,res){
 try{
  const period=req.query?.period||"", unread=req.query?.unread==="1";
  const q=["in:inbox"];if(unread)q.push("is:unread");
  let day="";
  if(period==="today"||period==="yesterday"){
   const local=new Date(Date.now()-(period==="yesterday"?86400000:0));
   day=new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Fortaleza",year:"numeric",month:"2-digit",day:"2-digit"}).format(local);
   const start=Date.parse(day+"T00:00:00-03:00")/1000;
   q.push("after:"+(start-1),"before:"+(start+86400));
  }
  const list=await api.gmail.get("/gmail/v1/users/me/messages",{query:{q:q.join(" "),maxResults:15}});
  if(list.status>=400)return res.status(502).json({error:"Não foi possível consultar a caixa Gmail.",upstream_status:list.status});
  const ids=Array.isArray(list.body?.messages)?list.body.messages.slice(0,15):[];
  const entries=[];
  for(let index=0;index<ids.length;index+=5){
   entries.push(...await Promise.all(ids.slice(index,index+5).map(async item=>{
   const m=await api.gmail.get("/gmail/v1/users/me/messages/"+encodeURIComponent(item.id),{query:{format:"metadata"}});
   if(m.status>=400)throw Error("Falha ao ler mensagem");
   const d=m.body||{};
   return {
    id:String(d.id||""),
    threadId:String(d.threadId||""),
    from:header(d,"From"),
    to:header(d,"To"),
    subject:header(d,"Subject")||"(Sem assunto)",
    date:header(d,"Date"),
    receivedAt:Number(d.internalDate)||null,
    snippet:cleanText(d.snippet||"",320),
    unread:Array.isArray(d.labelIds)&&d.labelIds.includes("UNREAD")
   };
   })));
  }
  res.json({connected:true,checkedAt:new Date().toISOString(),day,hasMore:!!list.body?.nextPageToken,total:entries.length,messages:entries});
 }catch(e){
  if(e.code==="SetupRequired")return res.status(412).json({connected:false,error:"Gmail ainda não foi conectado no Setup do Hatchable."});
  res.status(502).json({connected:false,error:"A consulta ao Gmail falhou. Confira a autorização OAuth no Setup do Hatchable."});
 }
}