/* CT Orange House: agendamentos */
(function () {
  'use strict';
  const { API, sb, CFG, $, $$, esc, fmt, fmtHora, fmtDia, chaveDia, maiuscula, tel, nomeLead, seletorDiaria, ligarSeletoresDiaria, ic, avatar, dica, abrirModal, avisar, tentar, STATUS, STATUS_CURTO, barra, segmentos, chave, vazio, carregando, plural, atualizarAtencao, estado } = window.CT;
  let filtro = 'agenda', soPendentes = false, inicio = 0, diaSel = null, rolou = false;

  const mais = (a) => (a.pessoas > 1 ? ` +${a.pessoas - 1}` : ''); // vem com mais alguém
  const linha = (a, comData) => `<div class="diaria">
      <time class="diaria__hora">${comData ? `<small>${chaveDia(a.data_hora).slice(0, 5)}</small>` : ''}${fmtHora(a.data_hora)}</time>
      <a class="diaria__pessoa" href="#/conversas/${esc(a.lead_id)}">${avatar(a.leads)}<span><strong>${esc(nomeLead(a.leads))}${mais(a)}</strong><small>${esc(tel(a.leads && a.leads.telefone))}</small></span></a>
      <span class="diaria__treino">${a.leads && a.leads.ja_treina === true ? 'Já treina' : a.leads && a.leads.ja_treina === false ? 'Iniciante' : ''}</span>
      ${seletorDiaria(a, a.lead_id)}
      <a class="botao botao--pequeno diaria__conversa" href="#/conversas/${esc(a.lead_id)}">${ic('conversas')}Conversa</a></div>`;

  // ---------------------------------------------------------------- agenda da semana (cada Day Pass ocupa 1 hora)
  const ALTURA = 46; // pixels de cada hora
  const chaveISO = (d) => new Date(d).toLocaleDateString('en-CA', { timeZone: CFG.fuso });
  const meioDia = (iso) => new Date(iso + 'T12:00:00-03:00');
  const somaDias = (iso, n) => chaveISO(meioDia(iso).getTime() + n * 86400000);
  const horaNum = (d) => { const [h, m] = fmtHora(d).split(':').map(Number); return h + m / 60; };
  const paraNum = (t, fim) => { const [h, m] = t.split(':').map(Number); return fim && !h && !m ? 24 : h + m / 60; };
  const faixasDo = (iso) => ((estado.cfg.horario_funcionamento || {})[meioDia(iso).getUTCDay() || 7] || []).map(([a, b]) => [paraNum(a), paraNum(b, true)]);
  const hhmm = (h) => `${String(Math.floor(h)).padStart(2, '0')}:${h % 1 ? '30' : '00'}`;
  const vagas = () => Math.max(1, Number(estado.cfg.vagas_por_horario) || 2);
  const noDia = (t, d) => { const k = chaveISO(t); return k < d ? 0 : k > d ? 24 : horaNum(t); }; // hora do dia, cortada em 0h e 24h
  // horários que se encostam dividem a largura do dia (até 2 lado a lado)
  function emFaixas(itens) {
    let grupo = [], fim = -1;
    const fechar = () => { const n = Math.max(1, ...grupo.map((x) => x.col + 1)); grupo.forEach((x) => { x.cols = n; x.sobra = grupo.length === 1 && x.lugares < vagas(); }); grupo = []; };
    for (const x of itens.sort((a, b) => a.de - b.de || b.ate - a.ate)) {
      if (x.de >= fim) { fechar(); fim = -1; }
      x.col = 0; while (grupo.some((y) => y.col === x.col && y.ate > x.de)) x.col++;
      grupo.push(x); fim = Math.max(fim, x.ate);
    }
    fechar(); return itens;
  }

  async function desenharSemana(alvo) {
    const hoje = chaveISO(Date.now()), dias = Array.from({ length: 7 }, (_, i) => somaDias(hoje, inicio + i));
    if (!dias.includes(diaSel)) diaSel = dias[0];
    let ags, blqs;
    const de = dias[0] + 'T00:00:00-03:00', ate = somaDias(dias[6], 1) + 'T00:00:00-03:00';
    try { [ags, blqs] = await Promise.all([API.agendaEntre(sb, de, ate), API.bloqueiosEntre(sb, de, ate)]); } catch (e) { if (alvo.isConnected) alvo.innerHTML = vazio('alerta', 'Não foi possível carregar a agenda. ' + esc(e.message)); return; }
    if (!alvo.isConnected || filtro !== 'agenda' || $('.modal')) return;
    const porDia = dias.map((d) => ags.filter((a) => chaveISO(a.data_hora) === d));
    const faixas = dias.map(faixasDo), horas = [...faixas.flat(2), ...ags.flatMap((a) => [horaNum(a.data_hora), Math.min(24, horaNum(a.data_hora) + 1)])];
    const min = Math.floor(horas.length ? Math.min(...horas) : 6), max = Math.ceil(horas.length ? Math.max(...horas) : 22);
    const pend = ags.filter((a) => a.status === 'solicitado').length, agora = horaNum(Date.now());
    const fechado = (de, ate) => (ate > de ? `<i class="semana__fechado" style="top:${(de - min) * ALTURA}px;height:${(ate - de) * ALTURA}px"></i>` : '');
    const coluna = (d, i) => {
      let cursor = min, fora = '';
      for (const [a, b] of faixas[i]) { fora += fechado(cursor, a); cursor = Math.max(cursor, b); }
      fora += fechado(cursor, max);
      return `<div class="semana__dia" data-dia="${d}">${fora}${!faixas[i].length ? '<span class="semana__folga">Fechado</span>' : ''}${d === hoje && agora >= min && agora <= max ? `<i class="semana__agora" style="top:${(agora - min) * ALTURA}px"></i>` : ''}${emFaixas([
        ...porDia[i].map((a) => ({ a, de: horaNum(a.data_hora), ate: horaNum(a.data_hora) + 1, lugares: a.pessoas || 1 })),
        ...blqs.map((b) => ({ b, de: Math.max(min, noDia(b.inicio, d)), ate: Math.min(max, noDia(b.fim, d)), lugares: b.vagas || 99 })).filter((x) => x.ate > x.de),
      ]).map((x) => {
        const { a, b } = x, lugar = `top:${(x.de - min) * ALTURA + 1}px;height:${(x.ate - x.de) * ALTURA - 3}px;left:calc(${(x.col / x.cols) * 100}% + 3px);width:calc(${100 / x.cols}% - ${x.sobra ? 24 : 5}px)`;
        if (b) return `<button type="button" class="reserva reserva--bloqueio" data-bloqueio="${esc(b.id)}" style="${lugar}"${dica(`${b.vagas ? '1 lugar bloqueado' : 'Bloqueado'}: ${hhmm(x.de)} às ${hhmm(x.ate)}${b.motivo ? ' · ' + b.motivo : ''}`)}><strong>${b.vagas ? '1 lugar bloqueado' : 'Bloqueado'}</strong><small>${esc(b.motivo || '')}</small></button>`;
        return `<button type="button" class="reserva reserva--${esc(a.status)}" data-reserva="${esc(a.id)}" style="${lugar}"${dica(`${fmtHora(a.data_hora)} · ${nomeLead(a.leads)}${mais(a)} · ${STATUS[a.status]}`)}><strong>${esc(nomeLead(a.leads))}${mais(a)}</strong><small>${fmtHora(a.data_hora)}${x.cols > 1 ? '' : ' · ' + esc(STATUS_CURTO[a.status])}</small></button>`;
      }).join('')}</div>`;
    };
    const cab = (d, i) => `<button type="button" class="semana__cab${d === hoje ? ' semana__cab--hoje' : ''}" data-ir="${d}"><span>${esc(maiuscula(fmt(meioDia(d), { weekday: 'short' }).replace('.', '')))}</span><strong>${d.slice(8)}</strong><em>${porDia[i].reduce((n, a) => n + (a.pessoas || 1), 0) || ''}</em></button>`;
    const rolagem = $('.semana__rolagem', alvo), topo = rolagem ? rolagem.scrollTop : null;
    alvo.innerHTML = `<section class="bloco semana">
      <header class="semana__topo"><div class="semana__nav"><button type="button" class="botao-icone" data-anda="-7" aria-label="7 dias anteriores">${ic('voltar')}</button><button type="button" class="botao botao--pequeno" data-anda="0" ${inicio ? '' : 'disabled'}>Hoje</button><button type="button" class="botao-icone semana__prox" data-anda="7" aria-label="Próximos 7 dias">${ic('voltar')}</button></div>
        <h2>${dias[0].slice(8)}/${dias[0].slice(5, 7)} a ${dias[6].slice(8)}/${dias[6].slice(5, 7)}</h2>
        <ul class="semana__legenda"><li class="reserva--solicitado">Aguardando${pend ? ` (${pend})` : ''}</li><li class="reserva--agendado">Confirmado</li><li class="reserva--compareceu">Compareceu</li></ul>
        <button type="button" class="botao botao--pequeno" id="bt-bloquear">${ic('cadeado')}<span>Bloquear<span class="bt-longo"> horário</span></span></button></header>
      <div class="semana__rolagem" tabindex="0" role="region" aria-label="Agenda de 7 dias"><div class="semana__cabs"><span></span>${dias.map(cab).join('')}</div>
        <div class="semana__grade" style="height:${(max - min) * ALTURA}px;--hora:${ALTURA}px"><div class="semana__horas">${Array.from({ length: max - min }, (_, i) => `<span style="top:${i * ALTURA}px">${hhmm(min + i)}</span>`).join('')}</div>${dias.map(coluna).join('')}</div></div>
      <footer class="semana__rodape">Cabem até ${vagas()} ${vagas() > 1 ? 'pessoas' : 'pessoa'} por horário. O lugar fica reservado assim que a pessoa pede, mesmo antes da confirmação. Clique em um horário vazio para bloquear.</footer></section>`;
    const mostrarDia = () => { $$('.semana__dia', alvo).forEach((c) => c.classList.toggle('semana__dia--sel', c.dataset.dia === diaSel)); $$('[data-ir]', alvo).forEach((c) => c.setAttribute('aria-pressed', c.dataset.ir === diaSel)); };
    mostrarDia();
    $$('[data-ir]', alvo).forEach((b) => (b.onclick = () => { diaSel = b.dataset.ir; mostrarDia(); }));
    $$('[data-anda]', alvo).forEach((b) => (b.onclick = () => { const n = Number(b.dataset.anda); inicio = n ? inicio + n : 0; diaSel = null; rolou = false; desenhar(); }));
    $$('[data-reserva]', alvo).forEach((b) => (b.onclick = () => abrirReserva(ags.find((a) => a.id === b.dataset.reserva))));
    $$('[data-bloqueio]', alvo).forEach((b) => (b.onclick = () => abrirBloqueio(blqs.find((x) => x.id === b.dataset.bloqueio))));
    $('#bt-bloquear').onclick = () => bloquear(diaSel >= hoje ? diaSel : hoje);
    // clicar num horário vazio já abre o bloqueio naquele dia e hora
    $$('.semana__dia', alvo).forEach((c) => (c.onclick = (e) => {
      if (e.target.closest('button')) return;
      const d = c.dataset.dia, h = min + Math.floor((e.clientY - c.getBoundingClientRect().top) / ALTURA);
      if (d < hoje || (d === hoje && h + 1 <= agora) || !faixasDo(d).some(([a, b]) => h >= a && h < b)) return;
      bloquear(d, h);
    }));
    // abre no primeiro Day Pass da semana (ou na hora atual, o que vier antes)
    const nova = $('.semana__rolagem', alvo);
    if (rolou && topo != null) nova.scrollTop = topo;
    else { rolou = true; const hs = ags.map((a) => horaNum(a.data_hora)); if (dias.includes(hoje)) hs.push(agora); nova.scrollTop = hs.length ? Math.max(0, (Math.min(...hs) - min - 1) * ALTURA) : 0; }
  }

  function abrirReserva(a) {
    const fim = new Date(new Date(a.data_hora).getTime() + 3600000);
    const m = abrirModal({ titulo: 'Day Pass', classe: 'modal__caixa--pequena',
      corpo: `<div class="reserva-dados"><div class="diaria__pessoa">${avatar(a.leads)}<span><strong>${esc(nomeLead(a.leads))}</strong><small>${esc(tel(a.leads && a.leads.telefone))}</small></span></div>
        <p><strong>${esc(fmtDia(a.data_hora))}, ${chaveDia(a.data_hora).slice(0, 5)}</strong><br>${fmtHora(a.data_hora)} às ${fmtHora(fim)}${a.leads && a.leads.ja_treina === true ? ' · Já treina' : a.leads && a.leads.ja_treina === false ? ' · Iniciante' : ''}${a.pessoas > 1 ? `<br><strong>Vem com mais ${a.pessoas - 1} (${a.pessoas} pessoas)</strong>` : ''}</p>
        <label class="campo"><span class="campo__rotulo">Situação</span>${seletorDiaria(a, a.lead_id)}</label></div>`,
      rodape: `<span class="espaco"></span><a class="botao botao--primario" href="#/conversas/${esc(a.lead_id)}">${ic('conversas')}Abrir conversa</a>` });
    $('.modal__rodape a', m.el).addEventListener('click', () => m.fechar());
    ligarSeletoresDiaria(m.el, () => { m.fechar(); desenhar(); atualizarAtencao(); });
  }

  // ---------------------------------------------------------------- bloqueios da equipe
  function bloquear(dia, hora) {
    const hoje = chaveISO(Date.now()), um = vagas() > 1;
    const m = abrirModal({ titulo: 'Bloquear horário', classe: 'modal__caixa--pequena',
      corpo: `<form id="form-bloqueio" class="bloqueio-form">
        <label class="campo"><span class="campo__rotulo">Dia</span><input class="campo__input" type="date" id="bq-dia" value="${dia}" min="${hoje}" required></label>
        <div class="bloqueio-form__horas" id="bq-horas"><label class="campo"><span class="campo__rotulo">Das</span><select class="campo__input" id="bq-de"></select></label><label class="campo"><span class="campo__rotulo">Até</span><select class="campo__input" id="bq-ate"></select></label></div>
        ${chave('bq-inteiro', false, 'Dia inteiro')}
        ${um ? `<div class="campo"><span class="campo__rotulo">O que bloquear</span>${segmentos('bq-tipo', [['tudo', 'Horário inteiro'], ['um', 'Só 1 lugar']], 'tudo', 'O que bloquear')}<span class="campo__ajuda" id="bq-ajuda"></span></div>` : ''}
        <label class="campo"><span class="campo__rotulo">Motivo (opcional)</span><input class="campo__input" id="bq-motivo" maxlength="80" placeholder="Ex.: Maria, combinado por telefone"><span class="campo__ajuda">Só a equipe vê. A Assistente nunca conta o motivo.</span></label>
        <p class="bloqueio-form__erro" id="bq-erro" role="alert"></p></form>`,
      rodape: `<span class="espaco"></span><button type="button" class="botao" data-fechar>Cancelar</button><button type="submit" form="form-bloqueio" class="botao botao--primario" id="bq-salvar">Bloquear</button>` });
    const q = (id) => $('#' + id, m.el); let tipo = 'tudo';
    const opcoes = (de, ate, sel) => { let o = ''; for (let h = de; h <= ate; h += 0.5) o += `<option value="${h}" ${h === sel ? 'selected' : ''}>${h === 24 ? 'Meia-noite' : hhmm(h)}</option>`; return o; };
    const limites = () => { const f = q('bq-dia').value ? faixasDo(q('bq-dia').value) : []; return f.length ? [Math.min(...f.map((x) => x[0])), Math.max(...f.map((x) => x[1]))] : null; };
    const ateOpcoes = (sel) => { const l = limites(), de = Number(q('bq-de').value); q('bq-ate').innerHTML = opcoes(de + 0.5, l[1], sel > de ? sel : Math.min(de + 1, l[1])); };
    const montar = (h) => {
      const l = limites(); q('bq-erro').textContent = !q('bq-dia').value || l ? '' : 'O CT não abre neste dia.';
      q('bq-salvar').disabled = !l; q('bq-horas').hidden = !l || q('bq-inteiro').checked; if (!l) return;
      const de = Math.min(Math.max(h, l[0]), l[1] - 1); q('bq-de').innerHTML = opcoes(l[0], l[1] - 0.5, de); ateOpcoes(de + 1);
    };
    const explicar = () => { if (um) q('bq-ajuda').textContent = tipo === 'tudo' ? 'Ninguém consegue marcar neste período.' : 'Ainda cabe mais gente. Use para alguém que marcou por telefone ou quando falta um profissional.'; };
    montar(hora ?? Math.floor(horaNum(Date.now())) + 1); explicar();
    q('bq-dia').onchange = () => montar(Number(q('bq-de').value) || 0);
    q('bq-de').onchange = () => ateOpcoes(Number(q('bq-de').value) + 1);
    q('bq-inteiro').onchange = (e) => { q('bq-horas').hidden = e.target.checked; };
    if (um) q('bq-tipo').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; tipo = b.dataset.v; $$('button', q('bq-tipo')).forEach((x) => x.setAttribute('aria-pressed', x === b)); explicar(); };
    q('form-bloqueio').onsubmit = async (e) => {
      e.preventDefault();
      const d = q('bq-dia').value, todo = q('bq-inteiro').checked; if (!limites()) return;
      const momento = (h) => (h === 24 ? somaDias(d, 1) + 'T00:00:00-03:00' : `${d}T${hhmm(h)}:00-03:00`);
      const ini = momento(todo ? 0 : Number(q('bq-de').value)), fim = momento(todo ? 24 : Number(q('bq-ate').value));
      if (new Date(fim) <= Date.now()) { q('bq-erro').textContent = 'Esse horário já passou.'; return; }
      q('bq-salvar').disabled = true;
      try {
        await tentar(() => API.criarBloqueio(sb, { inicio: ini, fim, vagas: tipo === 'um' ? 1 : null, motivo: q('bq-motivo').value.trim() || null }));
        const antes = new Date(new Date(ini).getTime() - 3599000).toISOString();
        const ja = (await API.agendaEntre(sb, antes, fim).catch(() => [])).filter((a) => ['solicitado', 'agendado'].includes(a.status)).length;
        avisar('Horário bloqueado.' + (ja && tipo === 'tudo' ? ` ${plural(ja, 'Day Pass já marcado continua valendo', 'Day Passes já marcados continuam valendo')}.` : ''));
        m.fechar(); const dif = Math.round((meioDia(d) - meioDia(hoje)) / 86400000); if (dif < inicio || dif > inicio + 6) { inicio = Math.floor(dif / 7) * 7; rolou = false; } diaSel = d; desenhar();
      } catch { q('bq-salvar').disabled = false; }
    };
  }

  function abrirBloqueio(b) {
    const mesmoDia = chaveISO(b.inicio) === chaveISO(new Date(b.fim).getTime() - 1000), inteiro = mesmoDia && horaNum(b.inicio) === 0 && horaNum(b.fim) === 0;
    const m = abrirModal({ titulo: 'Horário bloqueado', classe: 'modal__caixa--pequena',
      corpo: `<div class="reserva-dados"><p><strong>${esc(fmtDia(b.inicio))}, ${chaveDia(b.inicio).slice(0, 5)}</strong><br>${inteiro ? 'Dia inteiro' : `${fmtHora(b.inicio)} às ${fmtHora(b.fim)}`} · ${b.vagas ? plural(b.vagas, 'lugar bloqueado', 'lugares bloqueados') : 'horário inteiro'}</p>${b.motivo ? `<p>${esc(b.motivo)}</p>` : ''}</div>`,
      rodape: `<span class="espaco"></span><button type="button" class="botao" data-fechar>Fechar</button><button type="button" class="botao botao--primario" data-desbloquear>Desbloquear</button>` });
    $('[data-desbloquear]', m.el).onclick = async (e) => { e.target.disabled = true; try { await tentar(() => API.apagarBloqueio(sb, b.id), 'Horário liberado'); m.fechar(); desenhar(); } catch { e.target.disabled = false; } };
  }

  async function desenhar() {
    const alvo = $('#agenda'); if (!alvo) return;
    if (filtro === 'agenda') return desenharSemana(alvo);
    if (alvo.contains(document.activeElement) && document.activeElement.matches('select')) return; // não fecha um seletor aberto
    let ags, venc;
    try { [ags, venc] = await Promise.all([API.agendamentos(sb, filtro), filtro === 'proximos' ? API.diariasVencidas(sb) : []]); } catch (e) { if (alvo.isConnected) alvo.innerHTML = vazio('alerta', 'Não foi possível carregar os agendamentos. ' + esc(e.message)); return; }
    if (!alvo.isConnected || filtro === 'agenda') return;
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
      inicio = 0; diaSel = null; rolou = false;
      barra('Agendamentos', segmentos('seg-agenda', [['agenda', 'Agenda'], ['proximos', 'Próximos'], ['passados', 'Últimos 14 dias'], ['todos', 'Todos']], filtro, 'Período'));
      $('#seg-agenda').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; filtro = b.dataset.v; soPendentes = false; rolou = false; $('#agenda').innerHTML = carregando; $$('#seg-agenda button').forEach((x) => x.setAttribute('aria-pressed', x === b)); desenhar(); };
      $('#pagina').innerHTML = `<div id="agenda">${carregando}</div>`;
      estado.timers.push(setInterval(() => { if (!document.hidden) desenhar(); }, CFG.atualizarACada));
      await desenhar();
    },
  };
})();
