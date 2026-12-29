// Cria os modelos de mensagem (templates) da CT Orange na Meta.
// A ordem das variáveis precisa bater com o que os fluxos enviam:
//   lembrete: [nome, "hoje às 19:00"] | follow-up e pós-visita: [nome] | aviso à equipe: [título, nome, telefone, quando]
// Uso: META_TOKEN=... node criar_templates.js
const WABA = '1494930286100842';
const G = 'https://graph.facebook.com/v21.0';
// 29/12/2026: versões com o termo "Day Pass" (as antigas, ct_lembrete_diaria, ct_followup e ct_pos_visita, diziam "diária"; ct_aviso_equipe não cita o termo e continua em uso).
// Depois de aprovadas, trocar os nomes em configuracoes.templates. Só cria os que ainda não existem na Meta.
const T = [
  { name: 'ct_lembrete_day_pass', category: 'UTILITY', texto: 'Oi, {{1}}! Passando para lembrar do seu Day Pass no CT Orange House {{2}}. Traga documento e roupa de treino. Te esperamos! 💪',
    exemplo: ['Ana', 'hoje às 19:00'] },
  { name: 'ct_followup_day_pass', category: 'MARKETING', texto: 'Oi, {{1}}! Seu Day Pass no CT Orange House continua disponível. Quer conhecer a nossa estrutura? É só responder esta mensagem que a gente combina o melhor dia.',
    exemplo: ['Ana'] },
  { name: 'ct_pos_visita_day_pass', category: 'UTILITY', texto: 'Oi, {{1}}! Conseguiu vir usar o seu Day Pass no CT Orange House? Conta pra gente como foi o treino!',
    exemplo: ['Ana'] },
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
