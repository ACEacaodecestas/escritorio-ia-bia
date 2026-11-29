import {api} from "hatchable";
export const access="admin";
export const methods=["POST"];
const validEmail=s=>/^[A-Z0-9.!#$%&'*+/=?^_\x60{|}~-]+@[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?(?:\.[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?)+$/i.test(s);
function base64(bytes){
 const abc="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
 let out="";
 for(let i=0;i<bytes.length;i+=3){
  const a=bytes[i],b=bytes[i+1],c=bytes[i+2];
  out+=abc[a>>2];
  out+=abc[((a&3)<<4)|((b??0)>>4)];
  out+=b===undefined?"=":abc[((b&15)<<2)|((c??0)>>6)];
  out+=c===undefined?"=":abc[c&63];
 }
 return out;
}
const safe=s=>String(s||"").replace(/[\r\n]+/g," ").trim();
export default async function(req,res){
 const body=req.body||{};
 if(body.confirm!==true || body.confirmationText!=="CONFIRMO ENVIO")
  return res.status(400).json({sent:false,error:"O envio exige confirmação explícita na tela."});
 const to=safe(body.to),subject=safe(body.subject),message=String(body.message||"").trim();
 if(!validEmail(to)||!subject||subject.length>180||!message||message.length>20000)
  return res.status(400).json({sent:false,error:"Revise destinatário, assunto e conteúdo antes de enviar."});
 const headers=[
   "To: "+to,"Subject: =?UTF-8?B?"+base64(new TextEncoder().encode(subject))+"?=",
   "MIME-Version: 1.0","Content-Type: text/plain; charset=UTF-8","Content-Transfer-Encoding: base64"
 ];
 const bodyBytes=new TextEncoder().encode(message.replace(/\r?\n/g,"\r\n"));
 const mime=headers.join("\r\n")+"\r\n\r\n"+base64(bodyBytes)+"\r\n";
 try{
  const raw=base64(new TextEncoder().encode(mime)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
  const result=await api.gmail.post("/gmail/v1/users/me/messages/send",{body:{raw}});
  if(result.status>=400) return res.status(502).json({sent:false,error:"Gmail recusou o envio. Confira o estado da conexão."});
  if(!result.body?.id)return res.status(502).json({sent:false,error:"O Gmail não confirmou o identificador do envio."});
  return res.json({sent:true,id:String(result.body.id),to,subject});
 }catch(err){
  if(err.code==="SetupRequired")return res.status(412).json({sent:false,error:"Gmail desconectado. Faça a conexão no Hatchable Setup."});
  return res.status(502).json({sent:false,error:"Não foi possível confirmar o envio no Gmail. Verifique a pasta Enviados antes de tentar novamente."});
 }
}