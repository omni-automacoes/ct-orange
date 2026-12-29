/* CT Orange House: login, menu e troca de páginas */
(function () {
  'use strict';
  const { API, sb, $, $$, esc, ic, ler, gravar, avisar, estado, iniciarDicas, atualizarAtencao, dica } = window.CT;

  const PAGINAS = [
    { id: 'visao', nome: 'Visão geral', curto: 'Início', icone: 'painel' },
    { id: 'conversas', nome: 'Conversas', curto: 'Conversas', icone: 'conversas' },
    { id: 'agenda', nome: 'Agendamentos', curto: 'Agenda', icone: 'agenda' },
    { id: 'base', nome: 'Base de conhecimento', curto: 'Base', icone: 'base' },
    { id: 'config', nome: 'Configurações', curto: 'Ajustes', icone: 'config' },
  ];

  // ---------------------------------------------------------------- login
  function mostrarLogin() {
    $('#app').hidden = true; $('#tela-login').hidden = false;
    setTimeout(() => $('#login-email').focus(), 50);
  }
  const olho = $('#login-olho'), senha = $('#login-senha');
  function verSenha(ver) {
    senha.type = ver ? 'text' : 'password';
    olho.innerHTML = ic(ver ? 'olhoFechado' : 'olho');
    olho.setAttribute('aria-label', ver ? 'Ocultar senha' : 'Mostrar senha');
    olho.setAttribute('aria-pressed', ver);
  }
  verSenha(false);
  olho.onclick = () => { const p = senha.selectionStart; verSenha(senha.type === 'password'); senha.focus(); try { senha.setSelectionRange(p, p); } catch { /* sem suporte */ } };
  $('#form-login').addEventListener('submit', async (e) => {
    e.preventDefault();
    const erro = $('#login-erro'), bt = $('#login-botao'), email = $('#login-email').value.trim();
    erro.textContent = '';
    if (!email || !senha.value) { erro.textContent = 'Preencha e-mail e senha.'; return; }
    bt.disabled = true; bt.textContent = 'Entrando…';
    let r; try { r = await API.entrar(sb, email, senha.value); } catch (x) { r = { error: x }; }
    bt.disabled = false; bt.textContent = 'Entrar';
    if (r.error) { erro.textContent = /invalid/i.test(r.error.message || '') ? 'E-mail ou senha incorretos.' : 'Não foi possível entrar agora. Confira a internet e tente de novo.'; return; }
    senha.value = ''; verSenha(false);
    entrarNoApp();
  });
  async function sair() { try { await API.sair(sb); } finally { location.hash = ''; location.reload(); } }

  // ---------------------------------------------------------------- menu
  function montarMenus() {
    const conta = '<span class="conta-atencao" hidden></span>';
    $('#menu').innerHTML = PAGINAS.map((p) => `<a class="menu__item" href="#/${p.id}" data-p="${p.id}">${ic(p.icone)}<span>${p.nome}</span>${p.id === 'conversas' ? conta : ''}</a>`).join('');
    $('#menu-movel').innerHTML = PAGINAS.map((p) => `<a href="#/${p.id}" data-p="${p.id}">${ic(p.icone)}<span>${p.curto}</span>${p.id === 'conversas' ? conta : ''}</a>`).join('');
    $('#botao-sair').innerHTML = `${ic('sair')}<span>Sair</span>`; $('#botao-sair').onclick = sair;
    const recolher = (r) => {
      $('#app').classList.toggle('app--recolhido', r);
      $('#botao-recolher').innerHTML = `${ic('recolher')}<span>Recolher menu</span>`;
      $('#botao-recolher').setAttribute('aria-label', r ? 'Expandir menu' : 'Recolher menu');
      // com o menu recolhido, o nome de cada item aparece ao passar o mouse
      $$('#lateral .menu__item').forEach((i) => { if (r) i.dataset.dica = i.id === 'botao-recolher' ? 'Expandir menu' : $('span', i).textContent; else delete i.dataset.dica; });
    };
    recolher(ler('menu_recolhido', false));
    $('#botao-recolher').onclick = () => { const r = !$('#app').classList.contains('app--recolhido'); gravar('menu_recolhido', r); recolher(r); };
  }

  // ---------------------------------------------------------------- páginas
  async function carregarConfig() {
    try { estado.cfg = await API.configuracoes(sb); } catch { avisar('Não foi possível ler as configurações.', 'erro'); }
    $('#faixa-teste').hidden = estado.cfg.modo_teste === false;
  }
  window.CT.carregarConfig = carregarConfig;
  window.CT.sair = sair;

  function rotear() {
    const [, pag = 'visao', param] = (location.hash || '#/visao').split('/');
    const id = window.CT.paginas[pag] ? pag : 'visao', pagina = window.CT.paginas[id];
    // dentro da mesma página, só o que mudou é redesenhado (ex.: trocar de conversa ou de aba)
    if (estado.paginaAtual === id && pagina.trocar) { pagina.trocar(param); return; }
    estado.timers.forEach(clearInterval); estado.timers = [];
    estado.paginaAtual = id;
    $$('[data-p]').forEach((a) => { a.classList.toggle('ativo', a.dataset.p === id); if (a.dataset.p === id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    document.title = PAGINAS.find((p) => p.id === id).nome + ' · CT Orange House';
    $('#app').dataset.pagina = id; $('#app').classList.remove('chat-aberto');
    $('#pagina').className = 'pagina pagina--' + id; $('#pagina').scrollTop = 0;
    pagina.abrir(param);
  }

  async function entrarNoApp() {
    $('#tela-login').hidden = true; $('#app').hidden = false;
    montarMenus();
    await carregarConfig();
    // os links dos avisos para a equipe chegam como ?lead=ID
    const leadUrl = new URLSearchParams(location.search).get('lead');
    if (leadUrl) history.replaceState(null, '', location.pathname + '#/conversas/' + encodeURIComponent(leadUrl));
    addEventListener('hashchange', rotear);
    rotear();
    atualizarAtencao(); setInterval(() => { if (!document.hidden) atualizarAtencao(); }, 30000);
  }

  (async function iniciar() {
    iniciarDicas();
    let sessao = null;
    try { sessao = await API.sessao(sb); } catch { /* sem sessão */ }
    if (sessao) entrarNoApp(); else mostrarLogin();
  })();
})();
