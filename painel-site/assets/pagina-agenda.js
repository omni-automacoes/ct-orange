/* CT Orange House: agendamentos */
(function () {
  'use strict';
  const { API, sb, CFG, $, $$, esc, fmtHora, fmtDia, chaveDia, tel, nomeLead, seletorDiaria, ligarSeletoresDiaria, ic, avatar, barra, segmentos, vazio, carregando, plural, atualizarAtencao, estado } = window.CT;
  let filtro = 'proximos', soPendentes = false;

  const linha = (a, comData) => `<div class="diaria">
      <time class="diaria__hora">${comData ? `<small>${chaveDia(a.data_hora).slice(0, 5)}</small>` : ''}${fmtHora(a.data_hora)}</time>
      <a class="diaria__pessoa" href="#/conversas/${esc(a.lead_id)}">${avatar(a.leads)}<span><strong>${esc(nomeLead(a.leads))}</strong><small>${esc(tel(a.leads && a.leads.telefone))}</small></span></a>
      <span class="diaria__treino">${a.leads && a.leads.ja_treina === true ? 'Já treina' : a.leads && a.leads.ja_treina === false ? 'Iniciante' : ''}</span>
      ${seletorDiaria(a, a.lead_id)}
      <a class="botao botao--pequeno diaria__conversa" href="#/conversas/${esc(a.lead_id)}">${ic('conversas')}Conversa</a></div>`;

  async function desenhar() {
    const alvo = $('#agenda'); if (!alvo) return;
    if (alvo.contains(document.activeElement) && document.activeElement.matches('select')) return; // não fecha um seletor aberto
    let ags, venc;
    try { [ags, venc] = await Promise.all([API.agendamentos(sb, filtro), filtro === 'proximos' ? API.diariasVencidas(sb) : []]); } catch (e) { if (alvo.isConnected) alvo.innerHTML = vazio('alerta', 'Não foi possível carregar os agendamentos. ' + esc(e.message)); return; }
    if (!alvo.isConnected) return;
    const pend = ags.filter((a) => a.status === 'solicitado').length;
    if (!pend) soPendentes = false;
    const vis = soPendentes ? ags.filter((a) => a.status === 'solicitado') : ags, dias = [];
    for (const a of vis) { const k = chaveDia(a.data_hora); let d = dias.find((x) => x.k === k); if (!d) dias.push(d = { k, d: a.data_hora, itens: [] }); d.itens.push(a); }
    alvo.innerHTML = `${pend ? `<div class="faixa">${ic('relogio')}<p><strong>${plural(pend, 'Day Pass para confirmar', 'Day Passes para confirmar')}.</strong> Combine com a pessoa e mude para Confirmado: só quem está confirmado recebe o lembrete.</p><button type="button" class="botao botao--pequeno" id="so-pendentes" aria-pressed="${soPendentes}">${soPendentes ? 'Mostrar todos' : 'Ver só estes'}</button></div>` : ''}
      ${venc.length ? `<section class="bloco vencidas"><header class="bloco__topo"><div><h2>A data passou sem confirmação</h2><p>Chame a pessoa para combinar outro dia. Depois, marque aqui se ela veio, faltou ou cancelou.</p></div></header>${venc.map((a) => linha(a, true)).join('')}</section>` : ''}
      ${dias.length ? `<div class="bloco agenda">${dias.map((d) => `<section><h2>${esc(fmtDia(d.d))}<small>${/^(Hoje|Ontem|Amanhã)$/.test(fmtDia(d.d)) ? d.k.slice(0, 5) : ''}</small></h2>${d.itens.map((a) => linha(a)).join('')}</section>`).join('')}</div>`
        : `<div class="bloco">${vazio('agenda', filtro === 'proximos' ? 'Nenhum Day Pass marcado para os próximos dias.' : 'Nenhum Day Pass neste período.')}</div>`}`;
    const b = $('#so-pendentes'); if (b) b.onclick = () => { soPendentes = !soPendentes; desenhar(); };
    ligarSeletoresDiaria(alvo, () => { if (document.activeElement) document.activeElement.blur(); desenhar(); atualizarAtencao(); });
  }

  window.CT.paginas.agenda = {
    async abrir() {
      barra('Agendamentos', segmentos('seg-agenda', [['proximos', 'Próximos'], ['passados', 'Últimos 14 dias'], ['todos', 'Todos']], filtro, 'Período'));
      $('#seg-agenda').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; filtro = b.dataset.v; soPendentes = false; $$('#seg-agenda button').forEach((x) => x.setAttribute('aria-pressed', x === b)); desenhar(); };
      $('#pagina').innerHTML = `<div id="agenda">${carregando}</div>`;
      estado.timers.push(setInterval(() => { if (!document.hidden) desenhar(); }, CFG.atualizarACada));
      await desenhar();
    },
  };
})();
