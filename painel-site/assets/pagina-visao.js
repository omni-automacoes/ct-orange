/* CT Orange House: visão geral */
(function () {
  'use strict';
  const { API, sb, CFG, TZ, $, esc, fmt, fmtHora, fmtDia, fmtLista, nomeLead, selo, ic, avatar, dica, iDica, barra, segmentos, vazio, carregando, contarAtencao, ler, gravar, plural, estado } = window.CT;
  let periodo = ler('periodo', 7);

  const desde = (dias) => {
    if (dias === 1) { const k = new Date(new Date().toLocaleString('en-US', { timeZone: TZ })); return new Date(Date.now() - (k.getHours() * 3600 + k.getMinutes() * 60 + k.getSeconds()) * 1000).toISOString(); }
    return new Date(Date.now() - dias * 86400000).toISOString();
  };

  async function desenhar() {
    const alvo = $('#visao'); if (!alvo) return;
    let r, prox, at;
    try { [r, prox, at] = await Promise.all([API.resumo(sb, desde(periodo)), API.proximosAgendamentos(sb, 8), API.precisamAtencao(sb)]); }
    catch (e) { if (alvo.isConnected) alvo.innerHTML = vazio('alerta', 'Não foi possível carregar os números. ' + esc(e.message)); return; }
    if (!alvo.isConnected) return;
    contarAtencao(at.esperando.length);
    const { leads, ags, usos } = r;
    const pediram = new Set(ags.map((a) => a.lead_id)).size, conta = (s) => ags.filter((a) => a.status === s).length;
    const aguardando = conta('solicitado'), vieram = conta('compareceu'), faltaram = conta('faltou');
    const soma = (k) => usos.reduce((s, u) => s + ((u.dados && u.dados[k]) || 0), 0);
    const custo = (soma('entrada') / 1e6) * CFG.custoEntrada + (soma('saida') / 1e6) * CFG.custoSaida;
    const kpi = (rot, val, sub, ajuda) => `<div class="kpi"><span class="kpi__rotulo">${rot}${iDica(ajuda)}</span><strong>${val}</strong><span class="kpi__sub">${sub}</span></div>`;
    const funil = [['Leads', leads.length], ['Conversaram', leads.filter((l) => l.status !== 'novo').length], ['Pediram diária', pediram], ['Compareceram', vieram]];
    const max = Math.max(1, ...funil.map((f) => f[1]));
    const atencao = [
      ...at.esperando.map((l) => ({ l, id: l.id, sub: l.status === 'pediu_humano' && l.ia_ativa ? 'Pediu um atendente' : 'Respondeu e espera a equipe', quando: l.ultima_msg_lead_em })),
      ...at.falhas.map((f) => ({ l: f.leads, id: f.lead_id, sub: 'Mensagem não entregue', quando: f.created_at, falha: true })),
    ];
    alvo.innerHTML = `
      <section class="bloco kpis" aria-label="Números do período">
        ${kpi('Leads novos', leads.length, 'no período', 'Pessoas que mandaram a primeira mensagem no período.')}
        ${kpi('Pediram diária', pediram, aguardando ? `<a href="#/agenda" class="link">${aguardando} para confirmar</a>` : 'nenhuma para confirmar', 'Leads que passaram dia e horário para a diária.')}
        ${kpi('Conversão', (leads.length ? Math.round((pediram / leads.length) * 100) : 0) + '%', 'dos leads pediram diária', 'Quantos dos leads novos pediram a diária grátis.')}
        ${kpi('Compareceram', vieram, faltaram ? plural(faltaram, 'faltou', 'faltaram') : 'nenhuma falta', 'Diárias marcadas como Compareceu.')}
        ${kpi('Custo da IA', 'US$ ' + custo.toFixed(2), plural(usos.length, 'resposta', 'respostas'), 'Estimativa do custo da inteligência artificial. Não inclui as tarifas da Meta.')}
      </section>
      <div class="colunas">
        <section class="bloco"><header class="bloco__topo"><h2>Próximas diárias</h2><a class="link" href="#/agenda">Ver todas</a></header>
          ${prox.length ? `<ul class="linhas">${prox.map((a) => `<li><a class="linha" href="#/conversas/${esc(a.lead_id)}">
            <span class="linha__data"><strong>${fmtHora(a.data_hora)}</strong><small>${/^(Hoje|Amanhã)$/.test(fmtDia(a.data_hora)) ? fmtDia(a.data_hora) : esc(fmt(a.data_hora, { weekday: 'short', day: '2-digit', month: '2-digit' }).replace('.', ''))}</small></span>
            <span class="linha__nome">${esc(nomeLead(a.leads))}</span>${selo(a.status, true)}</a></li>`).join('')}</ul>` : vazio('agenda', 'Nenhuma diária marcada para os próximos dias.')}
        </section>
        <section class="bloco"><header class="bloco__topo"><h2>Esperando a equipe${iDica('Quem pediu um atendente, quem respondeu com a Assistente pausada e mensagens que não foram entregues.')}</h2></header>
          ${atencao.length ? `<ul class="linhas">${atencao.slice(0, 8).map((x) => `<li><a class="linha" href="#/conversas/${esc(x.id)}">${avatar(x.l)}
            <span class="linha__nome">${esc(nomeLead(x.l))}<small class="${x.falha ? 'erro' : ''}">${x.sub}</small></span><time>${esc(fmtLista(x.quando))}</time></a></li>`).join('')}</ul>` : vazio('check', 'Ninguém esperando. Tudo respondido.')}
        </section>
        <section class="bloco bloco--largo"><header class="bloco__topo"><h2>Do primeiro contato à visita</h2></header>
          <div class="funil">${funil.map(([n, v]) => `<div class="funil__linha"><span>${n}</span><span class="funil__barra"><i style="width:${(v / max) * 100}%"></i></span><strong>${v}</strong><small>${leads.length ? Math.round((v / leads.length) * 100) : 0}%</small></div>`).join('')}</div>
        </section>
      </div>`;
  }

  window.CT.paginas.visao = {
    async abrir() {
      barra('Visão geral', segmentos('seg-periodo', [[1, 'Hoje'], [7, '7 dias'], [30, '30 dias'], [90, '90 dias']], periodo, 'Período'));
      $('#seg-periodo').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; periodo = +b.dataset.v; gravar('periodo', periodo); $('#seg-periodo').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b)); desenhar(); };
      $('#pagina').innerHTML = `<div id="visao">${carregando}</div>`;
      estado.timers.push(setInterval(() => { if (!document.hidden) desenhar(); }, CFG.atualizarACada));
      await desenhar();
    },
  };
})();
