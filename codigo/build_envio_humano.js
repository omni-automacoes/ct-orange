// Envio de mensagem escrita pela equipe no painel (POST /webhook/ct-orange-painel-enviar).
// O painel manda o token de login do usuário; o Supabase confere o login e a janela de 24h (preparar_envio_humano).
// Sem login válido ou fora da janela, nada é enviado.
// Uso: node build_envio_humano.js [id do workflow]
const fs = require('fs'), path = require('path');
const L = require('./lib.js');
const PATH = 'ct-orange-painel-enviar';
const W_ENVIAR = '6naJpuS8tloL0U5X';
const cfg = fs.readFileSync(path.join(__dirname, '../painel-site/assets/config.js'), 'utf8');
const SB = cfg.match(/supabaseUrl: '([^']+)'/)[1];
const ANON = cfg.match(/supabaseAnonKey: '([^']+)'/)[1]; // chave pública (a mesma do site)

const nodes = [
  { id: 'w', name: 'Painel (POST)', type: 'n8n-nodes-base.webhook', typeVersion: 2, position: [0, 0], webhookId: PATH,
    parameters: { httpMethod: 'POST', path: PATH, responseMode: 'responseNode', options: { allowedOrigins: '*' } } },
  { id: 'v', name: 'Validar login e janela', type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2, position: [240, 0],
    parameters: { method: 'POST', url: SB + '/rest/v1/rpc/preparar_envio_humano', sendHeaders: true,
      headerParameters: { parameters: [
        { name: 'apikey', value: ANON },
        { name: 'Authorization', value: "={{ $json.headers.authorization || 'Bearer sem-login' }}" } ] },
      sendBody: true, specifyBody: 'json',
      jsonBody: '={{ JSON.stringify({ p_lead_id: ($json.body || {}).lead_id || null, p_texto: String(($json.body || {}).texto || "") }) }}',
      options: { timeout: 15000, response: { response: { neverError: true, responseFormat: 'json' } } } } },
  L.iff('Pode enviar?', '$json.ok === true', [480, 0]),
  L.codeInline('Montar envio', "const r = $input.first().json;\nreturn [{ json: { lead_id: r.lead_id, telefone: r.telefone, texto: r.texto, autor: 'humano', tipo_registro: 'texto' } }];", [720, -100]),
  L.execWf('Enviar', W_ENVIAR, [960, -100], true, 'once'),
  { id: 'ok', name: 'Responder resultado', type: 'n8n-nodes-base.respondToWebhook', typeVersion: 1.1, position: [1200, -100],
    parameters: { respondWith: 'json',
      responseBody: "={{ JSON.stringify($json.status_envio === 'erro' ? { ok: false, codigo: 'falha_whatsapp', motivo: 'O WhatsApp não aceitou a mensagem. Ela ficou marcada como não entregue na conversa.' } : { ok: true, status: $json.status_envio, mensagem_id: $json.mensagem_id }) }}", options: {} } },
  { id: 'nao', name: 'Responder recusa', type: 'n8n-nodes-base.respondToWebhook', typeVersion: 1.1, position: [720, 120],
    parameters: { respondWith: 'json',
      responseBody: "={{ JSON.stringify($json.codigo ? { ok: false, codigo: $json.codigo, motivo: $json.motivo } : { ok: false, codigo: 'sem_login', motivo: 'Entre no painel novamente para enviar mensagens.' }) }}",
      options: { responseCode: "={{ !$json.codigo || $json.codigo === 'sem_login' ? 401 : 422 }}" } } },
];
const connections = L.conn([
  ['Painel (POST)', 'Validar login e janela'], ['Validar login e janela', 'Pode enviar?'],
  ['Pode enviar?', 'Montar envio', 0], ['Pode enviar?', 'Responder recusa', 1],
  ['Montar envio', 'Enviar'], ['Enviar', 'Responder resultado'],
]);
// execuções com sucesso não são guardadas: elas teriam o token de login do usuário
L.upsert(process.argv[2], { name: '🟢CT Orange | Painel - Enviar Mensagem da Equipe', nodes, connections, settings: { ...L.settings, saveDataSuccessExecution: 'none' } })
  .catch((e) => { console.error(e.message); process.exit(1); });
