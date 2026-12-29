// Cria conversas de EXEMPLO para a apresentação do painel ao CT Orange House.
// Todos os telefones começam com 5500000 (números fictícios): o sistema nunca envia mensagens reais para eles.
// Uso: node demo_apresentacao.js criar | apagar
const SB = process.env.SB_URL + '/rest/v1/';
const H = { apikey: process.env.SB_SR, Authorization: 'Bearer ' + process.env.SB_SR, 'Content-Type': 'application/json', Prefer: 'return=representation' };
const PREFIXO = '55000009000';
const api = async (metodo, caminho, corpo) => {
  const r = await fetch(SB + caminho, { method: metodo, headers: H, body: corpo ? JSON.stringify(corpo) : undefined });
  const t = await r.text(); if (!r.ok) throw new Error(r.status + ' ' + t.slice(0, 300)); return t ? JSON.parse(t) : null;
};
const agora = Date.now();
const min = (m) => new Date(agora - m * 60000).toISOString();
// horário local de Brasília, d dias a partir de hoje, às hh:mm
const diaHora = (d, hh, mm = 0) => {
  const hojeBR = new Date(agora - 3 * 3600000).toISOString().slice(0, 10);
  const base = new Date(hojeBR + 'T00:00:00-03:00');
  base.setUTCDate(base.getUTCDate() + d);
  return new Date(base.getTime() + (hh * 60 + mm) * 60000).toISOString();
};
const END = 'Av. Quatorze de Dezembro, 2555 - Vila Mafalda, Jundiaí - SP (https://share.google/dqvjkW0A35ezNutvs)';
const FOTOS = 'https://share.google/nb8TaW7o6E6hQgMut';
const dataTxt = (iso) => new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'long', day: '2-digit', month: '2-digit' }).replace(',', ',');
const horaTxt = (iso) => new Date(iso).toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }).replace(':00', 'h').replace(':', 'h');

// dia da semana falado ("sexta"), saudação do horário e minutos até agora: os textos sempre combinam com as datas
const diaTxt = (iso) => new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'long' }).replace('-feira', '');
const maiusc = (s) => s[0].toUpperCase() + s.slice(1);
const saudacao = (m) => { const h = +new Date(agora - m * 60000).toLocaleString('en-US', { timeZone: 'America/Sao_Paulo', hour: '2-digit', hourCycle: 'h23' }); return h >= 5 && h < 12 ? 'bom dia' : h >= 12 && h < 18 ? 'boa tarde' : 'boa noite'; };
const minDesde = (iso) => (agora - new Date(iso)) / 60000;
// próximo dia da semana (0 = domingo) a pelo menos n dias de hoje
const proximo = (dow, n) => { for (let d = n; ; d++) if (new Date(diaHora(d, 12)).getUTCDay() === dow) return d; };

// L = lead, I = IA, S = mensagem automática (tipo), A = áudio, F = foto
function conversa(inicioMin, passos) {
  let t = inicioMin; const out = [];
  for (const [quem, texto, extra = {}] of passos) {
    t -= extra.depois ?? (quem === 'L' || quem === 'A' || quem === 'F' ? 2 : 0.4);
    const m = { created_at: min(Math.max(t, 0.5)), conteudo: texto, processada: true };
    if (quem === 'L') Object.assign(m, { direcao: 'entrada', autor: 'lead', tipo: 'texto' });
    if (quem === 'A') Object.assign(m, { direcao: 'entrada', autor: 'lead', tipo: 'audio', conteudo: '[áudio transcrito]: ' + texto });
    if (quem === 'F') Object.assign(m, { direcao: 'entrada', autor: 'lead', tipo: 'imagem', conteudo: '[imagem enviada pelo lead: ' + texto + ']' });
    if (quem === 'I') Object.assign(m, { direcao: 'saida', autor: 'ia', tipo: 'texto', status_envio: 'enviado' });
    if (quem === 'S') Object.assign(m, { direcao: 'saida', autor: 'sistema', tipo: extra.tipo, status_envio: 'enviado' });
    out.push(m);
  }
  return out;
}

