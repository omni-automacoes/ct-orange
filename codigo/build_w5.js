const L = require('./lib.js');
const W_ENVIAR = '6naJpuS8tloL0U5X';
const montar = `// Monta a mensagem de cada tarefa (texto livre dentro de 24h; template aprovado fora da janela)
const cfg = $('Config').first().json;
const T = cfg.textos || {};
const tp = cfg.templates || {};
const sub = (s, t, nv) => String(s || '').split('{nome_virgula}').join(nv).split('{hora}').join(t.hora || '').split('{dia}').join(t.dia || '').split('{quando}').join(t.quando || 'hoje');
const out = [];
for (const it of $input.all()) {
  const t = it.json;
  if (!t || !t.tipo) continue;
  const nv = t.nome ? ', ' + t.nome : '';
  let texto = '', template = null;
  if (t.tipo === 'lembrete') {
    texto = sub(T.lembrete, t, nv);
    if (!t.dentro_24h) template = { nome: tp.lembrete, parametros: [t.nome || 'tudo bem', (t.quando || 'hoje') + ' às ' + t.hora] };
  } else if (t.tipo === 'posvisita') {
    texto = sub(T.posvisita, t, nv);
    if (!t.dentro_24h) template = { nome: tp.posvisita, parametros: [t.nome || 'tudo bem'] };
  } else if (t.tipo === 'followup') {
    const arr = T.followup || [];
    texto = sub(arr[t.etapa - 1] || arr[arr.length - 1], t, nv);
    if (!t.dentro_24h) template = { nome: tp.followup, parametros: [t.nome || 'tudo bem'] };
  }
  out.push({ json: { lead_id: t.lead_id, telefone: t.telefone, texto, template, autor: 'sistema', tipo_registro: t.tipo, _tarefa: t } });
}
return out;`;
const nodes = [
  { id: 'cron', name: 'A cada 10 minutos', type: 'n8n-nodes-base.scheduleTrigger', typeVersion: 1.2, position: [0, -100],
    parameters: { rule: { interval: [{ field: 'minutes', minutesInterval: 10 }] } } },
  { id: 'wh', name: 'Executar agora (webhook)', type: 'n8n-nodes-base.webhook', typeVersion: 2, position: [0, 100], webhookId: 'ct-orange-rotinas-x7k2',
    parameters: { httpMethod: 'POST', path: 'ct-orange-rotinas-x7k2', responseMode: 'lastNode', options: {} } },
  Object.assign(L.rpc('Config', 'config_geral', '{}', [220, 0]), { executeOnce: true }),
  Object.assign(L.rpc('Tarefas pendentes', 'tarefas_pendentes', '{}', [440, 0]), { executeOnce: true }),
  L.codeInline('Montar mensagens', montar, [660, 0]),
  L.execWf('Enviar', W_ENVIAR, [880, 0], true, 'each'),
  L.codeInline('Tarefas executadas', "return $('Montar mensagens').all().map(it => ({ json: it.json._tarefa }));", [1100, 0]),
  L.rpc('Marcar como feita', 'marcar_tarefa', '{ p: $json }', [1320, 0]),
  L.codeInline('Resumo', "return [{ json: { tarefas: $('Montar mensagens').all().map(i => i.json._tarefa.tipo + ':' + (i.json._tarefa.nome || i.json._tarefa.telefone)) } }];", [1540, 0]),
];
nodes[7].parameters.options = { batching: { batch: { batchSize: 1, batchInterval: 100 } } };
const connections = L.conn([
  ['A cada 10 minutos', 'Config'], ['Executar agora (webhook)', 'Config'], ['Config', 'Tarefas pendentes'], ['Tarefas pendentes', 'Montar mensagens'],
  ['Montar mensagens', 'Enviar'], ['Enviar', 'Tarefas executadas'], ['Tarefas executadas', 'Marcar como feita'], ['Marcar como feita', 'Resumo'],
]);
L.upsert(process.argv[2], { name: '🟢CT Orange | Comercial - Lembretes e Follow-ups', nodes, connections, settings: L.settings })
  .catch(e => { console.error(e.message); process.exit(1); });
