// Lê a resposta JSON do Claude
const r = $json;
if (r.error) throw new Error('Erro da API Anthropic: ' + JSON.stringify(r.error).slice(0, 300));
if (r.stop_reason === 'refusal') throw new Error('A IA recusou responder: ' + JSON.stringify(r.stop_details || {}));
const txt = (r.content || []).filter(c => c.type === 'text').map(c => c.text).join('');
let out;
try { out = JSON.parse(txt); } catch (e) { throw new Error('Resposta da IA não é JSON válido: ' + txt.slice(0, 300)); }
const a = out.acoes || {};
const mensagens = (out.mensagens || []).map(s => String(s).trim()).filter(Boolean).slice(0, 4);
if (!mensagens.length) throw new Error('A IA não gerou nenhuma mensagem');
return [{ json: {
  mensagens,
  acoes: {
    nome: a.nome || null,
    ja_treina: typeof a.ja_treina === 'boolean' ? a.ja_treina : null,
    agendar: a.agendar_data_hora ? { data_hora: a.agendar_data_hora, pessoas: Number.isInteger(a.agendar_pessoas) && a.agendar_pessoas > 0 ? a.agendar_pessoas : null } : null,
    cancelar_agendamento: !!a.cancelar_agendamento,
    pedir_humano: !!a.pedir_humano,
    sem_interesse: !!a.sem_interesse,
    resultado_visita: ['compareceu', 'faltou'].includes(a.resultado_visita) ? a.resultado_visita : null
  },
  bruto: txt,
  uso: r.usage || {}
} }];