function exemplos() {
  const agAna = diaHora(1, 18), agBruno = diaHora(2, 10), agJu = diaHora(0, 19, 30), agMarcos = diaHora(-1, 10);
  const agFerFaltou = diaHora(-2, 7), agFer = diaHora(proximo(6, 3), 9), agDiego = diaHora(proximo(1, 3), 7);
  const posMarcos = minDesde(diaHora(-1, 12)), posFer = minDesde(diaHora(-2, 9));
  return [
    { n: '01', nome: 'Ana Paula', perfil: 'Ana Paula Ribeiro', treina: true, status: 'solicitado', anuncio: true,
      ags: [{ data_hora: agAna, status: 'solicitado' }],
      msgs: conversa(180, [
        ['L', `Oi, ${saudacao(180)}! Vi o anúncio de vocês`],
        ['I', `${maiusc(saudacao(180))}! Que bom ter você por aqui no CT Orange House 😊`], ['I', 'Pra eu te atender melhor, qual é o seu nome?'],
        ['L', 'Ana Paula'],
        ['I', 'Prazer, Ana Paula! Você já conhece o CT Orange House ou seria a primeira vez?'],
        ['L', 'Nunca fui não. Treino há uns 3 anos numa academia aqui perto, mas está sempre lotada'],
        ['I', 'Entendo bem, Ana Paula. Me conta: qual é o seu objetivo principal hoje com o treino?'],
        ['L', 'Quero ganhar massa e treinar com mais conforto'],
        ['I', 'Então você vai se sentir em casa: são 1.200 m² com equipamentos de ponta Real Leader e Cimerian, ambiente climatizado e confortável mesmo nos horários de maior movimento.'],
        ['I', `Se quiser ver o espaço, aqui tem fotos e vídeos: ${FOTOS}\n\nQue tal vir conhecer pessoalmente com uma diária grátis?`],
        ['L', 'Adorei! Pode ser amanhã às 18h?'],
        ['I', `Anotado, Ana Paula! Passei para a equipe sua preferência: ${dataTxt(agAna)}, às ${horaTxt(agAna)}. A Emilly ou a Keyla vai confirmar com você. Endereço: ${END}. Traga documento e roupa de treino (a diária é para maiores de 18 anos).`],
        ['L', 'Perfeito, obrigada!'],
        ['I', 'Imagina, Ana Paula! Qualquer dúvida até lá, é só me chamar aqui 😊'],
      ]) },
    { n: '02', nome: 'Bruno', perfil: 'Bruno Martins', treina: true, status: 'agendado', anuncio: true,
      ags: [{ data_hora: agBruno, status: 'agendado' }],
      msgs: conversa(1500, [
        ['L', 'Fala! Quanto custa a mensalidade?'],
        ['I', 'Oi! Temos planos a partir de R$ 189,90, treinando 3x na semana, ótimos para dar o start nos treinos.'], ['I', 'Pra eu te ajudar melhor, qual é o seu nome?'],
        ['L', 'Bruno. Já treino faz tempo, foco em força'],
        ['I', 'Show, Bruno! Para quem treina força, o CT tem um espaço dedicado ao powerlifting e equipamentos de ponta das marcas Real Leader e Cimerian.'], ['I', 'Que tal vir conhecer o CT pessoalmente, com uma diária grátis?'],
        ['L', `Bora. ${maiusc(diaTxt(agBruno))} às 10h`],
        ['I', `Anotado, Bruno! Passei para a equipe sua preferência: ${dataTxt(agBruno)}, às ${horaTxt(agBruno)}. A Emilly ou a Keyla vai confirmar com você. Endereço: ${END}. Traga documento e roupa de treino (a diária é para maiores de 18 anos).`],
        ['L', 'Fechou 👊'],
        ['I', `Combinado, Bruno! Até ${diaTxt(agBruno)} 💪`],
      ]) },
    { n: '03', nome: 'Juliana', perfil: 'Juliana Costa', treina: false, status: 'agendado', anuncio: true, lembrete: true,
      ags: [{ data_hora: agJu, status: 'agendado', lembrete_enviado_em: min(25) }],
      msgs: [...conversa(2900, [
        ['L', 'Oi! Nunca fiz academia, tenho um pouco de vergonha. Tem alguém para ajudar?'],
        ['I', 'Oi! Que bom ter você por aqui 😊 Muita gente começa assim, e aqui os professores acompanham de perto desde o primeiro dia.'], ['I', 'Pra eu te chamar do jeito certo, qual é o seu nome?'],
        ['L', 'Juliana'],
        ['I', 'Prazer, Juliana! Nossos professores são formados em Educação Física e todos os alunos recebem o treino no aplicativo do CT, de acordo com o objetivo de cada um.'], ['I', 'Que tal vir conhecer o CT pessoalmente, com uma diária grátis?'],
        ['L', `Pode ser ${diaTxt(agJu)} à noite, umas 19h30?`],
        ['I', `Anotado, Juliana! Passei para a equipe sua preferência: ${dataTxt(agJu)}, às ${horaTxt(agJu)}. A Emilly ou a Keyla vai confirmar com você. Endereço: ${END}. Traga documento e roupa de treino (a diária é para maiores de 18 anos).`],
      ]), ...conversa(25, [['S', `Oi, Juliana! Passando para lembrar da sua diária grátis hoje às ${horaTxt(agJu)} aqui no CT Orange House 💪 Te esperamos!`, { tipo: 'lembrete', depois: 0 }],
        ['L', 'Estarei aí! 😊', { depois: 6 }], ['I', 'Que ótimo, Juliana! Ao chegar, é só procurar a recepção. Até mais tarde!']])] },
    { n: '04', nome: 'Marcos', perfil: 'Marcos Oliveira', treina: true, status: 'compareceu', anuncio: false,
      ags: [{ data_hora: agMarcos, status: 'compareceu', lembrete_enviado_em: diaHora(-1, 7), posvisita_enviado_em: diaHora(-1, 12) }],
      msgs: [...conversa(4400, [
        ['L', `${maiusc(saudacao(4400))}, vocês abrem cedo?`],
        ['I', `${maiusc(saudacao(4400))}! Abrimos de segunda a sexta das 5h à meia-noite, e sábado e domingo das 7h às 18h 😊`], ['I', 'Como posso te chamar?'],
        ['L', 'Marcos. Treino de manhã antes do trabalho'],
        ['I', 'Perfeito, Marcos! Você vai gostar: ambiente climatizado, estacionamento amplo e máquina de suplementação pré e pós-treino.'], ['I', 'Que tal vir conhecer o CT pessoalmente, com uma diária grátis?'],
        ['L', `Pode ser ${diaTxt(agMarcos)} às 10h?`],
        ['I', `Anotado, Marcos! Passei para a equipe sua preferência: ${dataTxt(agMarcos)}, às ${horaTxt(agMarcos)}. A Emilly ou a Keyla vai confirmar com você. Endereço: ${END}. Traga documento e roupa de treino (a diária é para maiores de 18 anos).`],
      ]), ...conversa(posMarcos, [['S', 'E aí, Marcos, conseguiu vir treinar hoje? Me conta como foi! 😊', { tipo: 'posvisita', depois: 0 }],
        ['L', 'Fui sim! Gostei muito da estrutura, os equipamentos são outro nível', { depois: 40 }],
        ['I', 'Que demais, Marcos! Fico muito feliz que você gostou 🧡 A equipe da recepção está à disposição para te apresentar os planos e tirar qualquer dúvida.']])] },
    { n: '05', nome: 'Fernanda', perfil: 'Fernanda Lima', treina: false, status: 'solicitado', anuncio: true,
      ags: [{ data_hora: agFerFaltou, status: 'faltou', lembrete_enviado_em: diaHora(-3, 20), posvisita_enviado_em: diaHora(-2, 9) }, { data_hora: agFer, status: 'solicitado' }],
      msgs: [...conversa(5800, [
        ['L', 'Oi, quero começar a treinar para emagrecer'],
        ['I', 'Oi! Que bom ter você por aqui 😊 Qual é o seu nome?'],
        ['L', 'Fernanda'],
        ['I', 'Prazer, Fernanda! Para emagrecer com segurança, o acompanhamento faz toda a diferença: os professores montam o seu treino no aplicativo do CT e acompanham de perto.'], ['I', 'Que tal vir conhecer o CT pessoalmente, com uma diária grátis?'],
        ['L', 'Pode ser às 7h da manhã?'],
        ['I', `Anotado, Fernanda! Passei para a equipe sua preferência: ${dataTxt(agFerFaltou)}, às ${horaTxt(agFerFaltou)}. A Emilly ou a Keyla vai confirmar com você. Endereço: ${END}. Traga documento e roupa de treino (a diária é para maiores de 18 anos).`],
      ]), ...conversa(posFer, [['S', 'E aí, Fernanda, conseguiu vir treinar hoje? Me conta como foi! 😊', { tipo: 'posvisita', depois: 0 }],
        ['L', 'Ai, acabei não conseguindo ir, tive um imprevisto no trabalho 😕', { depois: 90 }],
        ['I', 'Sem problema nenhum, Fernanda, imprevistos acontecem! Quer remarcar a sua diária para outro dia?'],
        ['L', `Quero sim! ${maiusc(diaTxt(agFer))} às 9h`],
        ['I', `Sem problema! Anotei a mudança para ${dataTxt(agFer)}, às ${horaTxt(agFer)}. A Emilly ou a Keyla confirma com você.`]])] },
    { n: '06', nome: 'Ricardo', perfil: 'Ricardo Souza', treina: true, status: 'pediu_humano', anuncio: false,
      msgs: conversa(95, [
        ['L', `${maiusc(saudacao(95))}, já sou aluno de vocês e queria cancelar meu plano. Como faço?`],
        ['I', `${maiusc(saudacao(95))}! Que bom ter você por aqui 😊 Já avisei a nossa equipe sobre o seu pedido, e ela vai entrar em contato com você para dar sequência.`],
      ]) },
    { n: '07', nome: 'Sandra', perfil: 'Sandra Mendes', treina: null, status: 'pediu_humano', anuncio: true,
      msgs: conversa(35, [
        ['L', 'Oi'],
        ['I', 'Oi! Que bom ter você aqui no CT Orange House 😊'], ['I', 'Como posso te chamar?'],
        ['L', 'Prefiro falar com uma pessoa, por favor'],
        ['I', 'Claro! Já avisei a equipe e ela vai entrar em contato com você.'], ['I', 'Se preferir, também tiro dúvidas sobre o CT e anoto o melhor dia para você vir conhecer.'],
      ]) },
    { n: '08', nome: 'Patrícia', perfil: 'Patrícia Alves', treina: null, status: 'em_conversa', anuncio: true,
      msgs: conversa(70, [
        ['A', 'Oi, tudo bem? Queria saber quanto custa e se vocês têm estacionamento, porque eu vou de carro.'],
        ['I', 'Oi, tudo bem sim! Temos planos a partir de R$ 189,90, treinando 3x na semana, ótimos para dar o start nos treinos.'],
        ['I', 'E pode vir tranquila de carro: o CT tem estacionamento amplo. Pra eu te atender melhor, qual é o seu nome?'],
        ['L', 'Patrícia! E qual o horário de vocês?'],
        ['I', 'Prazer, Patrícia! De segunda a sexta das 5h à meia-noite, e sábado, domingo e feriados das 7h às 18h. Você já conhece o CT Orange House?'],
      ]) },
    { n: '09', nome: 'Lucas', perfil: 'Lucas Pereira', treina: false, status: 'sem_resposta', anuncio: true,
      msgs: [...conversa(8700, [
        ['L', 'Oi, quero informações'],
        ['I', 'Oi! Que bom ter você por aqui 😊 Pra eu te atender melhor, qual é o seu nome?'],
        ['L', 'Lucas, quero começar'],
        ['I', 'Que bom, Lucas! Os professores do CT são formados em Educação Física e acompanham de perto quem está começando.'], ['I', 'Que tal vir conhecer o CT pessoalmente, com uma diária grátis?'],
      ]), ...conversa(8600, [['S', 'Oi, Lucas! Ficou alguma dúvida? Sua diária grátis no CT Orange House continua de pé 😉 Prefere vir hoje ou amanhã?', { tipo: 'followup', depois: 0 }]]),
        ...conversa(7400, [['S', 'Oi, Lucas, tudo bem? Passando para lembrar que a sua diária grátis para conhecer o CT Orange House continua disponível. Qual dia fica melhor para você?', { tipo: 'followup', depois: 0 }]]),
        ...conversa(4300, [['S', 'Oi, Lucas! Última chamada: a sua diária grátis no CT Orange House ainda está disponível. Se quiser conhecer nossa estrutura, é só me falar o melhor dia 💪', { tipo: 'followup', depois: 0 }]])] },
    { n: '10', nome: 'Camila', perfil: 'Camila Rocha', treina: null, status: 'perdido', anuncio: true,
      msgs: conversa(3300, [
        ['L', 'Oi'],
        ['I', 'Oi! Que bom ter você aqui no CT Orange House 😊 Como posso te chamar?'],
        ['L', 'Na verdade cliquei sem querer, não tenho interesse agora. Obrigada!'],
        ['I', 'Imagina, sem problema nenhum! Obrigado pelo contato. Se um dia quiser conhecer o CT, é só chamar aqui 😊'],
      ]) },
    { n: '11', nome: 'Diego', perfil: 'Diego Santos', treina: true, status: 'agendado', anuncio: true,
      ags: [{ data_hora: agDiego, status: 'agendado' }],
      msgs: conversa(1100, [
        ['F', 'print de um anúncio de outra academia com plano mensal de R$ 99,90 e a pergunta "vocês cobrem esse preço?"'],
        ['I', 'Oi! Que bom ter você por aqui 😊 Não comento sobre outras academias, mas posso te contar que temos planos a partir de R$ 189,90, treinando 3x na semana.'],
        ['I', 'Aqui você treina em 1.200 m² com equipamentos de ponta, ambiente climatizado e app de treinos. Qual é o seu nome?'],
        ['L', 'Diego. Treino há 5 anos'],
        ['I', 'Prazer, Diego! Com essa experiência, vale você sentir a diferença dos equipamentos Real Leader e Cimerian e do espaço de powerlifting. Que tal vir conhecer o CT com uma diária grátis?'],
        ['L', `${maiusc(diaTxt(agDiego))} às 7h`],
        ['I', `Anotado, Diego! Passei para a equipe sua preferência: ${dataTxt(agDiego)}, às ${horaTxt(agDiego)}. A Emilly ou a Keyla vai confirmar com você. Endereço: ${END}. Traga documento e roupa de treino (a diária é para maiores de 18 anos).`],
      ]) },
  ];
}

