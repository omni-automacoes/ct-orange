// Cria os modelos de mensagem (templates) da CT Orange na Meta.
// A ordem das variáveis precisa bater com o que os fluxos enviam:
//   lembrete: [nome, "hoje às 19:00"] | follow-up e pós-visita: [nome] | aviso à equipe: [título, nome, telefone, quando]
// Uso: META_TOKEN=... node criar_templates.js
const WABA = '1494930286100842';
const G = 'https://graph.facebook.com/v21.0';
const T = [
  { name: 'ct_lembrete_diaria', category: 'UTILITY', texto: 'Oi, {{1}}! Passando para lembrar da sua diária grátis na CT Orange {{2}}. Traga documento e roupa de treino. Te esperamos! 💪',
    exemplo: ['Ana', 'hoje às 19:00'] },
  { name: 'ct_followup', category: 'MARKETING', texto: 'Oi, {{1}}! Sua diária grátis na CT Orange continua disponível. Quer conhecer a academia? É só responder esta mensagem que a gente combina o melhor dia.',
    exemplo: ['Ana'] },
  { name: 'ct_pos_visita', category: 'UTILITY', texto: 'Oi, {{1}}! Conseguiu vir fazer a sua diária na CT Orange? Conta pra gente como foi o treino!',
    exemplo: ['Ana'] },
  { name: 'ct_aviso_equipe', category: 'UTILITY', texto: 'Aviso da Assistente Virtual da CT Orange: {{1}}.\nLead: {{2}}\nWhatsApp: {{3}}\nQuando: {{4}}\nVeja a conversa completa no painel de atendimento.',
    exemplo: ['Novo pedido de diária (confirmar com o lead)', 'Ana Souza', '+55 12 99999-0000', 'terça-feira, 08/12/2026 às 19:00'] },
];
(async () => {
  for (const t of T) {
    const body = { name: t.name, language: 'pt_BR', category: t.category,
      components: [{ type: 'BODY', text: t.texto, example: { body_text: [t.exemplo] } }] };
    const r = await fetch(`${G}/${WABA}/message_templates`, { method: 'POST', headers: { Authorization: 'Bearer ' + process.env.META_TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json();
    console.log(t.name, '→', j.error ? 'ERRO ' + (j.error.error_user_msg || j.error.message) : `${j.status} (id ${j.id}, ${j.category})`);
  }
})();
