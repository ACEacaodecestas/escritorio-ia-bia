import {api} from "hatchable";
export const access="admin";
export const methods=["POST"];
function enc(bytes){
 const abc="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
 let out="";for(let i=0;i<bytes.length;i+=3){
  const a=bytes[i],b=bytes[i+1],c=bytes[i+2];
  out+=abc[a>>2]+abc[((a&3)<<4)|((b??0)>>4)]+(b===undefined?"=":abc[((b&15)<<2)|((c??0)>>6)])+(c===undefined?"=":abc[c&63]);
 }return out
}
function url64(str){return str.replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"")}
const h=s=>String(s||"").replace(/[\r\n]+/g," ").trim();
const mailOK=s=>/^[a-z0-9.!#$%&'*+/=?^_\x60{|}~-]+@[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}$/i.test(s);
export default async function(req,res){
 const b=req.body||{},to=h(b.to),subject=h(b.subject),message=String(b.message||"").trim();
 if(b.confirm!==true||b.confirmationText!=="CONFIRMO ENVIO DO RELATORIO")return res.status(400).json({sent:false,error:"Confirmação explícita necessária."});
 if(!mailOK(to)||!subject||subject.length>160||!message||message.length>9000)return res.status(400).json({sent:false,error:"Revise destinatário, assunto e mensagem."});
 const f=b.attachment||{},type=String(f.mime||"");
 const allowed=["application/pdf","application/vnd.openxmlformats-officedocument.wordprocessingml.document","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet","application/msword"];
 if(!allowed.includes(type))return res.status(400).json({sent:false,error:"Envie somente PDF, Word ou Excel."});
 const name=h(f.name).replace(/[^a-zA-Z0-9_.-]/g,"_").slice(0,110);
 if(!name||!/\.(pdf|docx?|xlsx)$/i.test(name))return res.status(400).json({sent:false,error:"Nome do relatório inválido."});
 const data=String(f.base64||"");
 if(!data||data.length>11_000_000||data.length<100||!/^[A-Za-z0-9+/]+={0,2}$/.test(data))return res.status(400).json({sent:false,error:"Arquivo inválido ou maior que 8 MB."});
 const subjectEncoded="=?UTF-8?B?"+enc(new TextEncoder().encode(subject))+"?=";
 const boundary="ace_"+Date.now()+"_"+Math.floor(Math.random()*1e6);
 const mime=[
  "To: "+to,"Subject: "+subjectEncoded,"MIME-Version: 1.0",
  "Content-Type: multipart/mixed; boundary=\""+boundary+"\"","","--"+boundary,
  "Content-Type: text/plain; charset=UTF-8","Content-Transfer-Encoding: base64","",
  enc(new TextEncoder().encode(message.replace(/\r?\n/g,"\r\n"))),
  "--"+boundary,
  "Content-Type: "+type+"; name=\""+name+"\"",
  "Content-Disposition: attachment; filename=\""+name+"\"",
  "Content-Transfer-Encoding: base64","",data.replace(/.{1,76}/g,"$&\r\n").trimEnd(),
  "--"+boundary+"--",""
 ].join("\r\n");
 try{
  const raw=url64(enc(new TextEncoder().encode(mime)));
  const r=await api.gmail.post("/gmail/v1/users/me/messages/send",{body:{raw}});
  if(r.status>=400||!r.body?.id)return res.status(502).json({sent:false,error:"O Gmail não confirmou o envio. Confira a pasta Enviados antes de repetir."});
  return res.json({sent:true,id:String(r.body.id),to,name});
 }catch(e){
  if(e.code==="SetupRequired")return res.status(412).json({sent:false,error:"Conecte o Gmail no Setup do Hatchable."});
  return res.status(502).json({sent:false,error:"Não foi possível confirmar o envio. Confira a pasta Enviados antes de tentar novamente."});
 }
}