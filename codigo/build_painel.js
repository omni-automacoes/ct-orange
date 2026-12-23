const L = require('./lib.js');
const fs = require('fs');
(async () => {
  const keys = await (await fetch(`https://api.supabase.com/v1/projects/${process.env.SB_REF}/api-keys?reveal=true`, { headers: { Authorization: 'Bearer ' + process.env.SB_PAT } })).json();
  const anon = keys.find(k => k.name === 'anon').api_key;
  let html = fs.readFileSync('C:/Users/rodri/Documents/OMNI AUTOMAÇÕES/CT ORANGE/painel/painel.html', 'utf8');
  html = html.replace('__SUPABASE_URL__', process.env.SB_URL).replace('__SUPABASE_ANON__', anon);
  const nodes = [
    { id: 'w', name: 'Abrir painel', type: 'n8n-nodes-base.webhook', typeVersion: 2, position: [0, 0], webhookId: 'ct-orange-painel',
      parameters: { httpMethod: 'GET', path: 'ct-orange-painel', responseMode: 'responseNode', options: {} } },
    { id: 'r', name: 'Página do painel', type: 'n8n-nodes-base.respondToWebhook', typeVersion: 1.1, position: [240, 0],
      parameters: { respondWith: 'text', responseBody: html, options: { responseHeaders: { entries: [{ name: 'Content-Type', value: 'text/html; charset=utf-8' }, { name: 'Cache-Control', value: 'no-store' }] } } } },
  ];
  await L.upsert(process.argv[2], { name: '🟢CT Orange | Painel do Cliente (página)', nodes, connections: L.conn([['Abrir painel', 'Página do painel']]), settings: { ...L.settings, saveDataSuccessExecution: 'none' } });
})().catch(e => { console.error(e.message); process.exit(1); });
