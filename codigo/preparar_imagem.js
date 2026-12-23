// Converte a imagem baixada em base64 e monta o pedido de descrição ao Claude
const out = [];
const items = $input.all();
for (let i = 0; i < items.length; i++) {
  const bin = items[i].binary && items[i].binary.data;
  let body = null;
  if (bin) {
    const buf = await this.helpers.getBinaryDataBuffer(i, 'data');
    let mime = (bin.mimeType || 'image/jpeg').split(';')[0];
    if (!['image/jpeg', 'image/png', 'image/gif', 'image/webp'].includes(mime)) mime = 'image/jpeg';
    body = {
      model: 'claude-haiku-5-5', max_tokens: 2000, output_config: { effort: 'low' },
      messages: [{ role: 'user', content: [
        { type: 'image', source: { type: 'base64', media_type: mime, data: buf.toString('base64') } },
        { type: 'text', text: 'Um lead enviou esta imagem no WhatsApp de uma academia. Descreva objetivamente em português, em no máximo 3 frases, o que aparece. Se houver texto legível relevante (preços, horários, mensagens), transcreva-o. Responda só com a descrição.' }
      ] }]
    };
  }
  out.push({ json: { body }, pairedItem: { item: i } });
}
return out;
