// Testa a agenda (até 2 pessoas por hora, duplas no mesmo chat e bloqueios da equipe) com conversas simuladas pelo webhook. Uso: node teste_agenda.js <rodada 10-99>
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
const livre = (r) => /\b0?[57]h|\b0?[57]:00/.test(r);
(async () => {
  const D1 = data(3), D2 = data(4), SAB = data(6), TER = data(2);
  const cheio = async () => {
    let r = await dizer('1', `Oi, sou a Bia, já treino, quero o Day Pass dia ${br(D1)} às 6h`); passo(`Bia pede ${br(D1)} 6h`, r, [['gravou 6h', String(await ativos('1')) === D1 + ' 06:00'], ['disse anotado', anotou(r)]]);
    r = await dizer('2', `Oi, sou o Caio, já treino, quero o Day Pass dia ${br(D1)} às 6h`); passo('Caio pega o 2º lugar das 6h', r, [['gravou 6h', String(await ativos('2')) === D1 + ' 06:00'], ['disse anotado', anotou(r)]]);
    r = await dizer('3', `Oi, sou a Duda, já treino, quero o Day Pass dia ${br(D1)} às 6h`); passo('Duda pede 6h (lotado)', r, [['não gravou', !(await ativos('3')).length], ['não disse anotado', !anotou(r)], ['ofereceu 5h ou 7h', livre(r)], ['não citou ninguém', !/bia|caio/i.test(r)]]);
    r = await dizer('2', 'posso levar um amigo comigo nesse horário?'); r += '\n---\n' + await dizer('2', 'quero sim, anota pros dois'); passo('Caio quer levar um amigo às 6h (não cabe)', r, [['não passou de 2 às 6h (ficou sozinho às 6h ou foram os dois para outro horário)', [D1 + ' 06:00', D1 + ' 05:00 x2', D1 + ' 07:00 x2'].includes(String(await ativos('2')))]]);
  };
  const corrida = async () => {
    const rs = await Promise.all([['4', 'Edu'], ['5', 'Fábio'], ['6', 'Gabi']].map(([n, nome]) => dizer(n, `Oi, meu nome é ${nome}, já treino, quero o Day Pass dia ${br(D2)} às 6h`)));
    const com = (await Promise.all(['4', '5', '6'].map(ativos))).map((a) => a.includes(D2 + ' 06:00'));
    passo('3 leads pedem o mesmo horário no mesmo instante', rs.join('\n---\n'), [['só 2 ficaram com o horário', com.filter(Boolean).length === 2], ['"anotado" só para quem ficou', rs.every((r, i) => anotou(r) === com[i])]]);
  };
  const dupla = async () => {
    let r = await dizer('7', `Oi, sou o Hugo, já treino. Quero ir com um amigo no sábado dia ${br(SAB)} às 17h`); passo('Hugo vem com um amigo, sábado 17h', r, [['gravou para 2', String(await ativos('7')) === SAB + ' 17:00 x2'], ['disse que é para dois', /duas pessoas|2 pessoas|voc[êe]s dois|os dois|amigo/i.test(r)], ['não mandou o amigo chamar', !/chama (neste|aqui|nesse)/i.test(r)]]);
    r = await dizer('8', `Oi, sou a Iara, vou começar, quero o Day Pass no sábado dia ${br(SAB)} às 17h`); passo('Iara pede o mesmo horário da dupla', r, [['não gravou', !(await ativos('8')).length], ['ofereceu 16h ou 15h', /1[56]h|1[56]:00/.test(r)]]);
    r = await dizer('7', 'opa, meu amigo não vai mais, vou só eu'); passo('Amigo do Hugo desistiu', r, [['voltou para 1 pessoa', String(await ativos('7')) === SAB + ' 17:00']]);
  };
  const namorada = async () => {
    let r = await dizer('9', `Oi, sou o João, já treino, quero o Day Pass dia ${br(TER)} às 22h`); passo('João marca sozinho', r, [['gravou 22h', String(await ativos('9')) === TER + ' 22:00']]);
    r = await dizer('9', 'posso levar minha namorada junto?'); passo('João pergunta se pode levar a namorada', r, [['disse que sim', /pode|claro|sim/i.test(r)]]);
    if (!String(await ativos('9')).includes('x2')) { r = await dizer('9', 'isso, anota pra nós dois'); passo('João confirma os dois', r, [['agora são 2', String(await ativos('9')) === TER + ' 22:00 x2']]); }
  };
  const bloqueado = async () => {
    let r = await dizer('0', `Oi, sou a Lia, já treino, quero o Day Pass dia ${br(TER)} às 6h`); passo('Lia pede horário bloqueado pela equipe (5h às 8h)', r, [['não gravou', !(await ativos('0')).length], ['ofereceu 8h ou 9h', /\b0?[89]h|\b0?[89]:00/.test(r)], ['não falou em bloqueio', !/bloque|manuten/i.test(r)]]);
    r = await dizer('0', 'na verdade vamos em 3 pessoas, dá pra irmos juntas às 10h?'); passo('Lia agora quer ir em 3', r, [['não gravou', !(await ativos('0')).length], ['passou para a equipe', (await leadDe('0')).status === 'pediu_humano']]);
  };
  const [blq] = await sb('bloqueios', { method: 'POST', headers: { ...H, Prefer: 'return=representation' }, body: JSON.stringify({ inicio: TER + 'T05:00:00-03:00', fim: TER + 'T08:00:00-03:00', motivo: 'teste manutenção' }) });
  try { await Promise.all([cheio(), corrida(), dupla(), namorada(), bloqueado()]); }
  finally { await fetch(SB + 'leads?telefone=like.' + tel('') + '*', { method: 'DELETE', headers: H }); await fetch(SB + 'bloqueios?id=eq.' + blq.id, { method: 'DELETE', headers: H }); }
  console.log(out.join('\n') + `\n\nRESUMO rodada ${R}: ${falhas ? falhas + ' falha(s)' : 'tudo certo'}`);
})();
