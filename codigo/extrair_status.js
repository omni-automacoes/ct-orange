// Extrai os avisos de entrega da Meta (enviado, entregue, lido, falha) das mensagens que nós enviamos
const out = [];
for (const it of $input.all()) {
  for (const entry of (it.json.body || {}).entry || []) {
    for (const ch of entry.changes || []) {
      for (const s of (ch.value || {}).statuses || []) {
        const e = (s.errors || [])[0];
        out.push({ json: { wa_message_id: s.id, status: s.status, erro: e ? [e.code, e.title, (e.error_data || {}).details || e.message].filter(Boolean).join(' - ') : null } });
      }
    }
  }
}
return out;
