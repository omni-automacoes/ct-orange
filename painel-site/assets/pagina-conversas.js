/* CT Orange House: conversas (mesma organização do WhatsApp) */
(function () {
  'use strict';
  const { API, sb, CFG, $, $$, esc, fmtHora, fmtDataHora, fmtDia, fmtLista, chaveDia, tel, nomeLead, STATUS, selo, seletorDiaria, ligarSeletoresDiaria,
    ic, avatar, dica, iDica, avisar, tentar, chave, vazio, carregando, atualizarAtencao, estado } = window.CT;

  const FILTROS = [
    ['todos', 'Tudo', ''],
    ['equipe', 'Esperando a equipe', 'Pediram um atendente ou responderam enquanto a Assistente Virtual está pausada.'],
    ['solicitado', 'Aguardando', 'Pediram o Day Pass e ainda não foram confirmados.'],
    ['agendado', 'Confirmados', 'Day Passes já confirmados pela equipe.'],
    ['em_conversa', 'Em conversa', 'Conversando com a Assistente Virtual, ainda sem pedido de Day Pass.'],
    ['compareceu', 'Compareceram', 'Já vieram usar o Day Pass.'],
    ['sem_resposta', 'Sem resposta', 'Pararam de responder, mesmo depois das mensagens de retomada.'],
    ['perdido', 'Sem interesse', 'Disseram que não têm interesse.'],
  ];
  const EMOJIS = '😀 😃 😄 😁 😅 😂 🙂 😉 😊 😍 😘 🤗 🤔 😎 🥳 😴 😕 😢 😮 😬 👍 👎 👏 🙌 🙏 🤝 💪 👋 👊 ✌️ 👌 🫶 🧡 ❤️ 🔥 ✨ 🎉 ⭐ ✅ ❌ 🏋️ 🏃 🚴 🥇 ⏰ 📅 📍 📲'.split(' ');
  const DIA = 86400000;

  // ---------------------------------------------------------------- texto das mensagens
  const limpar = (m) => (m.conteudo || '')
    .replace(/^\[áudio transcrito\]:\s*/i, '')
    .replace(/^\[imagem enviada pelo lead:\s*([\s\S]*?)\]\s*/i, '$1\n')
    .replace(/\[legenda da imagem\]:\s*/i, 'Legenda: ')
    .replace(/^\[o lead (enviou|reagiu com) ([\s\S]*)\]$/i, (_, v, r) => (v === 'enviou' ? r.replace(/^uma? /, '') : 'Reagiu com ' + r))
    .replace(/^\[([\s\S]*)\]$/, '$1').trim();
  // links clicáveis e *negrito*, _itálico_ e ~riscado~, como no WhatsApp
  const borda = '(^|[\\s(.,;:!?"\'])', fim = '(?=$|[\\s).,;:!?"\'])';
  const estilos = [['\\*', 'strong'], ['_', 'em'], ['~', 's']].map(([c, tag]) => [new RegExp(`${borda}${c}(\\S(?:[^${c}\\n]*\\S)?)${c}${fim}`, 'g'), `$1<${tag}>$2</${tag}>`]);
  const formatar = (t) => t.split(/(https?:\/\/[^\s<>]+[^\s<>.,;:!?)\]'"])/g).map((p, i) => (i % 2
    ? `<a href="${esc(p)}" target="_blank" rel="noopener noreferrer">${esc(p)}</a>`
    : estilos.reduce((s, [re, por]) => s.replace(re, por), esc(p)))).join('');

  const TIQUE1 = '<path d="M4.500 8.500 8 12l7.500-8"/>', TIQUE2 = '<path d="M1.500 8.500 5 12l7.500-8M9.500 11l1 1L18 4"/>';
  const svgT = (d, c) => `<svg class="tique ${c}" viewBox="0 0 19 16" fill="none" stroke="currentColor" stroke-width="1.600" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  function tique(m) {
    if (m.direcao !== 'saida') return '';
    const t = { enviado: [svgT(TIQUE1, ''), 'Enviada'], entregue: [svgT(TIQUE2, ''), 'Entregue'], lido: [svgT(TIQUE2, 'tique--lido'), 'Lida'], simulado: [`<span class="tique tique--sim">${ic('relogio')}</span>`, 'Simulada: não foi enviada ao WhatsApp'], erro: [`<span class="tique tique--erro">${ic('alerta')}</span>`, 'Não entregue'] }[m.status_envio];
    return t ? `<span${dica(t[1])}>${t[0]}<span class="so-leitor">${t[1]}</span></span>` : '';
  }
  // quem escreveu: a equipe fica sem marca; IA e mensagens automáticas ganham só um ícone discreto ao lado da hora
  const AUTOMATICA = { lembrete: 'Lembrete automático', followup: 'Mensagem automática de retomada', posvisita: 'Mensagem automática depois da visita' };
  function autoria(m) {
    if (m.direcao !== 'saida' || m.autor === 'humano') return '';
    const auto = m.autor !== 'ia';
    const t = auto ? AUTOMATICA[m.tipo] || 'Mensagem automática' : 'Respondido pela Assistente Virtual';
    return `<span class="msg__autor"${dica(t)}>${ic(auto ? 'relogio' : 'robo')}<span class="so-leitor">${t}</span></span>`;
  }
  const previaMidia = { audio: ['microfone', 'Áudio'], imagem: ['foto', 'Foto'] };

  function htmlMensagens(msgs) {
    let dia = '', ant = null, html = '';
    for (const m of msgs) {
      const k = chaveDia(m.created_at);
      if (k !== dia) { html += `${dia ? '</div>' : ''}<div class="dia-grupo"><div class="dia"><span>${esc(fmtDia(m.created_at))}</span></div>`; dia = k; ant = null; }
      const sai = m.direcao === 'saida', cauda = ant !== m.direcao; ant = m.direcao;
      const midia = !sai && previaMidia[m.tipo];
      const texto = limpar(m) || (midia ? '' : 'Mensagem sem texto');
      html += `<div class="msg ${sai ? 'msg--sai' : 'msg--entra'} ${cauda ? 'msg--cauda' : ''}">
        ${midia ? `<div class="msg__midia">${ic(midia[0])}${midia[1]}</div>` : ''}<div class="msg__texto ${midia ? 'msg__texto--midia' : ''}">${formatar(texto)}<span class="msg__reserva ${sai ? (m.autor === 'humano' ? 'msg__reserva--sai' : 'msg__reserva--ia') : ''}"></span></div>
        <div class="msg__meta">${autoria(m)}<time>${fmtHora(m.created_at)}</time>${tique(m)}</div>
        ${m.status_envio === 'erro' ? `<div class="msg__erro">Não entregue${/131047/.test(m.erro || '') ? ': passou das 24 horas' : ''}</div>` : ''}</div>`;
    }
    return html ? html + '</div>' : '<div class="dia"><span>Nenhuma mensagem ainda</span></div>';
  }

  // ---------------------------------------------------------------- lista
  async function carregarLeads() {
    try {
      const [leads, ultimas] = await Promise.all([API.leads(sb), API.ultimasMensagens(sb)]);
      estado.leads = leads; estado.ultimas = {};
      for (const m of ultimas) if (!estado.ultimas[m.lead_id]) estado.ultimas[m.lead_id] = m;
      desenharLista();
    } catch (e) { const l = $('#lista-leads'); if (l && !estado.leads.length) l.innerHTML = vazio('alerta', 'Não foi possível carregar as conversas. ' + esc(e.message)); }
  }
  const noFiltro = (l, f) => f === 'todos' || (f === 'equipe' ? API.esperaEquipe(l) : l.status === f);
  function desenharFiltros() {
    const cx = $('#filtros-lead'); if (!cx) return;
    const rolagem = cx.scrollLeft;
    cx.innerHTML = FILTROS.map(([f, t, d]) => { const n = f === 'todos' ? 0 : estado.leads.filter((l) => noFiltro(l, f)).length; return `<button type="button" class="filtro" aria-pressed="${estado.filtroLead === f}" data-f="${f}"${dica(d)}>${t}${n ? `<span>${n}</span>` : ''}</button>`; }).join('');
    cx.scrollLeft = rolagem;
  }
  function desenharLista() {
    const lista = $('#lista-leads'); if (!lista) return;
    desenharFiltros();
    const b = estado.busca.toLowerCase().trim(), bn = b.replace(/\D/g, '');
    const quando = (l) => new Date((estado.ultimas[l.id] || {}).created_at || l.updated_at);
    const vis = estado.leads.filter((l) => noFiltro(l, estado.filtroLead))
      .filter((l) => !b || nomeLead(l).toLowerCase().includes(b) || (l.nome_whatsapp || '').toLowerCase().includes(b) || (bn && l.telefone.includes(bn)))
      .sort((x, y) => quando(y) - quando(x));
    const rolagem = lista.scrollTop;
    lista.innerHTML = vis.length ? vis.map((l) => {
      const u = estado.ultimas[l.id], mid = u && u.direcao === 'entrada' && previaMidia[u.tipo], espera = API.esperaEquipe(l);
      return `<button type="button" class="lead ${l.id === estado.leadAtual ? 'ativo' : ''}" data-id="${esc(l.id)}">
        ${avatar(l)}
        <span class="lead__corpo">
          <span class="lead__linha"><span class="lead__nome">${esc(nomeLead(l))}</span><span class="lead__hora ${espera ? 'lead__hora--espera' : ''}">${esc(fmtLista(u ? u.created_at : l.updated_at))}</span></span>
          <span class="lead__linha"><span class="lead__previa">${u ? tique(u).replace(/ data-dica="[^"]*"/, '') : ''}${mid ? ic(mid[0]) : ''}<span>${esc(u ? (limpar(u) || (mid ? mid[1] : 'Mensagem')).replace(/\s+/g, ' ') : 'Sem mensagens')}</span></span>
          ${espera ? '<span class="lead__espera" title="Esperando a equipe"><span class="so-leitor">Esperando a equipe</span></span>' : ''}${['novo', 'em_conversa'].includes(l.status) ? '' : selo(l.status, true)}</span>
        </span></button>`;
    }).join('') : vazio('busca', b || estado.filtroLead !== 'todos' ? 'Nenhuma conversa encontrada.' : 'As conversas aparecem aqui quando alguém chamar no WhatsApp.');
    lista.scrollTop = rolagem;
  }

  // ---------------------------------------------------------------- conversa
  const chatVazio = () => `<div class="chat__inicio"><img src="assets/logo-ct.png" alt=""><p>Escolha uma conversa para ver as mensagens e responder.</p></div>`;
  function fecharConversa() {
    estado.leadAtual = null; atual = null;
    $('#app').classList.remove('chat-aberto', 'com-dados');
    $$('.lead.ativo').forEach((el) => el.classList.remove('ativo'));
    const c = $('#chat'); if (c) { c.innerHTML = chatVazio(); c.dataset.lead = ''; }
  }
  let atual = null; // conversa na tela: { lead, msgs, ags }
  let seq = 0, preso = true;

  async function abrirConversa(id, silencioso) {
    const chat = $('#chat'); if (!chat) return;
    estado.leadAtual = id;
    $('#app').classList.add('chat-aberto');
    $$('.lead').forEach((el) => el.classList.toggle('ativo', el.dataset.id === id));
    const troca = chat.dataset.lead !== id;
    if (troca && !silencioso) chat.classList.add('chat--trocando');
    const meu = ++seq;
    let lead, msgs, ags;
    try { [lead, msgs, ags] = await Promise.all([API.lead(sb, id), API.mensagens(sb, id), API.agendamentosDoLead(sb, id)]); }
    catch (e) { chat.classList.remove('chat--trocando'); if (!silencioso) avisar('Não foi possível abrir a conversa: ' + e.message, 'erro'); return; }
    if (estado.leadAtual !== id || !chat.isConnected || (silencioso && meu !== seq)) return;
    chat.classList.remove('chat--trocando');
    if (!lead) { if (!silencioso) { avisar('Conversa não encontrada.', 'erro'); location.hash = '#/conversas'; } return; }
    atual = { lead, msgs, ags };
    if (troca) montarChat(id);
    desenharTopo(); desenharCompositor(); desenharMensagens(troca || !silencioso); desenharDados();
  }
  function montarChat(id) {
    const chat = $('#chat'); chat.dataset.lead = id;
    chat.innerHTML = `<header class="chat__topo" id="chat-topo"></header>
      <div class="chat__meio"><div class="mensagens" id="mensagens" tabindex="0" aria-label="Mensagens"></div><button type="button" class="ir-fim" id="ir-fim" aria-label="Ir para a última mensagem" hidden>${ic('baixo')}<span hidden></span></button></div>
      <div class="chat__base" id="chat-base"></div>`;
    const cx = $('#mensagens');
    preso = true;
    // quem está na última mensagem continua nela quando a tela muda de tamanho (dados abertos, teclado do celular, campo crescendo)
    new ResizeObserver(() => { if (preso && cx.isConnected) cx.scrollTop = cx.scrollHeight; }).observe(cx);
    cx.onscroll = () => { if (!cx.isConnected) return; const fim = noFim(cx); preso = fim; $('#ir-fim').hidden = fim; if (fim) $('#ir-fim span').hidden = true; };
    $('#ir-fim').onclick = () => cx.scrollTo({ top: cx.scrollHeight, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  const noFim = (cx) => cx.scrollTop + cx.clientHeight >= cx.scrollHeight - 60;
  // redesenha um pedaço só quando ele mudou
  const mudou = (el, assinatura) => { if (el.dataset.ass === assinatura) return false; el.dataset.ass = assinatura; return true; };

  function desenharTopo() {
    const { lead, ags } = atual, el = $('#chat-topo');
    const ag = ags.find((a) => ['solicitado', 'agendado'].includes(a.status));
    if (!mudou(el, [lead.nome, lead.nome_whatsapp, lead.ia_ativa, ag && ag.id + ag.status + ag.data_hora].join('|'))) return;
    el.innerHTML = `<button type="button" class="botao-icone chat__voltar" id="bt-voltar" aria-label="Voltar para as conversas">${ic('voltar')}</button>
      <button type="button" class="chat__pessoa" id="bt-pessoa" aria-label="Dados de ${esc(nomeLead(lead))}">${avatar(lead)}<span><strong>${esc(nomeLead(lead))}</strong><small>${ag ? `Day Pass ${esc(fmtDataHora(ag.data_hora))}, ${ag.status === 'agendado' ? 'confirmado' : 'aguardando confirmação'}` : esc(tel(lead.telefone))}</small></span></button>
      ${chave('bt-ia', lead.ia_ativa, '<span class="chat__ia-longo">Assistente </span>IA', dica(lead.ia_ativa ? 'A Assistente Virtual está respondendo. Desligue para a equipe assumir.' : 'A Assistente Virtual está pausada nesta conversa. Ligue para ela voltar a responder.') )}
      <button type="button" class="botao-icone" id="bt-dados" aria-label="Dados do contato"${dica('Dados do contato')}>${ic('info')}</button>`;
    $('#bt-voltar').onclick = () => { location.hash = '#/conversas'; };
    $('#bt-pessoa').onclick = $('#bt-dados').onclick = () => alternarDados();
    $('#bt-ia').onchange = (e) => mudarIA(e.target.checked, e.target);
  }
  async function mudarIA(ligar, ctrl) {
    const { lead } = atual; if (ctrl) ctrl.disabled = true;
    try {
      // quando a IA volta, o pedido de atendente está resolvido
      await tentar(() => API.atualizarLead(sb, lead.id, ligar && lead.status === 'pediu_humano' ? { ia_ativa: true, status: 'em_conversa' } : { ia_ativa: ligar }), ligar ? 'Assistente ligada: ela responde a partir da próxima mensagem' : 'Assistente pausada nesta conversa');
    } catch { if (ctrl) ctrl.checked = !ligar; }
    if (ctrl) ctrl.disabled = false;
    abrirConversa(lead.id, true); carregarLeads(); atualizarAtencao();
  }

  function desenharMensagens(irAoFim) {
    const { msgs } = atual, cx = $('#mensagens');
    const ult = msgs[msgs.length - 1], antesFim = preso, antesN = +cx.dataset.n || 0;
    if (mudou(cx, msgs.map((m) => m.id + (m.status_envio || '')).join())) { cx.innerHTML = htmlMensagens(msgs); cx.dataset.n = msgs.length; }
    const descer = () => { cx.scrollTop = cx.scrollHeight; };
    if (irAoFim || antesFim) { descer(); requestAnimationFrame(descer); }
    else if (msgs.length > antesN && ult && ult.direcao === 'entrada') { const n = $('#ir-fim span'); n.hidden = false; n.textContent = msgs.length - antesN; $('#ir-fim').hidden = false; }
  }

  // ---------------------------------------------------------------- resposta da equipe
  // o WhatsApp só aceita texto livre até 24h depois da última mensagem do lead (o servidor confere de novo)
  const restante = (lead) => (lead.ultima_msg_lead_em ? new Date(lead.ultima_msg_lead_em).getTime() + DIA - Date.now() : 0);
  const prazo = (ms) => { const min = Math.max(1, Math.ceil(ms / 60000)), h = Math.floor(min / 60); return h ? `${h}h${min % 60 ? String(min % 60).padStart(2, '0') : ''}` : `${min} min`; };
  function desenharCompositor() {
    const { lead } = atual, el = $('#chat-base'), ms = restante(lead), curto = ms > 0 && ms < 3 * 3600000;
    if (mudou(el, [ms > 0, lead.ia_ativa, curto].join())) {
      const campoAntes = $('#msg-texto'), foco = campoAntes && document.activeElement === campoAntes ? [campoAntes.selectionStart, campoAntes.selectionEnd] : null;
      el.innerHTML = `${lead.ia_ativa ? '' : `<div class="tira">${ic('robo')}<span>Assistente pausada: a equipe está atendendo.</span><button type="button" class="link" id="bt-reativar">Ligar a Assistente</button></div>`}
        ${curto ? `<div class="tira tira--prazo">${ic('relogio')}<span id="msg-prazo"></span></div>` : ''}
        ${ms > 0 ? `<form class="compositor" id="form-msg">
            <button type="button" class="botao-icone" id="bt-emoji" aria-label="Emojis" aria-expanded="false">${ic('emoji')}</button>
            <textarea id="msg-texto" rows="1" maxlength="4096" aria-label="Mensagem" placeholder="Digite uma mensagem"></textarea>
            <button type="submit" class="compositor__enviar" id="bt-enviar" aria-label="Enviar"${dica(lead.ia_ativa ? 'Ao enviar, a Assistente pausa nesta conversa' : '')}>${ic('enviar')}</button>
            <div class="emojis" id="emojis" hidden>${EMOJIS.map((e) => `<button type="button" aria-label="${e}">${e}</button>`).join('')}</div>
          </form>`
        : `<div class="bloqueio">${ic('cadeado')}<p><strong>Envio bloqueado.</strong> ${lead.ultima_msg_lead_em ? `A última mensagem de ${esc(nomeLead(lead))} tem mais de 24 horas` : `${esc(nomeLead(lead))} ainda não escreveu`}, e o WhatsApp não permite escrever livremente depois disso. O campo volta quando a pessoa responder.</p></div>`}`;
      ligarCompositor(lead, foco);
    }
    const p = $('#msg-prazo'); if (p) p.textContent = `Você pode responder por mais ${prazo(ms)}. Depois disso, o WhatsApp bloqueia.`;
  }
  function ligarCompositor(lead, foco) {
    const rea = $('#bt-reativar'); if (rea) rea.onclick = () => { rea.disabled = true; mudarIA(true); };
    const form = $('#form-msg'); if (!form) return;
    const campo = $('#msg-texto'), botao = $('#bt-enviar'), painel = $('#emojis'), btEmoji = $('#bt-emoji');
    const ajustar = () => { campo.style.height = 'auto'; campo.style.height = Math.min(campo.scrollHeight, 132) + 'px'; botao.disabled = !campo.value.trim() || !!estado.enviando; };
    campo.value = estado.rascunhos[lead.id] || '';
    if (foco) { campo.focus({ preventScroll: true }); campo.setSelectionRange(foco[0], foco[1]); }
    ajustar();
    campo.oninput = () => { estado.rascunhos[lead.id] = campo.value; ajustar(); };
    // computador: Enter envia e Shift+Enter quebra a linha; no celular, Enter quebra a linha
    campo.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !matchMedia('(pointer: coarse)').matches) { e.preventDefault(); form.requestSubmit(); } };
    const abrirEmojis = (v) => { painel.hidden = !v; btEmoji.setAttribute('aria-expanded', v); };
    btEmoji.onclick = () => abrirEmojis(painel.hidden);
    painel.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; campo.setRangeText(b.textContent, campo.selectionStart, campo.selectionEnd, 'end'); campo.oninput(); if (!matchMedia('(pointer: coarse)').matches) campo.focus(); };
    form.onsubmit = async (e) => {
      e.preventDefault();
      const texto = campo.value.trim(); if (!texto || estado.enviando) return;
      abrirEmojis(false); estado.enviando = lead.id; campo.disabled = true; form.classList.add('compositor--enviando'); ajustar();
      let saiu = false;
      try { await API.enviarMensagem(sb, lead.id, texto); saiu = true; }
      catch (x) { saiu = x.codigo === 'falha_whatsapp'; avisar(x.message, 'erro'); }
      estado.enviando = null; form.classList.remove('compositor--enviando'); campo.disabled = false;
      if (saiu) { delete estado.rascunhos[lead.id]; campo.value = ''; } // já está na conversa, entregue ou marcada como não entregue
      ajustar();
      if (estado.leadAtual !== lead.id) { const c = $('#msg-texto'); if (c) c.oninput(); } // libera o botão da conversa que está aberta agora
      if (estado.leadAtual === lead.id) { await abrirConversa(lead.id); const c = $('#msg-texto'); if (c) c.focus({ preventScroll: true }); }
      carregarLeads(); atualizarAtencao();
    };
  }

  // ---------------------------------------------------------------- dados do contato
  function alternarDados(abrir = !$('#app').classList.contains('com-dados')) {
    $('#app').classList.toggle('com-dados', abrir);
    if (abrir) { desenharDados(); const f = $('#bt-fechar-dados'); if (f) f.focus({ preventScroll: true }); }
  }
  function desenharDados() {
    const el = $('#dados'); if (!el || !atual || !$('#app').classList.contains('com-dados')) return;
    const { lead, ags } = atual, ms = restante(lead);
    if (!mudou(el, [lead.id, lead.nome, lead.status, lead.ia_ativa, lead.ja_treina, prazo(ms), ms > 0, ags.map((a) => a.id + a.status + a.pessoas).join()].join('|'))) return;
    const opcoes = Object.keys(STATUS).filter((s) => !['remarcado', 'cancelado'].includes(s)).map((s) => `<option value="${s}" ${s === lead.status ? 'selected' : ''}>${STATUS[s]}</option>`).join('');
    const linha = (r, v) => `<div class="dado"><dt>${r}</dt><dd>${v}</dd></div>`;
    el.innerHTML = `<header class="dados__topo"><button type="button" class="botao-icone" id="bt-fechar-dados" aria-label="Fechar dados do contato">${ic('x')}</button><h2>Dados do contato</h2></header>
      <div class="dados__corpo">
        <div class="dados__pessoa">${avatar(lead, 'avatar--grande')}<strong>${esc(nomeLead(lead))}</strong><span>${esc(tel(lead.telefone))}</span>
          <a class="botao botao--pequeno" href="https://wa.me/${esc(lead.telefone)}" target="_blank" rel="noopener">${ic('externo')}Abrir no meu WhatsApp</a></div>
        <section><h3>Atendimento</h3>
          <label class="campo"><span class="campo__rotulo">Etapa${iDica('Muda sozinha durante o atendimento. Altere só para corrigir.')}</span><select class="campo__input" id="dado-status">${opcoes}</select></label>
          <dl>${linha('Responder pelo painel', ms > 0 ? `até ${fmtHora(Date.now() + ms)} <small>(${prazo(ms)})</small>` : 'Bloqueado, passou de 24h')}</dl></section>
        <section><h3>Day Pass</h3>${ags.length ? ags.map((a) => `<div class="dados__diaria"><span>${esc(fmtDataHora(a.data_hora))}${a.pessoas > 1 ? ` · ${a.pessoas} pessoas` : ''}</span>${seletorDiaria(a, lead.id)}</div>`).join('') : '<p class="apagado">Ainda não pediu o Day Pass.</p>'}</section>
        <section><h3>Sobre a pessoa</h3><dl>
          ${linha('Nome no WhatsApp', esc(lead.nome_whatsapp || 'Não informado'))}
          ${linha('Treino', lead.ja_treina === true ? 'Já treina' : lead.ja_treina === false ? 'Vai começar' : 'Não informado')}
          ${linha('Chegou por', lead.origem ? 'Anúncio' : 'Mensagem direta')}
          ${linha('Primeiro contato', esc(fmtDataHora(lead.primeira_msg_em || lead.created_at)))}</dl></section>
      </div>`;
    const recarregar = () => { el.dataset.ass = ''; abrirConversa(lead.id, true); carregarLeads(); atualizarAtencao(); };
    $('#bt-fechar-dados').onclick = () => alternarDados(false);
    $('#dado-status').onchange = async (e) => { try { await tentar(() => API.atualizarLead(sb, lead.id, { status: e.target.value }), 'Etapa salva'); } catch { /* aviso já exibido */ } recarregar(); };
    ligarSeletoresDiaria(el, recarregar);
  }
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || estado.paginaAtual !== 'conversas' || $('.modal')) return;
    const em = $('#emojis'); if (em && !em.hidden) { $('#bt-emoji').click(); return; }
    if ($('#app').classList.contains('com-dados')) alternarDados(false);
  });
  document.addEventListener('click', (e) => { const em = $('#emojis'); if (em && !em.hidden && !e.target.closest('#form-msg')) $('#bt-emoji').click(); });

  // ---------------------------------------------------------------- página
  window.CT.paginas.conversas = {
    async abrir(id) {
      $('#barra').innerHTML = ''; estado.leadAtual = null; atual = null; $('#app').classList.remove('com-dados');
      $('#pagina').innerHTML = `<section class="lista" aria-label="Conversas"><header class="lista__topo"><h1>Conversas</h1></header>
          <div class="lista__busca"><label class="busca">${ic('busca')}<input type="search" id="busca-lead" placeholder="Pesquisar nome ou telefone" aria-label="Pesquisar conversa" autocomplete="off"></label></div>
          <div class="filtros" id="filtros-lead"></div><div class="lista__itens" id="lista-leads">${carregando}</div></section>
        <section class="chat" id="chat" data-lead="">${chatVazio()}</section><aside class="dados" id="dados" aria-label="Dados do contato"></aside>`;
      const busca = $('#busca-lead'); busca.value = estado.busca; busca.oninput = () => { estado.busca = busca.value; desenharLista(); };
      // a roda do mouse também anda para os lados nos filtros
      $('#filtros-lead').addEventListener('wheel', (e) => { const cx = e.currentTarget; if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) || cx.scrollWidth <= cx.clientWidth) return; e.preventDefault(); cx.scrollLeft += e.deltaMode ? e.deltaY * 30 : e.deltaY; }, { passive: false });
      $('#filtros-lead').onclick = (e) => { const b = e.target.closest('[data-f]'); if (!b) return; estado.filtroLead = estado.filtroLead === b.dataset.f ? 'todos' : b.dataset.f; $('#lista-leads').scrollTop = 0; desenharLista(); };
      $('#lista-leads').onclick = (e) => { const it = e.target.closest('[data-id]'); if (it) location.hash = '#/conversas/' + it.dataset.id; };
      estado.timers.push(setInterval(() => { if (!document.hidden) carregarLeads(); }, CFG.atualizarACada),
        setInterval(() => { if (estado.leadAtual && !document.hidden && !estado.enviando) abrirConversa(estado.leadAtual, true); }, 6000));
      if (id) abrirConversa(id);
      await carregarLeads();
    },
    trocar(id) { if (id) abrirConversa(id); else fecharConversa(); },
  };
})();
