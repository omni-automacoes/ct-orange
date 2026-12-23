// Simulador: envia mensagens no formato da API oficial do WhatsApp para o webhook e espera a resposta da IA.
// Uso: node simular.js roteiro.json   (roteiro: { telefone, nome, anuncio, passos: [ { msgs: [..] } ] })
//   cada msg: "texto" | { audio: url } | { imagem: url, legenda } | { tipo: 'sticker' }
const fs = require('fs');
const WEBHOOK = 'https://n8n.omniautomacoes.com.br/webhook/ct-orange-whatsapp';
const SB = process.env.SB_URL + '/rest/v1/';
const H = { apikey: process.env.SB_SR, Authorization: 'Bearer ' + process.env.SB_SR };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const sb = async (q) => (await fetch(SB + q, { headers: H })).json();

function payload(tel, nome, m, comAnuncio) {
  const base = { from: tel, id: 'wamid.SIM' + Date.now() + Math.random().toString(36).slice(2, 8), timestamp: String(Math.floor(Date.now() / 1000)) };
  let msg;
  if (typeof m === 'string') msg = { ...base, type: 'text', text: { body: m } };
  else if (m.audio) msg = { ...base, type: 'audio', audio: { id: 'sim-audio', mime_type: 'audio/ogg; codecs=opus', link: m.audio } };
  else if (m.imagem) msg = { ...base, type: 'image', image: { id: 'sim-img', mime_type: 'image/png', link: m.imagem, caption: m.legenda } };
  else if (m.tipo === 'sticker') msg = { ...base, type: 'sticker', sticker: { id: 'sim-st' } };
  if (comAnuncio) msg.referral = { source_url: 'https://fb.me/anuncio', source_type: 'ad', source_id: '120200000000000', headline: 'Diária grátis CT Orange', ctwa_clid: 'sim' };
  return { object: 'whatsapp_business_account', entry: [{ id: 'WABA', changes: [{ field: 'messages', value: {
    messaging_product: 'whatsapp', metadata: { display_phone_number: '550000000000', phone_number_id: 'SIM' },
    contacts: [{ profile: { name: nome }, wa_id: tel }], messages: [msg] } }] }] };
}

async function leadId(tel) { const r = await sb('leads?select=id&telefone=eq.' + tel); return r[0] && r[0].id; }
async function ultimaSaida(lid) {
  if (!lid) return 0;
  const r = await sb('mensagens?select=id&direcao=eq.saida&lead_id=eq.' + lid + '&order=id.desc&limit=1');
  return r[0] ? r[0].id : 0;
}

async function rodar(rot) {
  const log = [];
  const p = (s) => { log.push(s); console.log(s); };
  p(`\n===== ${rot.titulo || rot.telefone} =====`);
  let primeira = true;
  for (const passo of rot.passos) {
    const lid0 = await leadId(rot.telefone);
    const antes = await ultimaSaida(lid0);
    for (const m of passo.msgs) {
      p('👤 ' + (typeof m === 'string' ? m : JSON.stringify(m)));
      const r = await fetch(WEBHOOK, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload(rot.telefone, rot.nome, m, primeira && rot.anuncio)) });
      if (!r.ok) p('   (webhook HTTP ' + r.status + ')');
      primeira = false;
      await sleep(passo.intervalo || 1500);
    }
    // espera a resposta: aparece saída nova e fica estável por 4s
    const t0 = Date.now(); let ult = antes, estavelDesde = 0;
    while (Date.now() - t0 < 90000) {
      await sleep(2000);
      const lid = await leadId(rot.telefone);
      const u = await ultimaSaida(lid);
      if (u > ult) { ult = u; estavelDesde = Date.now(); }
      else if (u > antes && Date.now() - estavelDesde > 4000) break;
    }
    const lid = await leadId(rot.telefone);
    const novas = await sb('mensagens?select=conteudo,created_at&direcao=eq.saida&lead_id=eq.' + lid + '&id=gt.' + antes + '&order=id');
    if (!novas.length) p('🤖 (SEM RESPOSTA em 90s)');
    for (const n of novas) p('🤖 ' + n.conteudo);
    p(`   ⏱ ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  const lid = await leadId(rot.telefone);
  const lead = (await sb('leads?select=nome,ja_treina,status&id=eq.' + lid))[0];
  const ags = await sb('agendamentos?select=data_hora,status&lead_id=eq.' + lid + '&order=created_at');
  const evs = await sb('eventos?select=tipo&lead_id=eq.' + lid + '&tipo=neq.ia_uso&order=id');
  p('📋 lead: ' + JSON.stringify(lead));
  p('📅 agendamentos: ' + JSON.stringify(ags.map(a => ({ quando: new Date(a.data_hora).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }), status: a.status }))));
  p('📌 eventos: ' + evs.map(e => e.tipo).join(', '));
  return log.join('\n');
}

(async () => {
  const arq = process.argv[2];
  const rots = JSON.parse(fs.readFileSync(arq, 'utf8'));
  const lista = Array.isArray(rots) ? rots : [rots];
  const saida = [];
  for (const r of lista) saida.push(await rodar(r));
  if (process.argv[3]) fs.writeFileSync(process.argv[3], saida.join('\n'), 'utf8');
})().catch(e => { console.error(e); process.exit(1); });
