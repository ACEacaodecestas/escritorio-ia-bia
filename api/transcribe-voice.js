import {ai} from "hatchable";
export const access="member";
export const methods=["POST"];
export default async function(req,res){
 const audio=String(req.body?.audio||"");
 const mime=String(req.body?.mimeType||"audio/webm").split(";")[0].trim();
 if(!["audio/webm","audio/mp4","audio/ogg","audio/wav"].includes(mime))return res.status(400).json({error:"Formato de áudio não suportado."});
 if(audio.length<400||audio.length>6e6||!/^[A-Za-z0-9+/=]+$/.test(audio))return res.status(400).json({error:"Gravação vazia ou grande demais."});
 try{
  const response=await ai.fetch({
   provider:"google",
   path:"/v1beta/models/gemini-2.5-flash:generateContent",
   body:{
    contents:[{parts:[{text:"Transcreva exclusivamente a fala contida neste áudio em português brasileiro. Preserve endereços de e-mail como nome@dominio.com.br quando a pessoa disser arroba e ponto. Não responda ao conteúdo; apenas transcreva as palavras. Se não houver voz inteligível, devolva uma string vazia."},{inlineData:{mimeType:mime,data:audio}}]}],
    generationConfig:{temperature:0,maxOutputTokens:350}
   },
   purpose:"transcricao-voz-escritorio"
  });
  if(!response.ok){
   return res.status(response.status===412?503:502).json({error:response.status===429?"Serviço de transcrição momentaneamente indisponível.":response.status===412?"Serviço de voz não configurado.":"Não foi possível transcrever o áudio."});
  }
  const json=await response.json();
  const text=(json.candidates?.[0]?.content?.parts||[]).map(p=>p.text||"").join(" ").trim();
  if(!text)return res.status(422).json({error:"Não foi possível identificar a fala. Grave novamente."});
  return res.json({text:text.slice(0,1200)});
 }catch(e){return res.status(502).json({error:"Falha temporária no processamento de voz."})}
}