// Junta o resultado final (resposta original ou corrigida) e gera um item por mensagem
const pedido = $('Montar pedido').first().json;
const corrigiu = $('Ler correção').isExecuted;
const resp = corrigiu ? $('Ler correção').first().json : $('Ler resposta').first().json;
const r1 = $('Aplicar ações').first().json;
const r2 = corrigiu ? $('Aplicar correção').first().json : null;
const notificar = (r2 && r2.notificar) || r1.notificar || null;
const agendamento = (r2 && r2.agendamento) || r1.agendamento || null;

let mensagens = [...resp.mensagens];

// Garantia: se nem a resposta corrigida conseguiu anotar (ex.: outro lead pegou o horário no mesmo instante),
// a mensagem "Anotado" não pode sair, porque nada foi gravado
if (r2 && r2.ok === false && (resp.acoes || {}).agendar) {
  const semNome = (r2.erros || []).some(e => /nome da pessoa/i.test(e));
  mensagens = [semNome ? 'Pra eu passar para a equipe, qual é o seu nome?'
    : r2.sugestao ? `Esse horário não está disponível para o Day Pass. Tenho livre: ${r2.sugestao}. Qual fica melhor para você?`
    : 'Esse horário não está disponível para o Day Pass. Qual outro dia e horário ficam bons para você?'];
}
// (a abertura fixa foi removida em 27/11/2026: a IA cumprimenta de forma natural)

// Garantia: nunca repetir a pergunta "já treina ou irá iniciar?" se ela já foi feita antes nesta conversa
const jaPerguntou = (pedido.body.messages || []).some(m => m.role === 'assistant' && /treina ou/i.test(m.content));
if (jaPerguntou) {
  const fechouAntes = pedido.tem_agendamento || ['solicitado', 'agendado', 'compareceu', 'perdido', 'pediu_humano'].includes(pedido.lead_status);
  // a pergunta repetida é só retirada (o roteiro de consultora segue para a próxima etapa por conta própria)
  const historicoIA = (pedido.body.messages || []).filter(m => m.role === 'assistant').map(m => m.content).join(' ');
  const jaOfereceu = /day ?pass|di[aá]ria/i.test(historicoIA) || mensagens.some(m => /day ?pass|di[aá]ria/i.test(m));
  const troca = [];
  mensagens = mensagens.flatMap(m => /treina ou /i.test(m) && m.length < 120 ? troca : [m]);
  mensagens = mensagens.filter((m, i) => mensagens.indexOf(m) === i);
}

// Garantia: se a IA ofereceu o Day Pass mas não fez nenhuma pergunta, acrescenta a pergunta de agendamento do cliente
const acoes = resp.acoes || {};
const fechou = acoes.agendar || acoes.cancelar_agendamento || acoes.pedir_humano || acoes.sem_interesse || agendamento
  || pedido.tem_agendamento || ['solicitado', 'agendado', 'compareceu', 'perdido', 'pediu_humano'].includes(pedido.lead_status);
const ofereceu = mensagens.some(m => /day ?pass|di[aá]ria gr[aá]tis/i.test(m));
const temPergunta = mensagens.some(m => m.includes('?'));
// (não acrescenta quando a IA está recusando o Day Pass, ex.: menor de 18 anos)
const recusou = mensagens.some(m => /18 anos|maior(es)? de idade|n[ãa]o consigo anotar|n[ãa]o posso anotar/i.test(m));
if (!fechou && ofereceu && !recusou && !temPergunta && pedido.pergunta_agendar) mensagens.push(pedido.pergunta_agendar);

// Garantia: se já se sabe se a pessoa treina (do banco ou desta resposta), não pergunta isso de novo
let tirouPerguntaTreino = false;
const jaSabeTreino = typeof pedido.ja_treina === 'boolean' || typeof (resp.acoes || {}).ja_treina === 'boolean';
if (jaSabeTreino) {
  const perguntaTreino = /(j[áa] treina|j[áa] pratica|j[áa] tem (uma )?rotina|treina (muscula[çc][ãa]o )?ou|pensando em come[çc]ar|vai come[çc]ar|seria o come[çc]o)[^?]*\?$/i;
  const antes = mensagens.join('|');
  mensagens = mensagens.map(m => m.split(/(?<=[.!?])\s+/).filter(s => !perguntaTreino.test(s.trim())).join(' ').trim()).filter(Boolean);
  tirouPerguntaTreino = mensagens.join('|') !== antes;
  // se a pergunta repetida saiu e a resposta ficou sem pergunta, termina com o convite para conhecer o CT
  if (tirouPerguntaTreino && !fechou && !recusou && !mensagens.some(m => m.includes('?'))) mensagens.push('Que tal vir conhecer o CT pessoalmente, com um Day Pass?');
}

