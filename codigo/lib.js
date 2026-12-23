const fs = require('fs'), path = require('path');
const D = __dirname;
const SB = 'https://qfknhsbzjspqmwwqlklt.supabase.co/rest/v1/rpc/';
const CRED_SB = { supabaseApi: { id: 'HJFNZVNY2wcba1yN', name: 'Supabase - CT Orange' } };
const CRED_ANT = { anthropicApi: { id: '47m4JzdTZm2Tx1wp', name: 'Anthropic (OMNI AUTOMAÇÃO)' } };
const CRED_OAI = { openAiApi: { id: 'getTvPCjDFOcO0ih', name: 'OpenAI - Omni Automações' } };
const CRED_WA = { httpHeaderAuth: { id: 'Dfq9MBtZggSkeBK5', name: 'WhatsApp Cloud API - Omni (global)' } };
let n = 0;
const id = () => 'n' + (++n);
const code = (name, file, pos, mode = 'runOnceForAllItems') => ({ id: id(), name, type: 'n8n-nodes-base.code', typeVersion: 2, position: pos,
  parameters: { mode, jsCode: fs.readFileSync(path.join(D, file), 'utf8') } });
const codeInline = (name, js, pos, mode = 'runOnceForAllItems') => ({ id: id(), name, type: 'n8n-nodes-base.code', typeVersion: 2, position: pos, parameters: { mode, jsCode: js } });
const rpc = (name, fn, bodyExpr, pos, extra = {}) => ({ id: id(), name, type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2, position: pos, credentials: CRED_SB,
  retryOnFail: true, maxTries: 3, waitBetweenTries: 1500, ...extra,
  parameters: { method: 'POST', url: SB + fn, authentication: 'predefinedCredentialType', nodeCredentialType: 'supabaseApi',
    sendBody: true, specifyBody: 'json', jsonBody: '={{ JSON.stringify(' + bodyExpr + ') }}', options: {} } });
const claude = (name, bodyExpr, pos) => ({ id: id(), name, type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2, position: pos, credentials: CRED_ANT,
  retryOnFail: true, maxTries: 3, waitBetweenTries: 3000,
  parameters: { method: 'POST', url: 'https://api.anthropic.com/v1/messages', authentication: 'predefinedCredentialType', nodeCredentialType: 'anthropicApi',
    sendHeaders: true, headerParameters: { parameters: [{ name: 'anthropic-version', value: '2023-06-01' }] },
    sendBody: true, specifyBody: 'json', jsonBody: '={{ JSON.stringify(' + bodyExpr + ') }}', options: { timeout: 90000 } } });
const iff = (name, leftExpr, pos) => ({ id: id(), name, type: 'n8n-nodes-base.if', typeVersion: 2.2, position: pos,
  parameters: { conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'loose', version: 2 },
    conditions: [{ id: 'c1', leftValue: '={{ ' + leftExpr + ' }}', rightValue: true, operator: { type: 'boolean', operation: 'true', singleValue: true } }], combinator: 'and' }, options: {} } });
const execWf = (name, wfId, pos, wait = true, mode = 'once') => ({ id: id(), name, type: 'n8n-nodes-base.executeWorkflow', typeVersion: 1.4, position: pos,
  parameters: { workflowId: { __rl: true, mode: 'id', value: wfId }, workflowInputs: { mappingMode: 'defineBelow', value: {}, matchingColumns: [], schema: [], attemptToConvertTypes: false, convertFieldsToString: true },
    mode, options: { waitForSubWorkflow: wait } } });
const conn = (pairs) => {
  const c = {};
  for (const [from, to, out = 0] of pairs) {
    c[from] = c[from] || { main: [] };
    while (c[from].main.length <= out) c[from].main.push([]);
    c[from].main[out].push({ node: to, type: 'main', index: 0 });
  }
  return c;
};
const settings = { executionOrder: 'v1', errorWorkflow: 'l-fP7Ezi_AGWW03hdCWJQ', timezone: 'America/Sao_Paulo', saveDataSuccessExecution: 'all', saveDataErrorExecution: 'all' };
async function api(method, p, body) {
  const r = await fetch(process.env.N8N_URL + '/api/v1' + p, { method, headers: { 'X-N8N-API-KEY': process.env.N8N_KEY, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text();
  if (!r.ok) throw new Error(r.status + ' ' + t.slice(0, 500));
  return t ? JSON.parse(t) : {};
}
async function upsert(wfId, wf) {
  const res = wfId ? await api('PUT', '/workflows/' + wfId, wf) : await api('POST', '/workflows', wf);
  await api('POST', '/workflows/' + res.id + '/activate');
  console.log('ok', res.id, res.name, res.nodes.length + ' nós');
  return res.id;
}
module.exports = { code, codeInline, rpc, claude, iff, execWf, conn, settings, upsert, api, CRED_OAI, CRED_WA, CRED_ANT, CRED_SB, id };
