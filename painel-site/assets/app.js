/* CT Orange House — Painel de Atendimento */
(function () {
  'use strict';
  const CFG = window.CT_CONFIG;
  const API = window.CTAPI;
  const sb = window.CT_SUPABASE || supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  });

  // ---------------------------------------------------------------- utilidades
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const TZ = CFG.fuso;
  const fmt = (d, o) => (d ? new Date(d).toLocaleString('pt-BR', { timeZone: TZ, ...o }) : '—');
  const fmtHora = (d) => fmt(d, { hour: '2-digit', minute: '2-digit' });
  const fmtDataCurta = (d) => fmt(d, { day: '2-digit', month: '2-digit' });
  const fmtDataHora = (d) => fmt(d, { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace('.', '');
  const chaveDia = (d) => fmt(d, { year: 'numeric', month: '2-digit', day: '2-digit' });
  const fmtDiaLongo = (d) => {
    const hoje = chaveDia(new Date()), ontem = chaveDia(Date.now() - 86400000), amanha = chaveDia(Date.now() + 86400000), k = chaveDia(d);
    const base = fmt(d, { weekday: 'long', day: '2-digit', month: 'long' });
    return k === hoje ? 'Hoje · ' + base : k === ontem ? 'Ontem · ' + base : k === amanha ? 'Amanhã · ' + base : base;
  };
  const fmtRelativo = (d) => {
    if (!d) return '';
    const s = (Date.now() - new Date(d)) / 1000;
    if (s < 60) return 'agora';
    if (s < 3600) return Math.floor(s / 60) + ' min';
    if (chaveDia(d) === chaveDia(new Date())) return fmtHora(d);
    if (s < 6 * 86400) return fmt(d, { weekday: 'short' }).replace('.', '');
    return fmtDataCurta(d);
  };
  const tel = (t) => {
    const n = String(t || '').replace(/\D/g, '');
    const m = n.match(/^(\d{2})(\d{2})(\d{4,5})(\d{4})$/);
    return m ? `+${m[1]} (${m[2]}) ${m[3]}-${m[4]}` : '+' + n;
  };
  const nomeLead = (l) => (l && (l.nome || l.nome_whatsapp)) || (l ? tel(l.telefone) : '—');
  const iniciais = (l) => {
    const n = (l && (l.nome || l.nome_whatsapp) || '').replace(/[^\p{L}\s]/gu, '').trim();
    if (!n) return '?';
    const p = n.split(/\s+/);
    return ((p[0][0] || '') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase();
  };
  const ler = (k, padrao) => { try { const v = localStorage.getItem('ct_' + k); return v == null ? padrao : JSON.parse(v); } catch { return padrao; } };
  const gravar = (k, v) => { try { localStorage.setItem('ct_' + k, JSON.stringify(v)); } catch { /* sem armazenamento */ } };

  const STATUS = {
    novo: 'Novo', em_conversa: 'Em conversa', solicitado: 'Aguardando confirmação', agendado: 'Confirmado', compareceu: 'Compareceu', faltou: 'Faltou',
    sem_resposta: 'Sem resposta', pediu_humano: 'Pediu humano', perdido: 'Sem interesse', remarcado: 'Remarcado', cancelado: 'Cancelado',
  };
  const selo = (s) => `<span class="selo selo--${esc(s)}">${esc(STATUS[s] || s)}</span>`;

  // ---------------------------------------------------------------- ícones (traços no estilo Lucide)
  const ICONES = {
    painel: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
    conversas: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    agenda: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    base: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>',
    config: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
    usuarios: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    calendarioCheck: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M9 16l2 2 4-4"/>',
    alvo: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
    dolar: '<path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
    busca: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    voltar: '<path d="m15 18-6-6 6-6"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
    alerta: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4M12 17h.01"/>',
    whatsapp: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
    mais: '<path d="M12 5v14M5 12h14"/>',
    lixo: '<path d="M3 6h18M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
    painelDir: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M15 3v18"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    enviar: '<path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4z"/>',
    cadeado: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    robo: '<rect x="3" y="11" width="18" height="10" rx="2"/><circle cx="12" cy="5" r="2"/><path d="M12 7v4M8 16h.01M16 16h.01"/>',
  };
  const ic = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONES[n] || ''}</svg>`;

  // ---------------------------------------------------------------- dicas (tooltips)
  // data-dica="texto" em qualquer elemento mostra um balão ao passar o mouse ou focar; o ícone (i) também abre com toque
  const dica = (t) => ` data-dica="${esc(t)}"`;
  const iDica = (t) => `<button type="button" class="dica-icone" data-dica="${esc(t)}" aria-label="Ajuda: ${esc(t)}">${ic('info')}</button>`;
  function iniciarDicas() {
    const bal = document.createElement('div');
    bal.className = 'dica'; bal.setAttribute('role', 'tooltip'); bal.hidden = true;
    document.body.appendChild(bal);
    let alvo = null;
    const mostrar = (el) => {
      alvo = el; bal.textContent = el.dataset.dica; bal.hidden = false;
      const r = el.getBoundingClientRect(), w = bal.offsetWidth, h = bal.offsetHeight;
      const x = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, innerWidth - w - 8));
      let y = r.top - h - 8; const baixo = y < 8; if (baixo) y = r.bottom + 8;
      bal.style.left = x + 'px'; bal.style.top = y + 'px'; bal.classList.toggle('dica--baixo', baixo);
    };
    const esconder = () => { alvo = null; bal.hidden = true; };
    document.addEventListener('mouseover', (e) => { const el = e.target.closest('[data-dica]'); if (el && el !== alvo) mostrar(el); else if (!el && alvo) esconder(); });
    document.addEventListener('focusin', (e) => { const el = e.target.closest('[data-dica]'); if (el) mostrar(el); });
    document.addEventListener('focusout', esconder);
    document.addEventListener('click', (e) => {
      const el = e.target.closest('.dica-icone');
      if (el) { e.preventDefault(); e.stopPropagation(); if (alvo === el && !bal.hidden && e.detail) esconder(); else mostrar(el); return; }
      if (!e.target.closest('[data-dica]')) esconder();
    }, true);
    addEventListener('scroll', esconder, true); addEventListener('hashchange', esconder); addEventListener('resize', esconder);
  }

  // ---------------------------------------------------------------- avisos e modal
  function avisar(texto, tipo = 'ok') {
    const el = document.createElement('div');
    el.className = 'aviso aviso--' + tipo;
    el.innerHTML = ic(tipo === 'ok' ? 'check' : 'alerta') + `<span>${esc(texto)}</span>`;
    $('#avisos').appendChild(el);
    setTimeout(() => el.remove(), 3500);
  }
  function confirmar({ titulo, texto, botao = 'Confirmar', perigo = false }) {
    return new Promise((resolve) => {
      const m = $('#modal');
      m.innerHTML = `<div class="cartao modal__caixa" role="dialog" aria-modal="true">
        <div class="cartao__cabecalho"><h3 class="titulo-cartao">${esc(titulo)}</h3></div>
        <div class="cartao__corpo"><p>${esc(texto)}</p></div>
        <div class="cartao__rodape"><button class="botao botao--fantasma" data-r="0">Cancelar</button>
        <button class="botao ${perigo ? 'botao--perigo' : 'botao--primario'}" data-r="1">${esc(botao)}</button></div></div>`;
      m.hidden = false;
      const fim = (r) => { m.hidden = true; m.innerHTML = ''; resolve(r); };
      m.onclick = (e) => { if (e.target === m) fim(false); const b = e.target.closest('[data-r]'); if (b) fim(b.dataset.r === '1'); };
      $('[data-r="1"]', m).focus();
    });
  }
  async function tentar(fn, msgOk) {
    try { const r = await fn(); if (msgOk) avisar(msgOk); return r; }
    catch (e) { console.error(e); avisar('Não foi possível concluir: ' + e.message, 'erro'); throw e; }
  }

  // ---------------------------------------------------------------- estado
  const estado = {
    cfg: {}, periodo: ler('periodo', 7), filtroLead: 'todos', busca: '', leads: [], ultimas: {},
    leadAtual: null, filtroAgenda: 'proximos', base: [], baseAtual: null, timer: null, mostrarDetalhes: false,
    rascunhos: {}, enviando: null, timerChat: null,
  };
  const PAGINAS = [
    { id: 'visao', nome: 'Visão geral', curto: 'Início', icone: 'painel' },
    { id: 'conversas', nome: 'Conversas', curto: 'Conversas', icone: 'conversas' },
    { id: 'agenda', nome: 'Agendamentos', curto: 'Agenda', icone: 'agenda' },
    { id: 'base', nome: 'Base de conhecimento', curto: 'Base', icone: 'base' },
    { id: 'config', nome: 'Configurações', curto: 'Ajustes', icone: 'config' },
  ];

  // ---------------------------------------------------------------- login / sessão
  async function iniciar() {
    iniciarDicas();
    let sessao = null;
    try { sessao = await API.sessao(sb); } catch { /* sem sessão */ }
    if (sessao) entrarNoApp(sessao); else mostrarLogin();
  }
  function mostrarLogin() {
    $('#app').hidden = true; $('#tela-login').hidden = false;
    setTimeout(() => $('#login-email').focus(), 50);
  }
  $('#form-login').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = $('#login-email').value.trim(), senha = $('#login-senha').value;
    const erro = $('#login-erro'), bt = $('#login-botao');
    erro.textContent = '';
    if (!email || !senha) { erro.textContent = 'Preencha e-mail e senha.'; return; }
    bt.disabled = true; bt.textContent = 'Entrando…';
    const { data, error } = await API.entrar(sb, email, senha);
    bt.disabled = false; bt.textContent = 'Entrar no painel';
    if (error) { erro.textContent = 'E-mail ou senha inválidos.'; return; }
    $('#login-senha').value = '';
    entrarNoApp(data.session);
  });
  async function sair() { await API.sair(sb); location.hash = ''; location.reload(); }
  $('#botao-sair').onclick = sair; $('#botao-sair-movel').onclick = sair;

  async function entrarNoApp(sessao) {
    $('#tela-login').hidden = true; $('#app').hidden = false;
    const email = (sessao && sessao.user && sessao.user.email) || '';
    $('#usuario-email').textContent = email;
    $('#usuario-avatar').textContent = (email[0] || 'C').toUpperCase();
    montarMenus();
    await carregarConfig();
    // links dos avisos para a equipe chegam como ?lead=ID
    const leadUrl = new URLSearchParams(location.search).get('lead');
    if (leadUrl) { history.replaceState(null, '', location.pathname + '#/conversas/' + leadUrl); }
    window.addEventListener('hashchange', rotear);
    rotear();
  }
  async function carregarConfig() {
    try { estado.cfg = await API.configuracoes(sb); } catch (e) { avisar('Erro ao ler configurações', 'erro'); }
    $('#faixa-teste').hidden = estado.cfg.modo_teste === false;
  }

  // ---------------------------------------------------------------- navegação
  function montarMenus() {
    $('#menu').innerHTML = PAGINAS.map((p) => `<a class="menu__item" href="#/${p.id}" data-p="${p.id}">${ic(p.icone)}<span>${p.nome}</span>${p.id === 'conversas' ? '<span class="menu__contador" id="contador-humano" hidden></span>' : ''}</a>`).join('');
    $('#menu-movel').innerHTML = PAGINAS.map((p) => `<a href="#/${p.id}" data-p="${p.id}">${ic(p.icone)}<span>${p.curto}</span></a>`).join('');
  }
  function rotear() {
    const [, pag = 'visao', param] = (location.hash || '#/visao').split('/');
    const pagina = PAGINAS.find((p) => p.id === pag) ? pag : 'visao';
    // Dentro de Conversas, trocar de conversa não redesenha a página: a lista fica como está e só o chat muda
    if (pagina === 'conversas' && estado.paginaAtual === 'conversas' && $('#conversas')) {
      if (param) abrirConversa(param);
      else {
        estado.leadAtual = null;
        $('#conversas').classList.remove('chat-aberto');
        $$('.lead').forEach((el) => el.classList.remove('ativo'));
        $('#chat').innerHTML = CHAT_VAZIO();
        $('#chat').dataset.lead = '';
      }
      return;
    }
    estado.paginaAtual = pagina;
    $$('[data-p]').forEach((a) => a.classList.toggle('ativo', a.dataset.p === pagina));
    clearInterval(estado.timer); clearInterval(estado.timerChat);
    $('#pagina').className = 'pagina pagina--' + pagina;
    ({ visao: paginaVisao, conversas: () => paginaConversas(param), agenda: paginaAgenda, base: paginaBase, config: paginaConfig })[pagina]();
    window.scrollTo(0, 0);
  }
  const cabecalho = (titulo, acoes = '') => `<div class="cabecalho-pagina"><div><span class="sobretitulo">Painel de atendimento</span><h1 class="titulo-pagina">${titulo}</h1></div>${acoes ? `<div class="cabecalho-pagina__acoes">${acoes}</div>` : ''}</div>`;
  const desdeISO = (dias) => {
    if (dias === 1) { const k = new Date(new Date().toLocaleString('en-US', { timeZone: TZ })); return new Date(Date.now() - (k.getHours() * 3600 + k.getMinutes() * 60 + k.getSeconds()) * 1000).toISOString(); }
    return new Date(Date.now() - dias * 86400000).toISOString();
  };

  // ================================================================ VISÃO GERAL
  async function paginaVisao() {
    const per = [[1, 'Hoje'], [7, '7 dias'], [30, '30 dias'], [90, '90 dias']];
    $('#pagina').innerHTML = cabecalho('Visão geral', `<div class="segmentos" id="seg-periodo"${dica('Período usado nos números desta página.')}>${per.map(([v, t]) => `<button type="button" data-v="${v}" class="${estado.periodo === v ? 'ativo' : ''}">${t}</button>`).join('')}</div>`) +
      '<div id="visao-conteudo"><div class="carregando"></div></div>';
    $('#seg-periodo').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; estado.periodo = +b.dataset.v; gravar('periodo', estado.periodo); paginaVisao(); };
    await desenharVisao();
    estado.timer = setInterval(desenharVisao, CFG.atualizarACada);
  }
  async function desenharVisao() {
    const alvo = $('#visao-conteudo'); if (!alvo) return;
    let r, prox, at;
    try { [r, prox, at] = await Promise.all([API.resumo(sb, desdeISO(estado.periodo)), API.proximosAgendamentos(sb), API.precisamAtencao(sb)]); }
    catch (e) { alvo.innerHTML = `<div class="cartao vazio">Não foi possível carregar os dados. ${esc(e.message)}</div>`; return; }
    const { leads, ags, usos } = r;
    const conversaram = leads.filter((l) => l.status !== 'novo').length;
    const agendaram = new Set(ags.map((a) => a.lead_id)).size;
    const aguardando = ags.filter((a) => a.status === 'solicitado').length;
    const compareceram = ags.filter((a) => a.status === 'compareceu').length;
    const faltaram = ags.filter((a) => a.status === 'faltou').length;
    const taxa = leads.length ? Math.round((agendaram / leads.length) * 100) : 0;
    const tin = usos.reduce((s, u) => s + ((u.dados && u.dados.entrada) || 0), 0), tout = usos.reduce((s, u) => s + ((u.dados && u.dados.saida) || 0), 0);
    const custo = (tin / 1e6) * CFG.custoEntrada + (tout / 1e6) * CFG.custoSaida;
    const kpi = (icone, rot, val, sub, cls = '', ajuda = '') => `<div class="cartao kpi ${cls}"><div class="kpi__rotulo">${ic(icone)}${rot}${ajuda ? iDica(ajuda) : ''}</div><div class="kpi__valor">${val}</div><div class="kpi__sub">${sub || '&nbsp;'}</div></div>`;
    const funil = [['Leads', leads.length], ['Conversaram', conversaram], ['Pediram diária', agendaram], ['Compareceram', compareceram]];
    const max = Math.max(1, leads.length);
    const contHumano = $('#contador-humano');
    if (contHumano) { contHumano.hidden = !at.humanos.length; contHumano.textContent = at.humanos.length; }
    const atencao = [
      ...at.humanos.map((l) => ({ id: l.id, nome: nomeLead(l), sub: 'Pediu atendimento humano · ' + tel(l.telefone), quando: l.updated_at, tag: '<span class="selo selo--pediu_humano">Humano</span>' })),
      ...at.falhas.map((f) => ({ id: f.lead_id, nome: nomeLead(f.leads), sub: 'Mensagem não entregue · ' + tel(f.leads && f.leads.telefone), quando: f.created_at, tag: '<span class="selo selo--faltou">Falha</span>' })),
    ];
    alvo.innerHTML = `
      <div class="kpis">
        ${kpi('usuarios', 'Leads novos', leads.length, 'no período', '', 'Pessoas que mandaram a primeira mensagem no período escolhido acima.')}
        ${kpi('calendarioCheck', 'Pediram diária', agendaram, aguardando ? aguardando + ' aguardando confirmação' : 'nenhuma aguardando confirmação', 'kpi--destaque', 'Leads que passaram dia e horário para a diária. Os que estão aguardando precisam ser confirmados pela equipe na página Agendamentos.')}
        ${kpi('alvo', 'Conversão', taxa + '%', 'leads que pediram diária', '', 'Porcentagem dos leads novos do período que pediram a diária grátis.')}
        ${kpi('check', 'Compareceram', compareceram, faltaram ? faltaram + (faltaram === 1 ? ' faltou' : ' faltaram') : 'confirmados na academia', '', 'Diárias marcadas como Compareceu (pelo lead na conversa ou pela equipe na Agenda).')}
        ${kpi('dolar', 'Custo da IA', 'US$ ' + custo.toFixed(2), usos.length + ' respostas geradas', '', 'Custo estimado da inteligência artificial no período. Não inclui as tarifas da Meta pelo WhatsApp.')}
      </div>
      <div class="grade-visao">
        <section class="cartao">
          <div class="cartao__cabecalho"><h2 class="titulo-cartao">Próximos agendamentos${iDica('Diárias dos próximos dias, aguardando confirmação ou já confirmadas.')}</h2><a class="link-acao" href="#/agenda">Ver agenda</a></div>
          ${prox.length ? `<ul class="lista">${prox.map((a) => `<li class="lista__item">
              <div class="data-chip"><div class="data-chip__dia">${fmt(a.data_hora, { day: '2-digit' })}</div><div class="data-chip__mes">${fmt(a.data_hora, { month: 'short' }).replace('.', '')}</div></div>
              <div class="lista__corpo"><div class="lista__titulo">${esc(nomeLead(a.leads))}</div><div class="lista__sub">${esc(fmt(a.data_hora, { weekday: 'long' }))} às ${fmtHora(a.data_hora)} · ${esc(tel(a.leads && a.leads.telefone))}</div></div>
              ${selo(a.status)}<a class="link-acao" href="#/conversas/${a.lead_id}">Conversa</a></li>`).join('')}</ul>` : `<div class="vazio">${ic('agenda')}Nenhuma diária agendada nos próximos dias.</div>`}
        </section>
        <section class="cartao">
          <div class="cartao__cabecalho"><h2 class="titulo-cartao">Precisam de atenção${iDica('Leads que pediram para falar com uma pessoa e mensagens que não foram entregues nos últimos 3 dias.')}</h2><span class="texto-fraco">${atencao.length} ${atencao.length === 1 ? 'item' : 'itens'}</span></div>
          ${atencao.length ? `<ul class="lista">${atencao.slice(0, 6).map((x) => `<li class="lista__item">
              <div class="lista__corpo"><div class="lista__titulo">${esc(x.nome)}</div><div class="lista__sub">${esc(x.sub)}</div></div>
              ${x.tag}<a class="link-acao" href="#/conversas/${x.id}">Abrir</a></li>`).join('')}</ul>${atencao.length > 6 ? `<div class="cartao__rodape" style="justify-content:center"><a class="link-acao" href="#/conversas" data-filtro="pediu_humano">Ver todos (${atencao.length})</a></div>` : ''}` : `<div class="vazio">${ic('check')}Tudo em dia: ninguém aguardando atendimento humano.</div>`}
        </section>
        <section class="cartao cartao--largo">
          <div class="cartao__cabecalho"><h2 class="titulo-cartao">Funil do período${iDica('Quantos leads chegaram em cada etapa, da primeira mensagem até a visita.')}</h2><span class="texto-fraco">da primeira mensagem até a visita</span></div>
          <div class="cartao__corpo"><div class="funil">${funil.map(([n, v]) => `<div class="funil__linha" data-n="${esc(n)}">
              <span class="funil__nome">${n}</span><div class="funil__barra"><div class="funil__preenchimento" style="width:${Math.round((v / max) * 100)}%"></div></div>
              <span class="funil__valor">${v}<small>${Math.round((v / max) * 100)}%</small></span></div>`).join('')}</div></div>
        </section>
      </div>`;
    $$('[data-filtro]', alvo).forEach((a) => (a.onclick = () => { estado.filtroLead = a.dataset.filtro; }));
  }

  // ================================================================ CONVERSAS
  const DICAS_FILTRO = {
    todos: 'Todas as conversas.', em_conversa: 'A Assistente Virtual está conversando e ainda não há pedido de diária.',
    solicitado: 'Pediram a diária e aguardam a confirmação da equipe.', agendado: 'Diárias já confirmadas pela equipe.',
    pediu_humano: 'Pediram para falar com uma pessoa: a equipe precisa entrar em contato.', compareceu: 'Já vieram fazer a diária.',
    sem_resposta: 'Pararam de responder mesmo depois dos follow-ups automáticos.', perdido: 'Disseram que não têm interesse.',
  };
  const FILTROS = [['todos', 'Todos'], ['em_conversa', 'Em conversa'], ['solicitado', 'Aguardando'], ['agendado', 'Confirmados'], ['pediu_humano', 'Humano'], ['compareceu', 'Compareceram'], ['sem_resposta', 'Sem resposta'], ['perdido', 'Sem interesse']];
  const CHAT_VAZIO = () => `<div class="chat__vazio"><div>${ic('conversas')}<p>Selecione uma conversa para ver as mensagens.</p></div></div>`;
  async function paginaConversas(leadId) {
    $('#pagina').innerHTML = `
      <div class="conversas ${leadId ? 'chat-aberto' : ''}" id="conversas">
        <section class="cartao painel lista-painel">
          <div class="painel__topo">
            <div class="campo-busca">${ic('busca')}<input class="campo__input" id="busca-lead" placeholder="Buscar por nome ou telefone" value="${esc(estado.busca)}" autocomplete="off"></div>
            <div class="filtros" id="filtros-lead"></div>
          </div>
          <div class="lista-leads" id="lista-leads"><div class="carregando"></div></div>
        </section>
        <section class="cartao painel chat" id="chat">${CHAT_VAZIO()}</section>
        <div class="gaveta__fundo" id="gaveta-fundo"></div>
        <aside class="cartao painel detalhes" id="detalhes" aria-label="Dados do lead"></aside>
      </div>`;
    estado.mostrarDetalhes = false;
    $('#busca-lead').oninput = (e) => { estado.busca = e.target.value; desenharLista(); };
    $('#gaveta-fundo').onclick = () => alternarDetalhes(false);
    ajustarAlturaConversas();
    await carregarLeads();
    if (leadId) abrirConversa(leadId);
    estado.timer = setInterval(async () => { await carregarLeads(); if (estado.leadAtual) abrirConversa(estado.leadAtual, true); }, CFG.atualizarACada);
    estado.timerChat = setInterval(() => { if (estado.leadAtual && !document.hidden && !estado.enviando) abrirConversa(estado.leadAtual, true); }, 6000);
  }
  async function carregarLeads() {
    try {
      const [leads, ultimas] = await Promise.all([API.leads(sb), API.ultimasMensagens(sb)]);
      estado.leads = leads; estado.ultimas = {};
      for (const m of ultimas) if (!estado.ultimas[m.lead_id]) estado.ultimas[m.lead_id] = m;
      desenharLista();
    } catch (e) { const l = $('#lista-leads'); if (l) l.innerHTML = `<div class="vazio">Erro ao carregar: ${esc(e.message)}</div>`; }
  }
  function desenharLista() {
    const lista = $('#lista-leads'); if (!lista) return;
    const cont = (f) => (f === 'todos' ? estado.leads.length : estado.leads.filter((l) => l.status === f).length);
    $('#filtros-lead').innerHTML = FILTROS.map(([f, t]) => `<button type="button" class="filtro ${estado.filtroLead === f ? 'ativo' : ''}" data-f="${f}"${dica(DICAS_FILTRO[f] || t)}>${t}<span class="filtro__n">${cont(f)}</span></button>`).join('');
    $('#filtros-lead').onclick = (e) => { const b = e.target.closest('[data-f]'); if (!b) return; estado.filtroLead = b.dataset.f; desenharLista(); };
    const b = estado.busca.toLowerCase().trim(), bn = b.replace(/\D/g, '');
    const vis = estado.leads
      .filter((l) => estado.filtroLead === 'todos' || l.status === estado.filtroLead)
      .filter((l) => !b || nomeLead(l).toLowerCase().includes(b) || (bn && l.telefone.includes(bn)))
      .sort((x, y) => new Date((estado.ultimas[y.id] || {}).created_at || y.updated_at) - new Date((estado.ultimas[x.id] || {}).created_at || x.updated_at));
    lista.innerHTML = vis.length ? vis.map((l) => {
      const u = estado.ultimas[l.id];
      const previa = u ? (u.direcao === 'saida' ? (u.autor === 'humano' ? 'Equipe: ' : 'IA: ') : '') + (u.conteudo || '[mídia]') : 'Sem mensagens';
      return `<button type="button" class="lead ${l.id === estado.leadAtual ? 'ativo' : ''}" data-id="${l.id}">
        <span class="avatar ${l.status === 'agendado' ? 'avatar--laranja' : ''}">${esc(iniciais(l))}</span>
        <span class="lead__corpo">
          <span class="lead__linha"><span class="lead__nome">${esc(nomeLead(l))}</span><span class="lead__hora">${esc(fmtRelativo(u ? u.created_at : l.updated_at))}</span></span>
          <span class="lead__previa" style="display:block">${esc(previa)}</span>
          <span class="lead__selos">${selo(l.status)}${l.ia_ativa ? '' : '<span class="etiqueta etiqueta--aviso">IA pausada</span>'}</span>
        </span></button>`;
    }).join('') : `<div class="vazio">${ic('busca')}Nenhum lead encontrado.</div>`;
    lista.onclick = (e) => { const it = e.target.closest('[data-id]'); if (it) location.hash = '#/conversas/' + it.dataset.id; };
  }
  async function abrirConversa(id, silencioso) {
    if (!$('#conversas')) return;
    estado.leadAtual = id;
    $('#conversas').classList.add('chat-aberto');
    $$('.lead').forEach((el) => el.classList.toggle('ativo', el.dataset.id === id));
    // ao trocar de conversa, o chat atual fica levemente apagado só até a nova chegar (sem tela de carregando)
    const trocando = !silencioso && $('#chat').dataset.lead !== id;
    if (trocando) $('#chat').classList.add('chat--trocando');
    const seq = estado.seqChat = (estado.seqChat || 0) + 1;
    let lead, msgs, ags;
    try { [lead, msgs, ags] = await Promise.all([API.lead(sb, id), API.mensagens(sb, id), API.agendamentosDoLead(sb, id)]); }
    catch (e) { $('#chat') && $('#chat').classList.remove('chat--trocando'); if (!silencioso) avisar('Erro ao abrir conversa: ' + e.message, 'erro'); return; }
    if (silencioso && seq !== estado.seqChat) return; // já houve uma atualização mais nova
    if (!lead || estado.leadAtual !== id || !$('#chat')) return; // saiu da página ou trocou de conversa enquanto carregava
    $('#chat').classList.remove('chat--trocando');
    $('#chat').dataset.lead = id;
    const caixa = $('#mensagens');
    const assinatura = msgs.length + '|' + lead.status + '|' + lead.ia_ativa + '|' + ags.map((a) => a.status).join() + '|' + (msgs.length ? msgs[msgs.length - 1].id : '') + '|' + (restanteJanela(lead) > 0);
    if (silencioso && caixa && caixa.dataset.assinatura === assinatura) { atualizarPrazo(lead); return; }
    const noFim = !caixa || caixa.scrollTop + caixa.clientHeight >= caixa.scrollHeight - 40;
    const tags = { lembrete: 'Lembrete automático', followup: 'Follow-up automático', posvisita: 'Pós-visita automático' };
    let dia = '', html = '';
    for (const m of msgs) {
      const k = chaveDia(m.created_at);
      if (k !== dia) { html += `<div class="separador-dia">${esc(fmtDiaLongo(m.created_at))}</div>`; dia = k; }
      const ent = m.direcao === 'entrada';
      const tag = ent ? ({ audio: 'Áudio transcrito', imagem: 'Imagem', figurinha: 'Figurinha', video: 'Vídeo', documento: 'Documento', localizacao: 'Localização', reacao: 'Reação' }[m.tipo] || '')
        : (tags[m.tipo] || ({ ia: 'Assistente Virtual', humano: 'Equipe' }[m.autor] || 'Sistema'));
      const texto = (m.conteudo || '[sem conteúdo]')
        .replace(/^\[áudio transcrito\]:\s*/i, '')
        .replace(/^\[imagem enviada pelo lead:\s*([\s\S]*?)\]\s*/i, '$1\n')
        .replace(/\[legenda da imagem\]:\s*/i, 'Legenda: ')
        .trim();
      const meta = ent ? '' : (m.status_envio === 'erro' ? '<span class="erro">não entregue</span>' : m.status_envio === 'simulado' ? '<span>simulado</span>' : '');
      html += `<div class="bolha ${ent ? 'bolha--lead' : 'bolha--ia'} ${ent || m.autor === 'ia' ? '' : m.autor === 'humano' ? 'bolha--humano' : 'bolha--sistema'}">${tag ? `<span class="bolha__tag">${esc(tag)}</span>` : ''}${esc(texto)}<div class="bolha__meta">${meta}<span>${fmtHora(m.created_at)}</span></div></div>`;
    }
    const agAtivo = ags.find((a) => ['solicitado', 'agendado'].includes(a.status));
    // guarda o que a equipe estava digitando, para uma mensagem nova não apagar
    const campoAntes = $('#msg-texto');
    const foco = campoAntes && document.activeElement === campoAntes ? [campoAntes.selectionStart, campoAntes.selectionEnd] : null;
    $('#chat').innerHTML = `
      <div class="chat__topo">
        <button class="botao botao--fantasma botao--icone chat__voltar" type="button" id="bt-voltar" aria-label="Voltar">${ic('voltar')}</button>
        <span class="avatar ${lead.status === 'agendado' ? 'avatar--laranja' : ''}">${esc(iniciais(lead))}</span>
        <div class="chat__ident"><div class="chat__nome">${esc(nomeLead(lead))}</div>
          <div class="chat__info">${esc(tel(lead.telefone))}${agAtivo ? (agAtivo.status === 'agendado' ? ' · diária ' : ' · pediu ') + esc(fmtDataHora(agAtivo.data_hora)) : ''}</div></div>
        ${selo(lead.status)}
        <a class="botao botao--fantasma botao--icone" href="https://wa.me/${esc(lead.telefone)}" target="_blank" rel="noopener" aria-label="Abrir no WhatsApp"${dica('Abrir esta conversa no seu WhatsApp para falar direto com o lead.')}>${ic('whatsapp')}</a>
        <button class="botao botao--fantasma botao--pequeno chat__detalhes" type="button" id="bt-detalhes" aria-label="Dados do lead" aria-expanded="${estado.mostrarDetalhes}"${dica('Ver os dados do lead, mudar o status e pausar ou reativar a Assistente Virtual.')}>${ic('painelDir')}<span>Dados do lead</span></button>
      </div>
      <div class="mensagens" id="mensagens" data-assinatura="${esc(assinatura)}">${html || '<div class="vazio">Sem mensagens.</div>'}</div>
      <div class="compositor" id="compositor">${htmlCompositor(lead)}</div>`;
    // sempre abre na última mensagem (como no WhatsApp); na atualização automática só desce se já estava no fim
    const cx = $('#mensagens'); const descer = () => { cx.scrollTop = cx.scrollHeight; };
    if (!silencioso || noFim) { descer(); requestAnimationFrame(descer); }
    $('#bt-voltar').onclick = () => { estado.leadAtual = null; location.hash = '#/conversas'; };
    $('#bt-detalhes').onclick = () => alternarDetalhes(!estado.mostrarDetalhes);
    ligarCompositor(lead, foco);
    desenharDetalhes(lead, ags);
  }
  // ---------- resposta da equipe ----------
  // o WhatsApp só aceita texto livre até 24h depois da última mensagem do lead
  const restanteJanela = (lead) => (lead.ultima_msg_lead_em ? new Date(lead.ultima_msg_lead_em).getTime() + 86400000 - Date.now() : 0);
  const textoPrazo = (ms) => { const min = Math.max(1, Math.ceil(ms / 60000)), h = Math.floor(min / 60); return h ? h + 'h' + (min % 60 ? String(min % 60).padStart(2, '0') : '') : min + ' min'; };
  function htmlCompositor(lead) {
    const ms = restanteJanela(lead), nome = esc(nomeLead(lead));
    const ia = lead.ia_ativa
      ? `<span class="compositor__ia">${ic('robo')}<span>${ms > 0 ? 'A Assistente Virtual está atendendo. Se você enviar uma mensagem, ela pausa nesta conversa.' : 'A Assistente Virtual atende quando o lead escrever.'}</span></span>`
      : `<span class="compositor__ia compositor__ia--pausada">${ic('robo')}<span>IA pausada: a equipe está atendendo.</span><button class="link-acao" type="button" id="bt-reativar-ia"${dica('A Assistente Virtual volta a responder este lead a partir da próxima mensagem dele.')}>Reativar IA</button></span>`;
    if (ms <= 0) {
      return `<div class="compositor__bloqueio" role="status">${ic('cadeado')}<div><strong>Envio bloqueado pelo WhatsApp</strong><span>${lead.ultima_msg_lead_em ? 'Já passaram 24 horas da última mensagem de ' + nome + '.' : nome + ' ainda não enviou mensagem.'} Agora só modelos aprovados podem ser enviados. O campo libera assim que o lead responder.</span></div></div>
        <div class="compositor__linha">${ia}</div>`;
    }
    return `<form class="compositor__form" id="form-msg">
        <textarea class="campo__area compositor__texto" id="msg-texto" rows="1" maxlength="4096" placeholder="Escreva para ${nome}" aria-label="Mensagem para ${nome}"></textarea>
        <button class="botao botao--primario compositor__enviar" type="submit" id="bt-enviar" aria-label="Enviar mensagem">${ic('enviar')}<span>Enviar</span></button>
      </form>
      <div class="compositor__linha">${ia}<span class="compositor__prazo ${ms < 7200000 ? 'compositor__prazo--curto' : ''}" id="msg-prazo"${dica('O WhatsApp permite texto livre até 24 horas depois da última mensagem do lead. Se ele escrever de novo, o prazo recomeça.')}>Pode responder por mais ${textoPrazo(ms)}</span></div>`;
  }
  function atualizarPrazo(lead) {
    const p = $('#msg-prazo'); if (!p) return;
    const ms = restanteJanela(lead);
    p.textContent = 'Pode responder por mais ' + textoPrazo(ms); p.classList.toggle('compositor__prazo--curto', ms < 7200000);
  }
  function ligarCompositor(lead, foco) {
    const reativar = $('#bt-reativar-ia');
    if (reativar) reativar.onclick = async () => {
      reativar.disabled = true;
      try { await tentar(() => API.atualizarLead(sb, lead.id, { ia_ativa: true }), 'Assistente reativada para este lead'); await abrirConversa(lead.id); carregarLeads(); }
      catch { reativar.disabled = false; }
    };
    const form = $('#form-msg'); if (!form) return;
    const campo = $('#msg-texto'), botao = $('#bt-enviar');
    const ajustar = () => { campo.style.height = 'auto'; campo.style.height = Math.min(campo.scrollHeight + 2, 140) + 'px'; botao.disabled = !campo.value.trim() || estado.enviando === lead.id; };
    campo.value = estado.rascunhos[lead.id] || '';
    campo.disabled = estado.enviando === lead.id;
    if (foco) { campo.focus({ preventScroll: true }); campo.setSelectionRange(foco[0], foco[1]); }
    ajustar();
    campo.oninput = () => { estado.rascunhos[lead.id] = campo.value; ajustar(); };
    // computador: Enter envia e Shift+Enter quebra linha; no celular, Enter quebra linha
    campo.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !matchMedia('(pointer: coarse)').matches) { e.preventDefault(); form.requestSubmit(); } };
    form.onsubmit = async (e) => {
      e.preventDefault();
      const texto = campo.value.trim();
      if (!texto || estado.enviando) return;
      estado.enviando = lead.id; campo.disabled = true; ajustar(); botao.querySelector('span').textContent = 'Enviando';
      let enviada = false;
      try { await API.enviarMensagem(sb, lead.id, texto); enviada = true; }
      catch (erro) { if (erro.codigo === 'falha_whatsapp') enviada = true; avisar(erro.message, 'erro'); }
      estado.enviando = null; campo.disabled = false; botao.querySelector('span').textContent = 'Enviar'; ajustar();
      if (enviada) delete estado.rascunhos[lead.id]; // registrada na conversa (entregue ou marcada como não entregue)
      if (estado.leadAtual === lead.id) { await abrirConversa(lead.id); const c = $('#msg-texto'); if (c) c.focus({ preventScroll: true }); }
      carregarLeads();
    };
  }

  function alternarDetalhes(abrir) {
    estado.mostrarDetalhes = abrir;
    const c = $('#conversas'); if (!c) return;
    c.classList.toggle('mostrar-detalhes', abrir);
    const b = $('#bt-detalhes'); if (b) b.setAttribute('aria-expanded', abrir);
    if (abrir) setTimeout(() => { const f = $('#bt-fechar-det'); if (f && estado.mostrarDetalhes) f.focus({ preventScroll: true }); }, 240);
  }
  // a área de conversas ocupa exatamente a altura da tela: a lista e o chat rolam por dentro
  function ajustarAlturaConversas() {
    const c = $('#conversas'); if (!c) return;
    const rodape = window.innerWidth <= 860 ? 84 : 24;
    c.style.height = Math.max(420, window.innerHeight - c.getBoundingClientRect().top - window.scrollY - rodape) + 'px';
  }
  addEventListener('resize', ajustarAlturaConversas);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && estado.mostrarDetalhes) alternarDetalhes(false); });
  function desenharDetalhes(lead, ags) {
    const treino = lead.ja_treina === true ? 'Já treina' : lead.ja_treina === false ? 'Vai começar' : 'Não informado';
    const opcoes = Object.keys(STATUS).filter((s) => !['remarcado', 'cancelado'].includes(s)).map((s) => `<option value="${s}" ${s === lead.status ? 'selected' : ''}>${STATUS[s]}</option>`).join('');
    $('#detalhes').innerHTML = `
      <div class="detalhes__bloco">
        <div style="display:flex;justify-content:space-between;align-items:center"><h3 class="titulo-cartao">Dados do lead</h3>
        <button class="botao botao--fantasma botao--icone botao--pequeno" type="button" id="bt-fechar-det" aria-label="Fechar detalhes" style="width:34px">${ic('x')}</button></div>
        <label class="campo"><span class="campo__rotulo">Status${iDica('Etapa do lead no atendimento. Normalmente muda sozinho; altere só se precisar corrigir.')}</span><select class="campo__select" id="det-status">${opcoes}</select></label>
        <label class="chave"${dica('Desligue para a Assistente Virtual parar de responder este lead (por exemplo, quando a equipe assumir a conversa). Ligue de novo para ela voltar.')}><input type="checkbox" id="det-ia" ${lead.ia_ativa ? 'checked' : ''}><span class="chave__trilho"></span><span class="chave__texto">Assistente Virtual ativa</span></label>
      </div>
      <div class="detalhes__bloco">
        <div class="dado"><span class="dado__rotulo">Nome</span><span class="dado__valor">${esc(lead.nome || '—')}</span></div>
        <div class="dado"><span class="dado__rotulo">Perfil WhatsApp</span><span class="dado__valor">${esc(lead.nome_whatsapp || '—')}</span></div>
        <div class="dado"><span class="dado__rotulo">Telefone</span><span class="dado__valor">${esc(tel(lead.telefone))}</span></div>
        <div class="dado"><span class="dado__rotulo">Treino</span><span class="dado__valor">${treino}</span></div>
        <div class="dado"><span class="dado__rotulo">Origem</span><span class="dado__valor">${lead.origem ? 'Anúncio Meta' : 'Direto'}</span></div>
        <div class="dado"><span class="dado__rotulo">1º contato</span><span class="dado__valor">${esc(fmtDataHora(lead.primeira_msg_em || lead.created_at))}</span></div>
      </div>
      <div class="detalhes__bloco">
        <h3 class="titulo-cartao">Diárias${iDica('Histórico de pedidos de diária deste lead. Para confirmar ou mudar o status, use a página Agendamentos.')}</h3>
        ${ags.length ? `<div class="historico-ag">${ags.map((a) => `<div class="historico-ag__item"><span>${esc(fmtDataHora(a.data_hora))}</span>${selo(a.status)}</div>`).join('')}</div>` : '<span class="texto-fraco">Nenhuma diária agendada.</span>'}
      </div>`;
    $('#bt-fechar-det').onclick = () => alternarDetalhes(false);
    $('#det-status').onchange = (e) => tentar(() => API.atualizarLead(sb, lead.id, { status: e.target.value }), 'Status atualizado').then(carregarLeads);
    $('#det-ia').onchange = (e) => tentar(() => API.atualizarLead(sb, lead.id, { ia_ativa: e.target.checked }), e.target.checked ? 'Assistente reativada para este lead' : 'Assistente pausada para este lead').then(() => abrirConversa(lead.id));
  }

  // ================================================================ AGENDAMENTOS
  const DICA_STATUS_AG = {
    solicitado: 'Aguardando confirmação: o lead pediu este horário. Depois de combinar com ele, mude para Confirmado.',
    agendado: 'Confirmado pela equipe: o lead recebe lembrete antes da diária e mensagem depois.',
    compareceu: 'O lead veio fazer a diária.', faltou: 'O lead não veio. A Assistente Virtual oferece remarcar se ele responder.',
    cancelado: 'Diária cancelada.', remarcado: 'Este horário foi trocado por outro.',
  };
  async function paginaAgenda() {
    const f = [['proximos', 'Próximos'], ['passados', 'Últimos 14 dias'], ['todos', 'Todos']];
    $('#pagina').innerHTML = cabecalho('Agendamentos', `<div class="segmentos" id="seg-agenda"${dica('Próximos: de hoje em diante. Últimos 14 dias: diárias que já passaram. Todos: tudo.')}>${f.map(([v, t]) => `<button type="button" data-v="${v}" class="${estado.filtroAgenda === v ? 'ativo' : ''}">${t}</button>`).join('')}</div>`) + '<div id="agenda-conteudo"><div class="carregando"></div></div>';
    $('#seg-agenda').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; estado.filtroAgenda = b.dataset.v; paginaAgenda(); };
    await desenharAgenda();
    estado.timer = setInterval(desenharAgenda, CFG.atualizarACada * 2);
  }
  async function desenharAgenda() {
    const alvo = $('#agenda-conteudo'); if (!alvo) return;
    let ags;
    try { ags = await API.agendamentos(sb, estado.filtroAgenda); } catch (e) { alvo.innerHTML = `<div class="cartao vazio">Erro: ${esc(e.message)}</div>`; return; }
    if (!ags.length) { alvo.innerHTML = `<div class="cartao vazio">${ic('agenda')}Nenhum agendamento ${estado.filtroAgenda === 'proximos' ? 'futuro' : 'neste período'}.</div>`; return; }
    const grupos = [];
    for (const a of ags) { const k = chaveDia(a.data_hora); let g = grupos.find((x) => x.k === k); if (!g) grupos.push(g = { k, d: a.data_hora, itens: [] }); g.itens.push(a); }
    const st = ['solicitado', 'agendado', 'compareceu', 'faltou', 'cancelado', 'remarcado'];
    const pendentes = ags.filter((a) => a.status === 'solicitado').length;
    alvo.innerHTML = `<p class="texto-suave" style="margin:-8px 0 20px;max-width:760px">${pendentes ? `<strong class="texto-aviso">${pendentes} ${pendentes === 1 ? 'diária aguardando' : 'diárias aguardando'} confirmação.</strong> ` : ''}A Assistente Virtual anota o dia e horário de preferência do lead. Depois de combinar com ele, mude o status de <strong>Aguardando confirmação</strong> para <strong>Confirmado</strong>: só diárias confirmadas recebem lembrete e mensagem de pós-visita.</p>` + grupos.map((g) => `<div class="grupo-dia">
      <div class="grupo-dia__titulo"><h3>${esc(fmtDiaLongo(g.d))}</h3><span class="linha"></span><span class="texto-fraco">${g.itens.length} ${g.itens.length === 1 ? 'diária' : 'diárias'}</span></div>
      <div class="cartao">${g.itens.map((a) => `<div class="agenda-item">
        <span class="agenda-item__hora">${fmtHora(a.data_hora)}</span>
        <div style="min-width:0"><div class="agenda-item__nome"><a href="#/conversas/${a.lead_id}" style="color:inherit;text-decoration:none">${esc(nomeLead(a.leads))}</a></div><a class="link-acao" href="#/conversas/${a.lead_id}">Ver conversa</a></div>
        <span class="agenda-item__tel">${esc(tel(a.leads && a.leads.telefone))}</span>
        <span class="agenda-item__treino">${a.leads && a.leads.ja_treina === true ? '<span class="etiqueta">Já treina</span>' : a.leads && a.leads.ja_treina === false ? '<span class="etiqueta etiqueta--laranja">Iniciante</span>' : ''}</span>
        <select class="campo__select agenda-item__status ${a.status === 'solicitado' ? 'agenda-item__status--pendente' : ''}" data-ag="${a.id}" data-lead="${a.lead_id}" aria-label="Status do agendamento"${dica(DICA_STATUS_AG[a.status] || 'Status desta diária.')}>${st.map((s) => `<option value="${s}" ${s === a.status ? 'selected' : ''}>${STATUS[s]}</option>`).join('')}</select>
      </div>`).join('')}</div></div>`).join('');
    $$('[data-ag]', alvo).forEach((s) => (s.onchange = async () => {
      await tentar(async () => {
        await API.atualizarAgendamento(sb, s.dataset.ag, s.value);
        if (['solicitado', 'agendado', 'compareceu', 'faltou'].includes(s.value)) await API.atualizarLead(sb, s.dataset.lead, { status: s.value });
      }, s.value === 'agendado' ? 'Diária confirmada' : 'Agendamento atualizado');
      desenharAgenda();
    }));
  }

  // ================================================================ BASE DE CONHECIMENTO
  // Categorias fixas (na ordem em que aparecem na lista e são lidas pela Assistente Virtual)
  const CATEGORIAS = [
    ['Academia', 'Estrutura, endereço, diferenciais e modalidades.'],
    ['Planos e preços', 'Valores, planos e formas de pagamento.'],
    ['Diária grátis', 'Regras da diária: o que levar, quem pode usar, duração.'],
    ['Horários', 'Horários especiais, feriados e horários das aulas.'],
    ['Atendimento', 'Contato da recepção e quando passar para uma pessoa.'],
    ['Perguntas frequentes', 'Dúvidas comuns que não se encaixam nas outras categorias.'],
  ];
  const NOMES_CAT = CATEGORIAS.map((c) => c[0]);
  const posCat = (c) => { const i = NOMES_CAT.indexOf(c); return i < 0 ? 99 : i; };
  async function paginaBase() {
    $('#pagina').innerHTML = cabecalho('Base de conhecimento', `<button class="botao botao--primario" type="button" id="bt-novo-kb"${dica('Cria uma informação nova, desativada até você salvar como ativa.')}>${ic('mais')}Nova informação</button>`) +
      `<p class="texto-suave" style="margin:-8px 0 20px;max-width:760px">Tudo o que estiver aqui e marcado como ativo é lido pela Assistente Virtual em cada conversa. As alterações valem imediatamente.</p>
      <div class="base"><section class="cartao base__lista"><div class="painel__topo"><div class="campo-busca">${ic('busca')}<input class="campo__input" id="busca-kb" placeholder="Buscar na base"></div></div><div class="base__itens" id="kb-itens"><div class="carregando"></div></div></section>
      <section class="cartao" id="kb-editor"><div class="vazio">${ic('base')}Selecione uma informação para editar.</div></section></div>`;
    $('#bt-novo-kb').onclick = async () => {
      const novo = await tentar(() => API.criarItemBase(sb, { categoria: 'Perguntas frequentes', titulo: 'Nova informação', conteudo: 'Escreva aqui a informação.', ordem: proximaOrdem('Perguntas frequentes'), ativo: false }), 'Informação criada (inativa até você salvar como ativa)');
      estado.baseAtual = novo.id; await carregarBase();
    };
    $('#busca-kb').oninput = desenharListaBase;
    await carregarBase();
  }
  const proximaOrdem = (cat) => Math.max(0, ...estado.base.filter((k) => k.categoria === cat).map((k) => k.ordem || 0)) + 1;
  async function carregarBase() {
    try { estado.base = await API.base(sb); } catch (e) { $('#kb-itens').innerHTML = `<div class="vazio">Erro: ${esc(e.message)}</div>`; return; }
    if (!estado.baseAtual && estado.base.length && window.innerWidth > 1100) estado.baseAtual = estado.base[0].id;
    desenharListaBase(); desenharEditorBase();
  }
  function desenharListaBase() {
    const b = ($('#busca-kb') || {}).value?.toLowerCase().trim() || '';
    const itens = estado.base.filter((k) => !b || (k.titulo + ' ' + k.conteudo + ' ' + k.categoria).toLowerCase().includes(b));
    const cats = [...new Set(itens.map((k) => k.categoria))].sort((a, b) => posCat(a) - posCat(b));
    $('#kb-itens').innerHTML = cats.length ? cats.map((c) => `<div class="base__grupo">${esc(c)}</div>` + itens.filter((k) => k.categoria === c).map((k) => `<button type="button" class="base__item ${k.id === estado.baseAtual ? 'ativo' : ''} ${k.ativo ? '' : 'inativo'}" data-id="${k.id}"><span>${esc(k.titulo)}</span>${/\[EXEMPLO\]/i.test(k.conteudo) ? '<span class="etiqueta etiqueta--aviso">Exemplo</span>' : ''}</button>`).join('')).join('') : '<div class="vazio">Nada encontrado.</div>';
    $('#kb-itens').onclick = (e) => { const it = e.target.closest('[data-id]'); if (!it) return; estado.baseAtual = +it.dataset.id; desenharListaBase(); desenharEditorBase(); if (window.innerWidth <= 1100) $('#kb-editor').scrollIntoView({ behavior: 'smooth' }); };
  }
  function desenharEditorBase() {
    const k = estado.base.find((x) => x.id === estado.baseAtual); const ed = $('#kb-editor');
    if (!k) { ed.innerHTML = `<div class="vazio">${ic('base')}Selecione uma informação para editar.</div>`; return; }
    // categoria antiga que não está na lista fixa continua aparecendo, para não ser trocada sem querer
    const opcoes = NOMES_CAT.includes(k.categoria) ? CATEGORIAS : [...CATEGORIAS, [k.categoria, 'Categoria antiga: escolha uma das opções acima.']];
    const descCat = (c) => (opcoes.find((o) => o[0] === c) || ['', ''])[1];
    ed.innerHTML = `
      <div class="cartao__cabecalho"><h2 class="titulo-cartao">Editar informação</h2>${k.ativo ? '<span class="selo selo--compareceu">Ativa</span>' : '<span class="selo">Inativa</span>'}</div>
      <div class="cartao__corpo" style="display:flex;flex-direction:column;gap:16px">
        ${/\[EXEMPLO\]/i.test(k.conteudo) ? `<div class="aviso-exemplo">${ic('alerta')}<span>Este conteúdo ainda é de <strong>exemplo</strong>. Substitua pela informação real da academia e remova a marcação [EXEMPLO].</span></div>` : ''}
        <div class="form-grade">
          <label class="campo"><span class="campo__rotulo">Categoria${iDica('Agrupa as informações na lista e define a ordem em que a Assistente Virtual as lê.')}</span><select class="campo__input" id="kb-cat">${opcoes.map(([c]) => `<option value="${esc(c)}" ${c === k.categoria ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select><span class="campo__ajuda" id="kb-cat-ajuda">${esc(descCat(k.categoria))}</span></label>
          <label class="campo"><span class="campo__rotulo">Título${iDica('Nome curto para você achar a informação na lista. O lead não vê.')}</span><input class="campo__input" id="kb-tit" value="${esc(k.titulo)}"></label>
          <label class="campo inteiro"><span class="campo__rotulo">Conteúdo${iDica('O texto que a Assistente Virtual usa para responder. Só o que estiver aqui é informado ao lead.')}</span><textarea class="campo__area" id="kb-cont" rows="8">${esc(k.conteudo)}</textarea><span class="campo__ajuda">Escreva de forma direta, como você explicaria para um atendente novo.</span></label>
          <label class="campo"><span class="campo__rotulo">Ordem</span><input class="campo__input" id="kb-ordem" type="number" min="1" value="${k.ordem}"><span class="campo__ajuda">Posição desta informação dentro da categoria: 1 vem primeiro, depois 2, 3… A Assistente Virtual lê nessa mesma ordem, então coloque as mais importantes com os números menores.</span></label>
          <div class="campo"><span class="campo__rotulo">Situação${iDica('Ativa: a Assistente Virtual usa esta informação nas conversas. Desativada: fica guardada, mas não é usada.')}</span><label class="chave" style="height:var(--altura-campo)"><input type="checkbox" id="kb-ativo" ${k.ativo ? 'checked' : ''}><span class="chave__trilho"></span><span class="chave__texto">Usar nas conversas</span></label></div>
        </div>
      </div>
      <div class="cartao__rodape" style="justify-content:space-between"><button class="botao botao--perigo" type="button" id="kb-excluir"${dica('Apaga esta informação de vez. Para só parar de usar, desative a Situação.')}>${ic('lixo')}Excluir</button><button class="botao botao--primario" type="button" id="kb-salvar">Salvar alterações</button></div>`;
    $('#kb-cat').onchange = () => { $('#kb-cat-ajuda').textContent = descCat($('#kb-cat').value); };
    $('#kb-salvar').onclick = async () => {
      const campos = { categoria: $('#kb-cat').value, titulo: $('#kb-tit').value.trim() || 'Sem título', conteudo: $('#kb-cont').value.trim(), ordem: parseInt($('#kb-ordem').value, 10) || 0, ativo: $('#kb-ativo').checked };
      if (!campos.conteudo) { avisar('O conteúdo não pode ficar vazio.', 'erro'); return; }
      await tentar(() => API.salvarItemBase(sb, k.id, campos), 'Informação salva'); await carregarBase();
    };
    $('#kb-excluir').onclick = async () => {
      if (!(await confirmar({ titulo: 'Excluir informação', texto: `"${k.titulo}" será removida da base e a Assistente Virtual deixará de usá-la. Essa ação não pode ser desfeita.`, botao: 'Excluir', perigo: true }))) return;
      await tentar(() => API.excluirItemBase(sb, k.id), 'Informação excluída'); estado.baseAtual = null; await carregarBase();
    };
  }

  // ================================================================ CONFIGURAÇÕES
  const DIAS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
  async function paginaConfig() {
    await carregarConfig();
    const c = estado.cfg, t = c.textos || {}, fu = t.followup || [], w = c.whatsapp || {}, tp = c.templates || {}, h = c.horario_funcionamento || {};
    const area = (id, rot, val, ajuda = '') => `<label class="campo inteiro"><span class="campo__rotulo">${rot}</span><textarea class="campo__area" id="${id}" rows="3">${esc(val)}</textarea>${ajuda ? `<span class="campo__ajuda">${ajuda}</span>` : ''}</label>`;
    const input = (id, rot, val, extra = '', ajuda = '') => `<label class="campo"><span class="campo__rotulo">${rot}</span><input class="campo__input" id="${id}" value="${esc(val)}" ${extra}>${ajuda ? `<span class="campo__ajuda">${ajuda}</span>` : ''}</label>`;
    $('#pagina').innerHTML = cabecalho('Configurações') + `
      <div class="config">
        <section class="cartao">
          <div class="cartao__cabecalho"><h2 class="titulo-cartao">Funcionamento</h2><p>Modo de operação e horários usados nos agendamentos.</p></div>
          <div class="cartao__corpo" style="display:flex;flex-direction:column;gap:18px">
            <div class="alerta-teste ${c.modo_teste !== false ? 'ligado' : 'desligado'}" id="caixa-teste">
              <div><strong id="txt-teste">${c.modo_teste !== false ? 'Modo de teste ligado' : 'Atendimento real ativo'}</strong><span>${c.modo_teste !== false ? 'Nada é enviado ao WhatsApp; tudo fica só registrado.' : 'A Assistente Virtual está enviando mensagens reais.'}</span></div>
              <label class="chave"${dica('Ligado: nada é enviado ao WhatsApp, tudo fica só registrado no painel. Desligue apenas quando o número da Meta estiver configurado.')}><input type="checkbox" id="cfg-teste" ${c.modo_teste !== false ? 'checked' : ''}><span class="chave__trilho"></span></label>
            </div>
            <div class="campo"><span class="campo__rotulo">Horário de funcionamento${iDica('A Assistente Virtual só anota pedidos de diária dentro destes horários. Para fechar à meia-noite, use 00:00 no fechamento.')}</span>
              <div class="horarios">${DIAS.map((d, i) => { const f = (h[String(i + 1)] || [])[0]; return `<div class="horario ${f ? '' : 'fechado'}" data-dia="${i + 1}">
                <span class="horario__dia">${d}</span>
                <label class="chave"><input type="checkbox" class="h-aberto" ${f ? 'checked' : ''}><span class="chave__trilho"></span><span class="chave__texto">${f ? 'Aberto' : 'Fechado'}</span></label>
                <input class="campo__input h-abre horario__abre" type="time" value="${f ? f[0] : '06:00'}" ${f ? '' : 'disabled'} aria-label="Abre às">
                <span class="horario__ate">às</span>
                <input class="campo__input h-fecha" type="time" value="${f ? f[1] : '22:00'}" ${f ? '' : 'disabled'} aria-label="Fecha às"></div>`; }).join('')}</div></div>
          </div>
          <div class="cartao__rodape"><button class="botao botao--primario" type="button" id="salvar-func">Salvar funcionamento</button></div>
        </section>

        <section class="cartao">
          <div class="cartao__cabecalho"><h2 class="titulo-cartao">Avisos para a equipe</h2><p>Quem recebe no WhatsApp os avisos de novos pedidos de diária, mudanças de horário, cancelamentos e pedidos de atendimento.</p></div>
          <div class="cartao__corpo"><div class="form-grade">
            ${area('cfg-numeros', 'WhatsApps da equipe' + iDica('Um número por linha, com DDI (55) e DDD. Todos recebem os mesmos avisos.'), (c.numeros_equipe || []).join('\n'), 'Um número por linha, com DDI e DDD. Ex.: 5511999999999')}
          </div></div>
          <div class="cartao__rodape"><button class="botao botao--primario" type="button" id="salvar-avisos">Salvar avisos</button></div>
        </section>

        <section class="cartao">
          <div class="cartao__cabecalho"><h2 class="titulo-cartao">Mensagens automáticas</h2><p>Textos enviados automaticamente. Use {nome_virgula} (vira ", Nome"), {hora} e {quando} (hoje/amanhã).</p></div>
          <div class="cartao__corpo"><div class="form-grade">
            ${area('txt-lembrete', 'Lembrete da diária' + iDica('Enviado antes da diária confirmada. Para diárias cedo (antes das 9h), vai na noite anterior.'), t.lembrete || '')}
            ${area('txt-pos', 'Pós-visita' + iDica('Enviado algumas horas depois do horário da diária confirmada, perguntando como foi.'), t.posvisita || '')}
            ${area('txt-f1', 'Follow-up 1' + iDica('Enviado quando o lead para de responder antes de pedir a diária. Os tempos ficam no campo abaixo.'), fu[0] || '')}
            ${area('txt-f2', 'Follow-up 2', fu[1] || '')}
            ${area('txt-f3', 'Follow-up 3', fu[2] || '')}
            ${input('cfg-follow', 'Tempos dos follow-ups (min)' + iDica('Minutos depois da última mensagem do lead para cada follow-up. 60 = 1 hora, 1200 = 20 horas, 4320 = 3 dias.'), (c.followup_minutos || []).join(', '), '', 'Após a última mensagem do lead. Ex.: 60, 1200, 4320')}
            ${input('cfg-lemb', 'Lembrete (horas antes)' + iDica('Quantas horas antes da diária confirmada o lembrete é enviado.'), c.lembrete_horas_antes ?? 3, 'type="number" min="1" max="24"')}
            ${input('cfg-jini', 'Enviar a partir de' + iDica('Mensagens automáticas só saem entre estes dois horários, para não incomodar de madrugada.'), (c.janela_envio || [])[0] || '08:00', 'type="time"')}
            ${input('cfg-jfim', 'Enviar até', (c.janela_envio || [])[1] || '21:00', 'type="time"')}
          </div></div>
          <div class="cartao__rodape"><button class="botao botao--primario" type="button" id="salvar-textos">Salvar mensagens</button></div>
        </section>

        <section class="cartao">
          <div class="cartao__cabecalho"><h2 class="titulo-cartao">WhatsApp (API oficial)</h2><p>Dados do número e nomes dos templates aprovados na Meta. Preenchidos na configuração do WhatsApp oficial.</p></div>
          <div class="cartao__corpo"><div class="form-grade">
            ${input('cfg-phone', 'Phone Number ID' + iDica('Identificador do número na Meta (WhatsApp Manager > Configuração da API). Não é o número de telefone.'), w.phone_number_id || '', 'placeholder="Ex.: 123456789012345"')}
            ${input('cfg-versao', 'Versão da API', w.versao_api || 'v21.0')}
            ${input('tpl-lemb', 'Template de lembrete', tp.lembrete || '')}
            ${input('tpl-follow', 'Template de follow-up', tp.followup || '')}
            ${input('tpl-pos', 'Template de pós-visita', tp.posvisita || '')}
            ${input('tpl-aviso', 'Template de aviso à equipe', tp.aviso_equipe || '')}
          </div></div>
          <div class="cartao__rodape"><button class="botao botao--primario" type="button" id="salvar-wa">Salvar WhatsApp</button></div>
        </section>
      </div>`;

    $$('.horario').forEach((linha) => {
      const chk = $('.h-aberto', linha);
      chk.onchange = () => { linha.classList.toggle('fechado', !chk.checked); $$('input[type=time]', linha).forEach((i) => (i.disabled = !chk.checked)); $('.chave__texto', linha).textContent = chk.checked ? 'Aberto' : 'Fechado'; };
    });
    $('#cfg-teste').onchange = async (e) => {
      const ligar = e.target.checked;
      if (!ligar && !(await confirmar({ titulo: 'Ativar atendimento real', texto: 'A Assistente Virtual passará a enviar mensagens reais pelo WhatsApp para os leads. Confirme somente depois de configurar o número e os templates da Meta.', botao: 'Ativar envio real' }))) { e.target.checked = true; return; }
      await tentar(() => API.salvarConfig(sb, [['modo_teste', ligar]]), ligar ? 'Modo de teste ligado' : 'Atendimento real ativado');
      paginaConfig();
    };
    $('#salvar-func').onclick = async () => {
      const h2 = {};
      for (const linha of $$('.horario')) {
        const aberto = $('.h-aberto', linha).checked, a = $('.h-abre', linha).value, f = $('.h-fecha', linha).value;
        if (aberto && (!a || !f || (f !== '00:00' && a >= f))) { avisar(`Confira o horário de ${DIAS[linha.dataset.dia - 1]}: a abertura deve ser antes do fechamento.`, 'erro'); return; }
        h2[linha.dataset.dia] = aberto ? [[a, f]] : [];
      }
      await tentar(() => API.salvarConfig(sb, [['horario_funcionamento', h2]]), 'Horários salvos');
    };
    $('#salvar-avisos').onclick = async () => {
      const nums = $('#cfg-numeros').value.split(/[\n,;]/).map((s) => s.replace(/\D/g, '')).filter(Boolean);
      const ruins = nums.filter((n) => n.length < 12 || n.length > 13);
      if (ruins.length) { avisar('Número inválido: ' + ruins[0] + '. Use DDI + DDD + número.', 'erro'); return; }
      await tentar(() => API.salvarConfig(sb, [['numeros_equipe', nums]]), 'Avisos salvos');
    };
    $('#salvar-textos').onclick = async () => {
      const fuM = $('#cfg-follow').value.split(',').map((s) => parseInt(s, 10)).filter((n) => n > 0);
      if (!fuM.length) { avisar('Informe pelo menos um tempo de follow-up.', 'erro'); return; }
      const textos = { ...(c.textos || {}), lembrete: $('#txt-lembrete').value.trim(), posvisita: $('#txt-pos').value.trim(), followup: [$('#txt-f1').value.trim(), $('#txt-f2').value.trim(), $('#txt-f3').value.trim()].filter(Boolean) };
      await tentar(() => API.salvarConfig(sb, [['textos', textos], ['followup_minutos', fuM], ['lembrete_horas_antes', parseInt($('#cfg-lemb').value, 10) || 3], ['janela_envio', [$('#cfg-jini').value, $('#cfg-jfim').value]]]), 'Mensagens salvas');
    };
    $('#salvar-wa').onclick = async () => {
      await tentar(() => API.salvarConfig(sb, [['whatsapp', { phone_number_id: $('#cfg-phone').value.trim(), versao_api: $('#cfg-versao').value.trim() || 'v21.0' }],
        ['templates', { ...(c.templates || {}), lembrete: $('#tpl-lemb').value.trim(), followup: $('#tpl-follow').value.trim(), posvisita: $('#tpl-pos').value.trim(), aviso_equipe: $('#tpl-aviso').value.trim() }]]), 'Dados do WhatsApp salvos');
    };
  }

  iniciar();
})();
