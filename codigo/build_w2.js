const L = require('./lib.js');
const W_ENVIAR = '6naJpuS8tloL0U5X', W_NOTIF = 'uhe9CrSfyMSXSwST';
const nodes = [
  { id: 'trig', name: 'Entrada', type: 'n8n-nodes-base.executeWorkflowTrigger', typeVersion: 1.3, position: [0, 0], parameters: { inputSource: 'passthrough' } },
  L.rpc('Contexto', 'obter_contexto', '{ p_lead_id: $json.lead_id, p_mensagem_id: $json.mensagem_id ?? null }', [220, 0]),
  L.iff('Deve responder?', '$json.eh_ultima === true && $json.lead.ia_ativa === true && $json.novas.length > 0', [440, 0]),
  L.rpc('Marcar lidas', 'concluir_turno', '{ p_lead_id: $json.lead.id, p_ids: $json.novas.map(n => n.id) }', [660, 0]),
  L.code('Montar pedido', 'montar_pedido.js', [880, 0]),
  L.claude('Claude', '$json.body', [1100, 0]),
  L.code('Ler resposta', 'ler_resposta.js', [1320, 0]),
  L.rpc('Registrar uso', 'registrar_evento', "{ p: { lead_id: $('Montar pedido').first().json.lead_id, tipo: 'ia_uso', dados: { modelo: $('Montar pedido').first().json.body.model, entrada: $json.uso.input_tokens, saida: $json.uso.output_tokens } } }", [1540, -200], { continueOnFail: true }),
  L.rpc('Aplicar ações', 'aplicar_acoes', "{ p_lead_id: $('Montar pedido').first().json.lead_id, p_acoes: $json.acoes }", [1540, 0]),
  L.iff('Ação ok?', '$json.ok', [1760, 0]),
  L.code('Montar correção', 'montar_correcao.js', [1980, 200]),
  L.claude('Claude (correção)', '$json.body', [2200, 200]),
  L.code('Ler correção', 'ler_resposta.js', [2420, 200]),
  L.rpc('Aplicar correção', 'aplicar_acoes', "{ p_lead_id: $('Montar pedido').first().json.lead_id, p_acoes: $json.acoes }", [2640, 200]),
  L.code('Final', 'final.js', [2860, 0]),
  L.execWf('Enviar mensagens', W_ENVIAR, [3080, 0], true, 'each'),
  L.codeInline('Resumo', "const f = $('Final').first().json;\nreturn [{ json: { lead_id: f.lead_id, evento: f._notificar, agendamento: f._agendamento, enviadas: $input.all().length } }];", [3300, 0]),
  L.iff('Avisar equipe?', '!!$json.evento', [3520, 0]),
  L.execWf('Notificar equipe', W_NOTIF, [3740, 0], false, 'once'),
];
const connections = L.conn([
  ['Entrada', 'Contexto'], ['Contexto', 'Deve responder?'], ['Deve responder?', 'Marcar lidas'], ['Marcar lidas', 'Montar pedido'],
  ['Montar pedido', 'Claude'], ['Claude', 'Ler resposta'], ['Ler resposta', 'Aplicar ações'], ['Ler resposta', 'Registrar uso'],
  ['Aplicar ações', 'Ação ok?'], ['Ação ok?', 'Final', 0], ['Ação ok?', 'Montar correção', 1],
  ['Montar correção', 'Claude (correção)'], ['Claude (correção)', 'Ler correção'], ['Ler correção', 'Aplicar correção'], ['Aplicar correção', 'Final'],
  ['Final', 'Enviar mensagens'], ['Enviar mensagens', 'Resumo'], ['Resumo', 'Avisar equipe?'], ['Avisar equipe?', 'Notificar equipe'],
]);
L.upsert(process.argv[2], { name: '🟢CT Orange | Comercial - Agente IA', nodes, connections, settings: L.settings })
  .catch(e => { console.error(e.message); process.exit(1); });
