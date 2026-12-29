const L = require('./lib.js');
const W_AGENTE = 'gKqEzHXFt8GvfnEz';
const VERIFY_TOKEN = 'ctorange_verifica_2026';
const PATH = 'ct-orange-whatsapp';

const httpGet = (name, urlExpr, pos, cred, file = false, extra = {}) => ({
  id: L.id(), name, type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2, position: pos, ...extra,
  ...(cred ? { credentials: L.CRED_WA } : {}),
  parameters: { method: 'GET', url: urlExpr,
    ...(cred ? { authentication: 'genericCredentialType', genericAuthType: 'httpHeaderAuth' } : {}),
    options: file ? { response: { response: { responseFormat: 'file', outputPropertyName: 'data' } } } : {} } });

const nodes = [
  // Verificação do webhook pela Meta (GET)
  { id: 'wget', name: 'Webhook (verificação)', type: 'n8n-nodes-base.webhook', typeVersion: 2, position: [0, -300], webhookId: PATH + '-get',
    parameters: { httpMethod: 'GET', path: PATH, responseMode: 'responseNode', options: {} } },
  { id: 'rget', name: 'Responder verificação', type: 'n8n-nodes-base.respondToWebhook', typeVersion: 1.1, position: [220, -300],
    parameters: { respondWith: 'text', responseBody: "={{ $json.query['hub.verify_token'] === '" + VERIFY_TOKEN + "' ? $json.query['hub.challenge'] : 'token invalido' }}", options: {} } },
  // Recebimento de mensagens (POST)
  { id: 'wpost', name: 'Webhook (mensagens)', type: 'n8n-nodes-base.webhook', typeVersion: 2, position: [0, 0], webhookId: PATH + '-post',
    parameters: { httpMethod: 'POST', path: PATH, responseMode: 'onReceived', options: {} } },
  L.code('Extrair mensagens', 'extrair.js', [220, 0]),
  // avisos de entregue/lido das mensagens enviadas (tiques do painel)
  L.code('Extrair status', 'extrair_status.js', [220, 240]),
  L.rpc('Atualizar status', 'atualizar_status_envio', '{ p: $json }', [440, 240], { continueOnFail: true }),
  L.rpc('Registrar entrada', 'registrar_mensagem_entrada', '{ p: $json }', [440, 0]),
  L.iff('Mensagem nova?', '$json.duplicada === false', [660, 0]),
  L.iff('Tem mídia?', "['audio','imagem'].includes($('Extrair mensagens').item.json.tipo)", [880, 0]),
  L.iff('Link direto?', "!!$('Extrair mensagens').item.json.midia_url", [1100, -200]),
  httpGet('Baixar (link)', "={{ $('Extrair mensagens').item.json.midia_url }}", [1320, -300], false, true, { continueOnFail: true }),
  httpGet('URL da mídia (Meta)', "=https://graph.facebook.com/v21.0/{{ $('Extrair mensagens').item.json.midia_id }}", [1320, -120], true, false, { continueOnFail: true }),
  httpGet('Baixar (Meta)', '={{ $json.url }}', [1540, -120], true, true, { continueOnFail: true }),
  L.iff('É áudio?', "$('Extrair mensagens').item.json.tipo === 'audio'", [1760, -200]),
  L.codeInline('Ajustar arquivo', "for (const it of $input.all()) { if (it.binary && it.binary.data) { it.binary.data.fileName = 'audio.ogg'; it.binary.data.mimeType = 'audio/ogg'; } }\nreturn $input.all();", [1980, -320]),
  { id: L.id(), name: 'Transcrever áudio', type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2, position: [2200, -320], credentials: L.CRED_OAI,
    continueOnFail: true, retryOnFail: true, maxTries: 2,
    parameters: { method: 'POST', url: 'https://api.openai.com/v1/audio/transcriptions', authentication: 'predefinedCredentialType', nodeCredentialType: 'openAiApi',
      sendBody: true, contentType: 'multipart-form-data',
      bodyParameters: { parameters: [
        { parameterType: 'formBinaryData', name: 'file', inputDataFieldName: 'data' },
        { parameterType: 'formData', name: 'model', value: 'gpt-4o-mini-transcribe' },
        { parameterType: 'formData', name: 'language', value: 'pt' } ] }, options: {} } },
  L.rpc('Salvar transcrição', 'atualizar_mensagem',
    "{ p_id: $('Registrar entrada').item.json.mensagem_id, p_conteudo: $json.text ? '[áudio transcrito]: ' + $json.text : null }", [2420, -320]),
  L.code('Preparar imagem', 'preparar_imagem.js', [1980, -80]),
  Object.assign(L.claude('Descrever imagem', '$json.body', [2200, -80]), { continueOnFail: true }),
  L.rpc('Salvar descrição', 'atualizar_mensagem',
    "{ p_id: $('Registrar entrada').item.json.mensagem_id, p_conteudo: (($json.content || []).filter(c => c.type === 'text').map(c => c.text).join(' ').trim() ? '[imagem enviada pelo lead: ' + ($json.content || []).filter(c => c.type === 'text').map(c => c.text).join(' ').trim() + ']' : '[imagem que não pôde ser analisada]') + ($('Extrair mensagens').item.json.conteudo ? ' ' + $('Extrair mensagens').item.json.conteudo : '') }", [2420, -80]),
  { id: L.id(), name: 'Esperar mais mensagens', type: 'n8n-nodes-base.wait', typeVersion: 1.1, position: [2640, 0], webhookId: 'ct-orange-espera',
    parameters: { amount: 15, unit: 'seconds' } },
  L.codeInline('Dados para o agente', "return $input.all().map((it, i) => ({ json: { lead_id: $('Registrar entrada').itemMatching(i).json.lead_id, mensagem_id: $('Registrar entrada').itemMatching(i).json.mensagem_id } }));", [2860, 0]),
  L.execWf('Chamar agente', W_AGENTE, [3080, 0], false, 'each'),
];
const connections = L.conn([
  ['Webhook (verificação)', 'Responder verificação'],
  ['Webhook (mensagens)', 'Extrair mensagens'], ['Webhook (mensagens)', 'Extrair status'], ['Extrair status', 'Atualizar status'], ['Extrair mensagens', 'Registrar entrada'], ['Registrar entrada', 'Mensagem nova?'],
  ['Mensagem nova?', 'Tem mídia?'],
  ['Tem mídia?', 'Link direto?', 0], ['Tem mídia?', 'Esperar mais mensagens', 1],
  ['Link direto?', 'Baixar (link)', 0], ['Link direto?', 'URL da mídia (Meta)', 1], ['URL da mídia (Meta)', 'Baixar (Meta)'],
  ['Baixar (link)', 'É áudio?'], ['Baixar (Meta)', 'É áudio?'],
  ['É áudio?', 'Ajustar arquivo', 0], ['É áudio?', 'Preparar imagem', 1],
  ['Ajustar arquivo', 'Transcrever áudio'], ['Transcrever áudio', 'Salvar transcrição'], ['Salvar transcrição', 'Esperar mais mensagens'],
  ['Preparar imagem', 'Descrever imagem'], ['Descrever imagem', 'Salvar descrição'], ['Salvar descrição', 'Esperar mais mensagens'],
  ['Esperar mais mensagens', 'Dados para o agente'], ['Dados para o agente', 'Chamar agente'],
]);
L.upsert(process.argv[2], { name: '🟢CT Orange | WhatsApp - Receber Mensagens', nodes, connections, settings: L.settings })
  .catch(e => { console.error(e.message); process.exit(1); });
