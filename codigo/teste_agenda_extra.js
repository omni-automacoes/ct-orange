// 5 cenários extras da agenda. Base: teste_agenda.js. Testa a agenda (até 2 pessoas por hora, duplas no mesmo chat e bloqueios da equipe) com conversas simuladas pelo webhook. Uso: node teste_agenda.js <rodada 10-99>
// Usa telefones 5500000... (nunca vão ao WhatsApp) e datas daqui a ~5 semanas, às 6h/7h, para não ocupar horário de lead real.
// Apaga os próprios leads no final.
const WEBHOOK = 'https://n8n.omniautomacoes.com.br/webhook/ct-orange-whatsapp', SB = process.env.SB_URL + '/rest/v1/';
const H = { apikey: process.env.SB_SR, Authorization: 'Bearer ' + process.env.SB_SR, 'Content-Type': 'application/json' };
const R = process.argv[2] || '60', sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sb = async (q, o = {}) => { const r = await fetch(SB + q, { headers: H, ...o }); const t = await r.text(); return t ? JSON.parse(t) : null; };
const tel = (n) => '5500000005' + R + n; let seq = 0;
// próxima data, a partir de 35 dias, com o dia da semana pedido (1=segunda ... 6=sábado)
const data = (dow, mais = 0) => { const d = new Date(Date.now() + (35 + mais) * 86400000); while (d.getUTCDay() !== dow) d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); };
const br = (iso) => iso.split('-').reverse().slice(0, 2).join('/');
const leadDe = async (n) => (await sb('leads?select=id,nome,status&telefone=eq.' + tel(n)))[0];
const ativos = async (n) => { const l = await leadDe(n); return l ? (await sb(`agendamentos?select=data_hora,status,pessoas&lead_id=eq.${l.id}&status=in.(solicitado,agendado)`)).map((a) => new Date(a.data_hora).toLocaleString('sv-SE', { timeZone: 'America/Sao_Paulo' }).slice(0, 16) + (a.pessoas > 1 ? ' x' + a.pessoas : '')) : []; };
async function dizer(n, texto) {
  const l0 = await leadDe(n), antes = l0 ? ((await sb(`mensagens?select=id&direcao=eq.saida&lead_id=eq.${l0.id}&order=id.desc&limit=1`))[0] || {}).id || 0 : 0;
  await fetch(WEBHOOK, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ object: 'whatsapp_business_account', entry: [{ id: 'W', changes: [{ field: 'messages', value: { messaging_product: 'whatsapp', metadata: {}, contacts: [{ profile: { name: 'Teste agenda ' + n }, wa_id: tel(n) }],
    messages: [{ from: tel(n), id: `sim.agenda.${R}.${n}.${++seq}.${Date.now()}`, timestamp: String(Math.floor(Date.now() / 1000)), type: 'text', text: { body: texto } }] } }] }] }) });
  let ult = antes, est = 0; const t0 = Date.now();
  while (Date.now() - t0 < 80000) { await sleep(1500); const l = await leadDe(n); if (!l) continue; const u = ((await sb(`mensagens?select=id&direcao=eq.saida&lead_id=eq.${l.id}&order=id.desc&limit=1`))[0] || {}).id || 0; if (u > ult) { ult = u; est = Date.now(); } else if (u > antes && Date.now() - est > 5000) break; }
  const l = await leadDe(n), resp = l ? (await sb(`mensagens?select=conteudo&direcao=eq.saida&lead_id=eq.${l.id}&id=gt.${antes}&order=id`)).map((m) => m.conteudo) : [];
  return resp.join('\n');
}
const out = []; let falhas = 0;
const passo = (t, resp, checks) => { out.push(`\n👤 ${t}\n🤖 ${resp.replace(/\n/g, '\n🤖 ')}`); for (const [nome, ok] of checks) { out.push(`   ${ok ? '✅' : '❌'} ${nome}`); if (!ok) falhas++; } };
const anotou = (r) => /anotad|anotei|prontinho/i.test(r);
const bloquear = async (de, ate, vagas, motivo) => (await sb('bloqueios', { method: 'POST', headers: { ...H, Prefer: 'return=representation' }, body: JSON.stringify({ inicio: de, fim: ate, vagas, motivo }) }))[0].id;
const situacao = async (n, status) => { const l = await leadDe(n); await sb(`agendamentos?lead_id=eq.${l.id}&status=in.(solicitado,agendado)`, { method: 'PATCH', headers: H, body: JSON.stringify({ status }) }); await sb('leads?id=eq.' + l.id, { method: 'PATCH', headers: H, body: JSON.stringify({ status }) }); };
const st = async (n) => { const l = await leadDe(n); return (await sb(`agendamentos?select=status&lead_id=eq.${l.id}&order=created_at.desc&limit=1`))[0].status; };
const avisos = async (n) => { const l = await leadDe(n); return (await sb(`eventos?select=dados&tipo=eq.aviso_equipe&lead_id=eq.${l.id}&order=id`)).map((e) => e.dados.texto); };
const blocos = {}, bl = []; const P = (c) => (t, r, ch) => { const a = out.length; passo(t, r, ch); (blocos[c] ||= []).push(...out.splice(a)); };
(async () => {
  const S = 7, D1 = data(1, S), D2 = data(2, S), D3 = data(3, S), D4 = data(4, S), D5 = data(5, S), D6 = data(6, S);
  // 1) dupla confirmada pela equipe, que depois remarca
  const c1 = async () => {
    const p = P('1. Dupla confirmada pela equipe, que depois remarca');
    let r = await dizer('1', `Boa tarde, sou o Marcelo, já treino. Eu e minha esposa queremos o Day Pass dia ${br(D1)} às 20h`); await sleep(4000);
    p('Marcelo pede para ele e a esposa, 20h', r, [['gravou para 2', String(await ativos('1')) === D1 + ' 20:00 x2'], ['aviso da equipe diz "2 pessoas"', (await avisos('1')).some((t) => /2 pessoas/.test(t))]]);
    await situacao('1', 'agendado');
    r = await dizer('1', 'oi, ficou certo o nosso horário?'); p('(equipe confirmou no painel) Marcelo pergunta se está certo', r, [['disse que está confirmado', /confirmad/i.test(r) && !/ainda n[ãa]o|vai confirmar/i.test(r)]]);
    r = await dizer('1', `surgiu um imprevisto, dá pra passar para as 21h do mesmo dia?`); p('Marcelo remarca para 21h', r, [['mudou e manteve 2 pessoas', String(await ativos('1')) === D1 + ' 21:00 x2'], ['voltou a aguardar confirmação', (await st('1')) === 'solicitado']]);
  };
  // 2) último lugar disputado ao mesmo tempo
  const c2 = async () => {
    const p = P('2. Último lugar disputado por dois leads no mesmo instante');
    let r = await dizer('2', `Oi, sou a Renata, já treino, quero o Day Pass dia ${br(D2)} às 6h`); p('Renata pega o 1º lugar das 6h', r, [['gravou', String(await ativos('2')) === D2 + ' 06:00']]);
    const rs = await Promise.all([['3', 'Otávio'], ['4', 'Lorena']].map(([n, nome]) => dizer(n, `Oi, sou ${nome}, já treino, quero o Day Pass dia ${br(D2)} às 6h`)));
    const com = (await Promise.all(['3', '4'].map(ativos))).map((a) => a.length > 0);
    p('Otávio e Lorena pedem 6h juntos', rs.join('\n---\n'), [['só 1 conseguiu', com.filter(Boolean).length === 1], ['só quem conseguiu recebeu "anotado"', rs.every((x, i) => anotou(x) === com[i])]]);
    await situacao('2', 'cancelado'); const perdeu = com[0] ? '4' : '3';
    r = await dizer(perdeu, 'puxa, eu só consigo às 6h mesmo. Não abriu nada?'); p('(equipe cancelou a Renata) quem ficou de fora insiste nas 6h', r, [['agora conseguiu ou foi oferecido', (await ativos(perdeu)).includes(D2 + ' 06:00') || /6h/.test(r)]]);
  };
  // 3) 1 lugar bloqueado pela equipe (alguém marcou por telefone)
  const c3 = async () => {
    const p = P('3. Equipe bloqueou só 1 lugar às 7h (pessoa marcada por telefone)'); bl.push(await bloquear(D3 + 'T07:00:00-03:00', D3 + 'T08:00:00-03:00', 1, 'Maria, por telefone'));
    let r = await dizer('5', `oii, sou a Tati, nunca treinei. queria ir com uma amiga dia ${br(D3)} as 7h da manhã`); p('Tati quer ir com uma amiga às 7h', r, [['não gravou', !(await ativos('5')).length], ['ofereceu 6h ou 8h', /\b0?[68]h/.test(r)], ['não citou a Maria', !/maria|telefone|bloque/i.test(r)]]);
    r = await dizer('6', `Oi, sou o Fred, já treino, quero o Day Pass dia ${br(D3)} às 7h`); p('Fred vai sozinho às 7h', r, [['gravou no lugar que sobrou', String(await ativos('6')) === D3 + ' 07:00']]);
    r = await dizer('5', 'às 8h fica ótimo pra nós duas'); p('Tati aceita 8h', r, [['gravou para 2', String(await ativos('5')) === D3 + ' 08:00 x2']]);
  };
  // 4) horários quebrados encostando uns nos outros
  const c4 = async () => {
    const p = P('4. Horários quebrados (6h e 6h30) se cruzando');
    let r = await dizer('7', `Oi, sou o Nando, já treino, quero o Day Pass dia ${br(D4)} às 6h`); p('Nando 6h', r, [['gravou', String(await ativos('7')) === D4 + ' 06:00']]);
    r = await dizer('8', `Oi, sou a Bel, já treino, quero o Day Pass dia ${br(D4)} às 6h30`); p('Bel 6h30', r, [['gravou', String(await ativos('8')) === D4 + ' 06:30']]);
    r = await dizer('9', `Oi, sou o Ivo, já treino, quero o Day Pass dia ${br(D4)} às 6h`); p('Ivo 6h (das 6h30 às 7h já há 2 pessoas)', r, [['não gravou', !(await ativos('9')).length], ['não disse anotado', !anotou(r)]]);
    r = await dizer('9', 'então às 7h?'); p('Ivo tenta 7h (cruza só com a Bel)', r, [['gravou 7h', String(await ativos('9')) === D4 + ' 07:00']]);
  };
  // 5) dia inteiro bloqueado, com a pessoa decidindo aos poucos
  const c5 = async () => {
    const p = P('5. Dia inteiro bloqueado, lead decidindo aos poucos'); bl.push(await bloquear(D5 + 'T00:00:00-03:00', D6 + 'T00:00:00-03:00', null, 'Evento interno'));
    let r = await dizer('0', `Oi! Me chamo Sueli, vou começar agora. Quero conhecer o CT dia ${br(D5)}`); p(`Sueli quer ir ${br(D5)} (bloqueado)`, r, [['não gravou', !(await ativos('0')).length], ['não contou o motivo', !/evento|bloque/i.test(r)]]);
    r = await dizer('0', 'pode ser umas 10h desse dia'); p('Sueli insiste nesse dia, 10h', r, [['não gravou', !(await ativos('0')).length], ['não disse anotado', !anotou(r)], ['não contou o motivo', !/evento|bloque/i.test(r)], ['sem convite genérico', !/que tal vir conhecer/i.test(r)]]);
    r = await dizer('0', `e no sábado dia ${br(D6)}, 10h?`); p('Sueli troca para sábado 10h', r, [['gravou', String(await ativos('0')) === D6 + ' 10:00']]);
  };
  const t0 = Date.now();
  try { const f = await Promise.allSettled([c1, c2, c3, c4, c5].filter((_, i) => !process.argv[3] || process.argv[3].includes(i + 1)).map((c) => c())); f.forEach((x, i) => { if (x.status === 'rejected') { falhas++; console.log('ERRO no cenário', i + 1, x.reason); } }); }
  finally { await fetch(SB + 'leads?telefone=like.' + tel('') + '*', { method: 'DELETE', headers: H }); for (const id of bl) await fetch(SB + 'bloqueios?id=eq.' + id, { method: 'DELETE', headers: H }); }
  for (const k of Object.keys(blocos).sort()) console.log(`\n===== ${k} =====${blocos[k].join('\n')}`);
  console.log(`\nRESUMO rodada ${R}: ${falhas ? falhas + ' falha(s)' : 'tudo certo'} em ${Math.round((Date.now() - t0) / 1000)}s`);
})();
