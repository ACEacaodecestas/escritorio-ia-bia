import {ai} from "hatchable";
export const access="member";
export const methods=["POST"];
export default async function(req,res){
 const instruction=String(req.body?.instruction||"").trim().slice(0,1500);
 const subject=String(req.body?.subject||"").trim().slice(0,160);
 if(!instruction)return res.status(400).json({error:"Descreva o conteúdo da mensagem."});
 try{
  const result=await ai.generateText({
   purpose:"bia-email-draft",model:"gemini",userId:req.member.id,maxTokens:550,
   system:"Você é Bia, assistente profissional do Aislan. Redija somente o corpo de um e-mail em português brasileiro natural, conciso, cordial, segundo a solicitação. Nada de inventar nomes, datas, transações concluídas, detalhes pessoais ou promessas. Se o tema for agradecer pela compra de uma casa, escreva um agradecimento sincero e elegante, sem supor que a venda foi realizada por um agente específico. Termine com 'Atenciosamente,\\nAislan'. Não coloque destinatário, assunto, códigos Markdown ou comentários. O usuário revisará antes do envio.",
   prompt:"Assunto pretendido: "+subject+"\nInstrução: "+instruction
  });
  const text=String(result.text||"").trim();
  if(!text)return res.status(502).json({error:"A IA não retornou um texto."});
  return res.json({body:text,mode:"ai"});
 }catch(e){
  return res.status(503).json({error:"A IA avançada ainda não está habilitada nesta conta.",setup_required:true});
 }
}