// Garantia: o nome é pedido no máximo uma vez no começo; depois, só na hora de anotar o Day Pass (mensagem com dia/horário)
const pedeNome = /(seu nome|te chamar|como (eu )?posso te chamar|com quem (eu )?(tenho o prazer de )?fal(o|ar)|com quem estou falando)[^?]*\?$/i;
const jaPediuNome = (pedido.body.messages || []).some(m => m.role === 'assistant' && /(seu nome|te chamar|com quem (eu )?(tenho o prazer de )?fal(o|ar))/i.test(m.content));
if (jaPediuNome && !pedido.nome_lead) {
  const temDataHora = mensagens.some(m => /\b\d{1,2}h\b|\b\d{1,2}:\d{2}\b|\b\d{2}\/\d{2}\b/.test(m));
  if (!temDataHora) mensagens = mensagens.map(m => m.split(/(?<=[.!?])\s+/).filter(s => !pedeNome.test(s.trim()) && !/\b(me )?(diga|diz|fala|passa|conta)\b[^.!?]*\bnome\b/i.test(s) && !/^assim (eu )?(consigo|fica|posso)/i.test(s.trim())).join(' ').trim()).filter(Boolean);
}
// Garantia: não repete uma pergunta que a IA já fez antes (mesmas palavras principais)
const palavras = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w.length > 3);
const perguntasAntes = (pedido.body.messages || []).filter(m => m.role === 'assistant').flatMap(m => m.content.split(/(?<=[.!?])\s+/)).filter(s => s.trim().endsWith('?')).map(palavras);
// (perguntas de escolha de dia ou horário não contam: ao trocar de opção elas ficam parecidas)
const repetida = (s) => { if (/\b\d{1,2}(h|:\d{2}|\/\d{2})|\bqual (deles|dos dois|fica|prefere|voc[êe] prefere|(dia|hor[áa]rio)\b.*(melhor|prefere))/i.test(s)) return false; const w = palavras(s); if (w.length < 3) return false; return perguntasAntes.some(p => w.filter(x => p.includes(x)).length / Math.max(w.length, p.length) >= 0.6); };
const antesRep = mensagens.join('|');
mensagens = mensagens.map(m => m.split(/(?<=[.!?])\s+/).filter(s => !(s.trim().endsWith('?') && repetida(s))).join(' ').trim()).filter(Boolean);
// se a pergunta repetida saiu e a resposta ficou sem pergunta, a conversa avança com o convite
if (mensagens.join('|') !== antesRep && !fechou && !recusou && !mensagens.some(m => m.includes('?'))) mensagens.push('Que tal vir conhecer o CT pessoalmente, com um Day Pass?');

// Garantia: sem "bem-vindo(a)" (gênero indefinido)
mensagens = mensagens.map(m => m.replace(/seja (muito )?bem-vindo\(a\) ao CT/gi, 'Que bom ter você aqui no CT').replace(/bem-vindo\(a\)/gi, 'bem-vindo'));

// Garantia: se o agendamento foi gravado nesta resposta, a confirmação não pode terminar com pergunta
// (ex.: "Confirmando: você é a Sônia, né?"), senão o lead não sabe se ficou marcado
if (acoes.agendar && agendamento) {
  mensagens = mensagens.map(m => m.split(/(?<=[.!?])\s+/).filter(s => !s.trim().endsWith('?')).join(' ').trim()).filter(Boolean);
}

// Garantia: a IA só anota a preferência; o lead sempre fica sabendo que a equipe ainda vai confirmar
if (acoes.agendar && agendamento && !mensagens.some(m => /emilly|keyla/i.test(m))) {
  const ult = mensagens.length - 1;
  const aviso = 'A Emilly ou a Keyla, da nossa equipe, vai confirmar com você.';
  if (ult >= 0) mensagens[ult] += ' ' + aviso; else mensagens.push(aviso);
}

// Garantia: quando o lead pediu um humano, não empurra o agendamento na mesma resposta
if (acoes.pedir_humano) mensagens = mensagens.filter(m => m !== pedido.pergunta_agendar);

// Garantia: enquanto o Day Pass não foi pedido, toda resposta termina com uma pergunta que leva a conversa adiante
const fechouAgora = fechou || acoes.pedir_humano || acoes.sem_interesse;
if (!fechouAgora && !recusou && mensagens.length && !mensagens.some(m => m.includes('?'))) {
  const historicoIA2 = (pedido.body.messages || []).filter(m => m.role === 'assistant').map(m => m.content).join(' ');
  mensagens.push(/conhece o CT/i.test(historicoIA2) ? 'Que tal vir conhecer o CT pessoalmente, com um Day Pass?' : 'Você já conhece o CT Orange House?');
}

// Garantia: o nome é sempre "Day Pass" (29/12/2026: o CT não usa mais "diária grátis")
const ARTIGO = { uma: 'um', sua: 'seu', a: 'o', da: 'do', na: 'no', outra: 'outro', essa: 'esse', esta: 'este', nenhuma: 'nenhum' };
const artigo = (s) => s.split(' ').map(p => { const n = ARTIGO[p.toLowerCase()] || p; return /^[A-Z]/.test(p) ? n[0].toUpperCase() + n.slice(1) : n; }).join(' ');
mensagens = mensagens.map(m => m
  .replace(/\b((?:(?:a|da|na) )?(?:uma|sua|a|da|na|outra|essa|esta|nenhuma)) di[áa]ria(?![a-zà-ú])(?: gr[áa]tis)?/gi, (x, art) => artigo(art) + ' Day Pass')
  .replace(/di[áa]ria gr[áa]tis/gi, 'Day Pass').replace(/\bday ?pass\b/gi, 'Day Pass'));

// Garantia: "às 6h", nunca "às 06h"
mensagens = mensagens.map(m => m.replace(/\b0(\d)h/g, '$1h'));

// Garantia: no máximo 3 balões por resposta; os do meio viram parágrafos de um mesmo balão
if (mensagens.length > 3) mensagens = [mensagens[0], mensagens.slice(1, -1).join('\n\n'), mensagens[mensagens.length - 1]];

return mensagens.map((texto, i) => ({ json: {
  lead_id: pedido.lead_id, telefone: pedido.telefone, texto, autor: 'ia', tipo_registro: 'texto',
  _notificar: i === 0 ? notificar : null, _agendamento: i === 0 ? agendamento : null
} }));
