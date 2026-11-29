import { ai } from "hatchable";
export const access = "admin";
export const methods = ["POST"];
export default async function(req,res) {
  res.setHeader("Cache-Control","no-store");
  const notes=req.body?.notes;
  if(typeof notes!=="string"||!notes.trim()||notes.length>4000) return res.status(400).json({error:"Informe as dicas em até 4.000 caracteres."});
  const literal=notes.trim().match(/^(?:diga|escreva|mande|envie)\s*(?:exatamente|apenas|s[oó]|somente)?\s*[:]?\s*["“]([^"”]+)["”][.!]?$/iu)?.[1]?.trim();
  if(literal)return res.json({text:literal});
  const request=notes.trim();
  const simpleAbsence=/^(?:bia[, ]+)?(?:(?:pode|poderia)\s+)?(?:elabore|elaborar|escreva|escrever|redija|redigir|prepare|preparar|faça|fazer)\s+(?:um|uma)\s+(?:(?:pequeno|pequena|breve|curto|curta)\s+)?(?:texto|mensagem|aviso)\s+(?:formal\s+)?(?:acerca\s+d[ae]|sobre|comunicando|informando)\s+(?:a\s+)?minha\s+ausência(?:\s+(?:para\s+o|no)\s+grupo\s+teste\s+ia)?[.!?]*$/iu;
  if(simpleAbsence.test(request)||/\b(?:avise|avisa|avisando|comunique|comunicando|informando|informe)(?:\s+(?:da|a|sobre a))?\s+minha\s+ausência(?:\s+(?:para\s+o|no)\s+grupo\s+teste\s+ia)?[.!?]*$/iu.test(request)){
    return res.json({text:"Prezados, informo que estarei ausente. Agradeço a compreensão."});
  }
  for(const model of ["gemini-3.5-flash-lite","gemini-3.1-flash-lite-preview","gemini-2.5-flash"]){
   try {
    const instruction='Você é Bia. Prepare uma mensagem curta e natural para o Grupo teste IA, em português brasileiro. Preserve os dados fornecidos e não invente detalhes. Só escreva hoje, amanhã ou qualquer data se o usuário a informar. Com assunto ou texto suficiente, inclusive uma saudação curta ditada ou um complemento dado depois de pedir envio, redija imediatamente. Trate a fala após Complemento como conteúdo ou instrução para completar a mensagem. Não exija que a pessoa repita o nome do grupo ou o pedido. Se o usuário indicar expressamente outro grupo, informe em question que o destino configurado é Grupo teste IA e pergunte se é para esse grupo. Só peça esclarecimento quando faltar uma informação indispensável. Se precisar de informação, comece a resposta com ESCLARECER: e escreva uma pergunta curta ao usuário. Quando o texto estiver pronto, devolva somente a mensagem que deve aparecer no grupo, como texto simples. Nunca solicite confirmação nem informe que enviou.';
    const reply=await ai.fetch({
      provider:"google",path:"/v1beta/models/"+model+":generateContent",
      purpose:"bia-mensagem-whatsapp",timeoutMs:12000,
      body:{
        systemInstruction:{parts:[{text:instruction}]},
        contents:[{role:"user",parts:[{text:notes}]}],
        generationConfig:{maxOutputTokens:1024}
      }
    });
    if(!reply.ok){console.warn("wa-draft provider",model,reply.status);continue;}
    const data=await reply.json();
    const output=data.candidates?.[0]?.content?.parts?.filter(part=>!part.thought).map(part=>part.text||"").join("").trim();
    if(!output)throw Error("Rascunho vazio");
    if(/^ESCLARECER\s*:/i.test(output))return res.json({question:output.replace(/^ESCLARECER\s*:\s*/i,"").slice(0,220)});
    return res.json({text:output.slice(0,4000)});
   } catch(error) {
    const status=Number(error?.status);
    const reason=String(error?.message||"");
    console.warn("wa-draft provider",model,/quota|rate.limit|429/i.test(reason)?"quota":/budget|credit|balance|spend/i.test(reason)?"budget":status||"unavailable");
   }
  }
  const normalized=request.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  if(/\b(?:minha ausencia|estou ausente|estarei ausente|vou (?:me )?ausentar|nao (?:vou|irei) (?:comparecer|participar)|nao (?:posso|poderei) (?:comparecer|participar|ir|estar presente))\b/.test(normalized)){
    return res.json({text:"Prezados, informo que estarei ausente. Agradeço a compreensão."});
  }
  return res.status(502).json({error:"A redação automática está temporariamente indisponível. Você pode ditar o texto no chat e tocar em Preparar envio ao Grupo teste IA para usar o texto como está."});
}