(async () => {
  const acao = process.argv[2];
  const existentes = await api('GET', `leads?select=id&telefone=like.${PREFIXO}*`);
  if (existentes.length) { await api('DELETE', `leads?telefone=like.${PREFIXO}*`); console.log('exemplos antigos apagados:', existentes.length); }
  if (acao !== 'criar') return;
  for (const e of exemplos()) {
    const msgs = e.msgs.slice().sort((a, b) => a.created_at.localeCompare(b.created_at));
    const ultLead = msgs.filter(m => m.direcao === 'entrada').pop(), ultIa = msgs.filter(m => m.direcao === 'saida').pop();
    const [lead] = await api('POST', 'leads', {
      telefone: PREFIXO + e.n, nome_whatsapp: e.perfil, nome: e.nome, ja_treina: e.treina, status: e.status,
      origem: e.anuncio ? { source_type: 'ad', headline: 'Diária grátis no CT Orange House' } : null,
      followup_etapa: e.status === 'sem_resposta' ? 3 : 3, primeira_msg_em: msgs[0].created_at, created_at: msgs[0].created_at,
      ultima_msg_lead_em: ultLead && ultLead.created_at, ultima_msg_ia_em: ultIa && ultIa.created_at, observacoes: 'EXEMPLO para apresentação',
    });
    for (const m of msgs) m.lead_id = lead.id;
    await api('POST', 'mensagens', msgs.map((m, i) => ({ lead_id: m.lead_id, direcao: m.direcao, autor: m.autor, tipo: m.tipo, conteudo: m.conteudo, processada: true, created_at: m.created_at, status_envio: m.status_envio ? (ultLead && m.created_at < ultLead.created_at ? 'lido' : 'entregue') : null, wa_message_id: m.direcao === 'saida' ? 'demo_' + e.n + '_' + i : null })));
    for (const a of e.ags || []) await api('POST', 'agendamentos', { lead_id: lead.id, created_at: msgs[0].created_at, posvisita_enviado_em: null, lembrete_enviado_em: null, ...a, ...(a.status === 'solicitado' || a.status === 'agendado' ? {} : {}) });
    const ia = msgs.filter(m => m.autor === 'ia').length;
    if (ia) await api('POST', 'eventos', Array.from({ length: Math.ceil(ia / 2) }, (_, i) => ({ lead_id: lead.id, tipo: 'ia_uso', created_at: msgs[0].created_at, dados: { modelo: 'claude-haiku-5-5', entrada: 6200 + i * 150, saida: 260 } })));
    console.log('ok', e.perfil, e.status, msgs.length + ' mensagens', (e.ags || []).length + ' diária(s)');
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
