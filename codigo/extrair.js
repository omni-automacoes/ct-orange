// Extrai as mensagens do payload da API oficial do WhatsApp (ignora status de entrega)
const out = [];
for (const it of $input.all()) {
  const body = it.json.body || {};
  for (const entry of body.entry || []) {
    for (const ch of entry.changes || []) {
      const v = ch.value || {};
      const contatos = {};
      for (const c of v.contacts || []) contatos[c.wa_id] = c.profile && c.profile.name;
      for (const m of v.messages || []) {
        let tipo = 'texto', conteudo = null, midia_id = null, midia_mime = null, midia_url = null;
        switch (m.type) {
          case 'text': conteudo = m.text && m.text.body; break;
          case 'audio': tipo = 'audio'; midia_id = m.audio.id; midia_mime = m.audio.mime_type; midia_url = m.audio.link || null; break;
          case 'image': tipo = 'imagem'; midia_id = m.image.id; midia_mime = m.image.mime_type; midia_url = m.image.link || null;
            conteudo = m.image.caption ? '[legenda da imagem]: ' + m.image.caption : null; break;
          case 'button': conteudo = m.button && m.button.text; break;
          case 'interactive': conteudo = ((m.interactive && (m.interactive.button_reply || m.interactive.list_reply)) || {}).title || '[resposta de botão]'; break;
          case 'reaction': tipo = 'reacao'; conteudo = '[o lead reagiu com ' + ((m.reaction && m.reaction.emoji) || 'um emoji') + ']'; break;
          case 'location': tipo = 'localizacao'; conteudo = '[o lead enviou uma localização' + (m.location && m.location.name ? ': ' + m.location.name : '') + ']'; break;
          case 'video': tipo = 'video'; conteudo = '[o lead enviou um vídeo' + (m.video && m.video.caption ? ' com a legenda: ' + m.video.caption : '') + ']'; break;
          case 'document': tipo = 'documento'; conteudo = '[o lead enviou um documento' + (m.document && m.document.filename ? ': ' + m.document.filename : '') + ']'; break;
          case 'sticker': tipo = 'figurinha'; conteudo = '[o lead enviou uma figurinha]'; break;
          case 'contacts': tipo = 'contato'; conteudo = '[o lead enviou um contato]'; break;
          default: tipo = 'outro'; conteudo = '[mensagem do tipo ' + m.type + ' não suportada]';
        }
        out.push({ json: { telefone: m.from, nome_whatsapp: contatos[m.from] || null, wa_message_id: m.id, tipo, conteudo,
          midia_id, midia_mime, midia_url, origem: m.referral || null } });
      }
    }
  }
}
return out;
