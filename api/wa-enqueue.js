import { db } from "hatchable";
export const access = "admin";
export const methods = ["POST"];

export default async function (req, res) {
  res.setHeader("Cache-Control", "no-store");
  const message = typeof req.body?.text === "string" ? req.body.text.trim() : "";
  if (!message || message.length > 4000) return res.status(400).json({error:"Informe um texto de até 4.000 caracteres."});
  const { rows } = await db.query("SELECT token FROM bia_automate_connection WHERE id = 1");
  if (!rows.length) return res.status(409).json({error:"A conexão do Automate ainda precisa ser configurada no Escritório."});
  const reply = await fetch("https://bia-entrada-grupo.hatchable.site/api/outbox", {
    method:"PUT", headers:{"Content-Type":"application/json","X-Bia-Key":rows[0].token},
    body:JSON.stringify({text:message}), redirect:"error", signal:AbortSignal.timeout(8000)
  }).catch(() => null);
  if (!reply?.ok) return res.status(502).json({error:"Não consegui confirmar se a mensagem entrou na fila."});
  return res.status(202).json({queued:true});
}