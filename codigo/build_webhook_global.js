// Webhook GLOBAL do App da Omni na Meta (WhatsApp Cloud API).
// Recebe os eventos de TODOS os clientes, confere a assinatura da Meta e repassa cada evento
// para o webhook do cliente certo, usando a tabela de rotas do N8N "omni_whatsapp_rotas".
// Uso: node build_webhook_global.js [id do workflow] [app_secret opcional]
const L = require('./lib.js');
const PATH = 'omni-whatsapp';
const VERIFY_TOKEN = 'omni_meta_0e10e21fc9f6f30f35';
const TABELA_ROTAS = 'SCeod5nbPe0jhvm9';
const APP_SECRET = process.argv[3] || ''; // App Secret do App (Configurações do app > Básico). Vazio = não valida.

// Lê o corpo exatamente como a Meta enviou (necessário para conferir a assinatura)
const lerCorpo = `const it = $input.first();
let raw = '';
try { raw = (await this.helpers.getBinaryDataBuffer(0, 'data')).toString('utf8'); } catch (e) { raw = JSON.stringify(it.json.body || {}); }
return [{ json: { raw, recebido: String((it.json.headers || {})['x-hub-signature-256'] || ''), body: it.json.body || {} } }];`;

const validar = `// Confere a assinatura da Meta (X-Hub-Signature-256) e separa cada evento (uma alteração por item)
const APP_SECRET_CONFIGURADO = ${APP_SECRET ? 'true' : 'false'};
const it = $input.first();
const body = it.json.body || {};
if (APP_SECRET_CONFIGURADO && it.json.recebido !== 'sha256=' + it.json.assinatura_calculada) return [{ json: { assinatura_invalida: true } }];
const out = [];
for (const entry of body.entry || []) {
  for (const change of entry.changes || []) {
    const v = change.value || {};
    out.push({ json: {
      waba_id: String(entry.id || ''),
      phone_number_id: String((v.metadata && v.metadata.phone_number_id) || ''),
      campo: change.field || '',
      payload: { object: body.object || 'whatsapp_business_account', entry: [{ id: entry.id, changes: [change] }] },
    } });
  }
}
return out.length ? out : [{ json: { vazio: true } }];`;

const rotear = `// Acha o cliente de cada evento: primeiro pelo phone_number_id, depois pela conta (WABA)
const rotas = $('Rotas').all().map(r => r.json).filter(r => r.ativo && r.destino_url);
return $('Validar e separar').all().map(({ json: e }) => {
  if (e.assinatura_invalida || e.vazio) return { json: { ...e, rota: null } };
  const r = (e.phone_number_id && rotas.find(x => x.phone_number_id && x.phone_number_id === e.phone_number_id))
    || rotas.find(x => x.waba_id && x.waba_id === e.waba_id) || null;
  return { json: { ...e, cliente: r ? r.cliente : null, rota: r ? r.destino_url : null } };
});`;

const nodes = [
  { id: 'wget', name: 'Verificação da Meta (GET)', type: 'n8n-nodes-base.webhook', typeVersion: 2, position: [0, -260], webhookId: PATH + '-get',
    parameters: { httpMethod: 'GET', path: PATH, responseMode: 'responseNode', options: {} } },
  { id: 'rget', name: 'Responder verificação', type: 'n8n-nodes-base.respondToWebhook', typeVersion: 1.1, position: [240, -260],
    parameters: { respondWith: 'text', responseBody: "={{ $json.query['hub.mode'] === 'subscribe' && $json.query['hub.verify_token'] === '" + VERIFY_TOKEN + "' ? $json.query['hub.challenge'] : 'token invalido' }}",
      options: { responseCode: "={{ $json.query['hub.verify_token'] === '" + VERIFY_TOKEN + "' ? 200 : 403 }}" } } },
  { id: 'wpost', name: 'Eventos da Meta (POST)', type: 'n8n-nodes-base.webhook', typeVersion: 2, position: [0, 0], webhookId: PATH + '-post',
    parameters: { httpMethod: 'POST', path: PATH, responseMode: 'onReceived', options: { rawBody: true } } },
  L.codeInline('Ler corpo', lerCorpo, [220, 0]),
  { id: 'hmac', name: 'Calcular assinatura', type: 'n8n-nodes-base.crypto', typeVersion: 1, position: [440, 0],
    parameters: { action: 'hmac', type: 'SHA256', value: '={{ $json.raw }}', secret: APP_SECRET || 'sem-segredo', dataPropertyName: 'assinatura_calculada', encoding: 'hex' } },
  L.codeInline('Validar e separar', validar, [660, 0]),
  { id: 'rotas', name: 'Rotas', type: 'n8n-nodes-base.dataTable', typeVersion: 1.1, position: [880, 0], executeOnce: true, alwaysOutputData: true,
    parameters: { resource: 'row', operation: 'get', dataTableId: { __rl: true, mode: 'id', value: TABELA_ROTAS }, returnAll: true } },
  L.codeInline('Achar cliente', rotear, [1100, 0]),
  { id: 'temrota', name: 'Tem cliente?', type: 'n8n-nodes-base.if', typeVersion: 2.2, position: [1320, 0],
    parameters: { conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'loose', version: 2 },
      conditions: [{ id: 'c1', leftValue: '={{ $json.rota }}', rightValue: '', operator: { type: 'string', operation: 'notEmpty', singleValue: true } }], combinator: 'and' }, options: {} } },
  { id: 'enviar', name: 'Repassar ao cliente', type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2, position: [1540, -100],
    retryOnFail: true, maxTries: 3, waitBetweenTries: 2000, continueOnFail: true,
    parameters: { method: 'POST', url: '={{ $json.rota }}', sendBody: true, specifyBody: 'json', jsonBody: '={{ JSON.stringify($json.payload) }}',
      sendHeaders: true, headerParameters: { parameters: [{ name: 'X-Omni-Roteador', value: 'webhook-global' }] }, options: { timeout: 15000 } } },
  { id: 'semrota', name: 'Sem cliente (ignorado)', type: 'n8n-nodes-base.noOp', typeVersion: 1, position: [1540, 120], parameters: {} },
];
const connections = L.conn([
  ['Verificação da Meta (GET)', 'Responder verificação'],
  ['Eventos da Meta (POST)', 'Ler corpo'], ['Ler corpo', 'Calcular assinatura'], ['Calcular assinatura', 'Validar e separar'], ['Validar e separar', 'Rotas'], ['Rotas', 'Achar cliente'], ['Achar cliente', 'Tem cliente?'],
  ['Tem cliente?', 'Repassar ao cliente', 0], ['Tem cliente?', 'Sem cliente (ignorado)', 1],
]);
L.upsert(process.argv[2], { name: '🟢Omni | WhatsApp - Webhook Global (Meta)', nodes, connections,
  settings: { ...L.settings, saveDataSuccessExecution: 'all' } })
  .catch((e) => { console.error(e.message); process.exit(1); });
