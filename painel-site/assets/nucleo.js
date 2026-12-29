/* CT Orange House: funções e componentes usados por todas as páginas (window.CT) */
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
  const fmt = (d, o) => (d ? new Date(d).toLocaleString('pt-BR', { timeZone: TZ, ...o }) : '');
  const fmtHora = (d) => fmt(d, { hour: '2-digit', minute: '2-digit' });
  const fmtDataHora = (d) => fmt(d, { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace('.', '');
  const chaveDia = (d) => fmt(d, { year: 'numeric', month: '2-digit', day: '2-digit' });
  const maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  // "Hoje", "Ontem", "Amanhã" ou o dia por extenso
  const fmtDia = (d) => {
    const k = chaveDia(d);
    const perto = { [chaveDia(Date.now())]: 'Hoje', [chaveDia(Date.now() - 86400000)]: 'Ontem', [chaveDia(Date.now() + 86400000)]: 'Amanhã' }[k];
    return perto || maiuscula(fmt(d, { weekday: 'long', day: 'numeric', month: 'long' }));
  };
  // hora de hoje, "Ontem", dia da semana ou data, como na lista do WhatsApp
  const fmtLista = (d) => {
    if (!d) return '';
    if (chaveDia(d) === chaveDia(Date.now())) return fmtHora(d);
    if (chaveDia(d) === chaveDia(Date.now() - 86400000)) return 'Ontem';
    if (Date.now() - new Date(d) < 6 * 86400000) return fmt(d, { weekday: 'long' }).replace('-feira', '');
    return fmt(d, { day: '2-digit', month: '2-digit', year: 'numeric' });
  };
  const tel = (t) => {
    const n = String(t || '').replace(/\D/g, ''), m = n.match(/^(\d{2})(\d{2})(\d{4,5})(\d{4})$/);
    return m ? `+${m[1]} ${m[2]} ${m[3]}-${m[4]}` : '+' + n;
  };
  const nomeLead = (l) => (l && (l.nome || l.nome_whatsapp)) || (l ? tel(l.telefone) : 'Sem nome');
  const iniciais = (l) => {
    const p = ((l && (l.nome || l.nome_whatsapp)) || '').replace(/[^\p{L}\s]/gu, '').trim().split(/\s+/).filter(Boolean);
    return p.length ? (p[0][0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase() : '';
  };
  const ler = (k, padrao) => { try { const v = localStorage.getItem('ct_' + k); return v == null ? padrao : JSON.parse(v); } catch { return padrao; } };
  const gravar = (k, v) => { try { localStorage.setItem('ct_' + k, JSON.stringify(v)); } catch { /* sem armazenamento */ } };
  const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

  // ---------------------------------------------------------------- status
  const STATUS = {
    novo: 'Novo', em_conversa: 'Em conversa', solicitado: 'Aguardando confirmação', agendado: 'Confirmado', compareceu: 'Compareceu', faltou: 'Faltou',
    sem_resposta: 'Sem resposta', pediu_humano: 'Pediu atendente', perdido: 'Sem interesse', remarcado: 'Remarcado', cancelado: 'Cancelado',
  };
  const STATUS_CURTO = { ...STATUS, solicitado: 'Aguardando', pediu_humano: 'Atendente' };
  const STATUS_DIARIA = ['solicitado', 'agendado', 'compareceu', 'faltou', 'cancelado', 'remarcado'];
  const DICA_DIARIA = {
    solicitado: 'O lead pediu este horário. Combine com ele e mude para Confirmado.',
    agendado: 'Confirmado pela equipe: o lead recebe um lembrete antes e uma mensagem depois da visita.',
    compareceu: 'O lead veio usar o Day Pass.', faltou: 'O lead não veio. Se ele responder, a Assistente oferece remarcar.',
    cancelado: 'Day Pass cancelado.', remarcado: 'Este horário foi trocado por outro.',
  };
  const selo = (s, curto) => `<span class="selo selo--${esc(s)}">${esc((curto ? STATUS_CURTO : STATUS)[s] || s)}</span>`;
  // seletor de status de um Day Pass, usado na agenda e nos dados do lead
  const seletorDiaria = (a, leadId) => `<select class="sel-status selo--${esc(a.status)}" data-diaria="${esc(a.id)}" data-lead="${esc(leadId)}" aria-label="Status do Day Pass"${dica(DICA_DIARIA[a.status] || '')}>${STATUS_DIARIA.map((s) => `<option value="${s}" ${s === a.status ? 'selected' : ''}>${STATUS[s]}</option>`).join('')}</select>`;
  // salva o status do Day Pass e acompanha no lead
  function ligarSeletoresDiaria(raiz, depois) {
    $$('[data-diaria]', raiz).forEach((s) => (s.onchange = async () => {
      s.disabled = true;
      try {
        await tentar(async () => {
          await API.atualizarAgendamento(sb, s.dataset.diaria, s.value);
          if (['solicitado', 'agendado', 'compareceu', 'faltou'].includes(s.value)) await API.atualizarLead(sb, s.dataset.lead, { status: s.value });
        }, s.value === 'agendado' ? 'Day Pass confirmado' : 'Status do Day Pass salvo');
      } catch { /* o aviso já apareceu; a tela é redesenhada com o valor salvo */ }
      depois();
    }));
  }

  // ---------------------------------------------------------------- ícones (traço, 24x24)
  const ICONES = {
    painel: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    conversas: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22z"/>',
    agenda: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    base: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>',
    config: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
    recolher: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M16 15l-3-3 3-3"/>',
    sair: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    busca: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    voltar: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
    alerta: '<path d="m21.7 18-8-14a2 2 0 0 0-3.4 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3zM12 9v4M12 17h.01"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    mais: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>',
    lixo: '<path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>',
    lapis: '<path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.500-5.500z"/>',
    cima: '<path d="m18 15-6-6-6 6"/>', baixo: '<path d="m6 9 6 6 6-6"/>', direita: '<path d="m9 18 6-6-6-6"/>',
    olho: '<path d="M2 12s3.500-7 10-7 10 7 10 7-3.500 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    olhoFechado: '<path d="M9.900 5.200A9.500 9.500 0 0 1 12 5c6.500 0 10 7 10 7a16 16 0 0 1-3.200 3.900M6.600 6.600A15.600 15.600 0 0 0 2 12s3.500 7 10 7a9.600 9.600 0 0 0 5.400-1.600M9.900 9.900a3 3 0 0 0 4.200 4.200M2 2l20 20"/>',
    enviar: '<path d="M3 20.500v-7l9-1.500-9-1.500v-7L22 12z" fill="currentColor" stroke="none"/>',
    emoji: '<circle cx="12" cy="12" r="9"/><path d="M8 14s1.500 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/>',
    cadeado: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    robo: '<rect x="4" y="9" width="16" height="11" rx="2.500"/><path d="M12 9V5M9 14h.01M15 14h.01M2 13v3M22 13v3"/><circle cx="12" cy="4" r="1"/>',
    relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    microfone: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4"/>',
    foto: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.500"/><path d="m21 16-5-5L5 20"/>',
    externo: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    equipe: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M22 21v-2a4 4 0 0 0-3-3.900M16 3.100a4 4 0 0 1 0 7.800"/><circle cx="9" cy="7" r="4"/>',
    sino: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.300 21a2 2 0 0 0 3.400 0"/>',
    retomar: '<path d="M3 12a9 9 0 1 0 3-6.700L3 8M3 3v5h5"/>',
    copiar: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    pessoa: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    celular: '<rect x="6" y="2" width="12" height="20" rx="2.500"/><path d="M11 18h2"/>',
  };
  const ic = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONES[n] || ''}</svg>`;
  // cor de avatar estável por lead
  const avatar = (l, cls = '') => {
    const s = String((l && (l.telefone || l.id)) || ''); let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const i = iniciais(l);
    return `<span class="avatar avatar--${h % 6} ${cls}" aria-hidden="true">${i ? esc(i) : ic('pessoa')}</span>`;
  };

  // ---------------------------------------------------------------- dicas (data-dica="texto")
  const dica = (t) => (t ? ` data-dica="${esc(t)}"` : '');
  const iDica = (t) => `<button type="button" class="dica-icone" data-dica="${esc(t)}" aria-label="Ajuda: ${esc(t)}">${ic('info')}</button>`;
  function iniciarDicas() {
    const bal = document.createElement('div');
    bal.className = 'dica'; bal.setAttribute('role', 'tooltip'); bal.hidden = true;
    document.body.appendChild(bal);
    let alvo = null, espera = null;
    const mostrar = (el) => {
      alvo = el; if (!el.isConnected) return;
      bal.textContent = el.dataset.dica; bal.hidden = false;
      const r = el.getBoundingClientRect(), w = bal.offsetWidth, h = bal.offsetHeight;
      let y = r.top - h - 8; if (y < 8) y = r.bottom + 8;
      bal.style.left = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, innerWidth - w - 8)) + 'px'; bal.style.top = y + 'px';
    };
    const esconder = () => { clearTimeout(espera); alvo = null; bal.hidden = true; };
    const naTela = matchMedia('(hover: hover)');
    document.addEventListener('mouseover', (e) => {
      if (!naTela.matches) return;
      const el = e.target.closest('[data-dica]'); if (el === alvo) return;
      esconder(); if (el) { alvo = el; espera = setTimeout(() => mostrar(el), el.matches('.dica-icone, .grafico__col, .barras i') ? 60 : 450); }
    });
    document.addEventListener('focusin', (e) => { const el = e.target.closest('[data-dica]'); if (el && e.target.matches(':focus-visible') && !e.target.matches('select, input, textarea')) mostrar(el); });
    document.addEventListener('focusout', esconder);
    document.addEventListener('click', (e) => {
      const el = e.target.closest('.dica-icone');
      if (!el) { esconder(); return; }
      e.preventDefault(); e.stopPropagation(); const aberta = alvo === el && !bal.hidden && !naTela.matches; esconder(); if (!aberta) mostrar(el);
    }, true);
    addEventListener('scroll', esconder, true); addEventListener('hashchange', esconder); addEventListener('resize', esconder);
  }

  // ---------------------------------------------------------------- avisos
  function avisar(texto, tipo = 'ok') {
    const el = document.createElement('div');
    el.className = 'aviso aviso--' + tipo;
    el.innerHTML = ic(tipo === 'ok' ? 'check' : 'alerta') + `<span>${esc(texto)}</span>`;
    $('#avisos').appendChild(el);
    setTimeout(() => el.remove(), tipo === 'ok' ? 3200 : 6500);
  }
  async function tentar(fn, msgOk) {
    try { const r = await fn(); if (msgOk) avisar(msgOk); return r; }
    catch (e) { console.error(e); avisar('Não foi possível concluir: ' + e.message, 'erro'); throw e; }
  }

  // ---------------------------------------------------------------- popup
  // aoTentarFechar pode devolver false para segurar o fechamento (ex.: texto não salvo)
  function abrirModal({ titulo, corpo, rodape = '', classe = '', aoTentarFechar }) {
    const antes = document.activeElement;
    const el = document.createElement('div');
    el.className = 'modal'; const idT = 'mt' + Math.random().toString(36).slice(2);
    el.innerHTML = `<div class="modal__caixa ${classe}" role="dialog" aria-modal="true" aria-labelledby="${idT}">
      <header class="modal__topo"><h2 id="${idT}">${esc(titulo)}</h2><button type="button" class="botao-icone" data-fechar aria-label="Fechar">${ic('x')}</button></header>
      <div class="modal__corpo">${corpo}</div>${rodape ? `<footer class="modal__rodape">${rodape}</footer>` : ''}</div>`;
    document.body.appendChild(el);
    const fechar = () => { document.removeEventListener('keydown', teclas, true); el.remove(); if (antes && antes.isConnected) antes.focus({ preventScroll: true }); };
    const pedir = () => { if (!aoTentarFechar || aoTentarFechar() !== false) fechar(); };
    const teclas = (e) => {
      if ($$('.modal').pop() !== el) return; // só o popup de cima responde
      if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); pedir(); return; }
      if (e.key !== 'Tab') return;
      const f = $$('button, input, select, textarea, a[href]', el).filter((x) => !x.disabled && x.offsetParent !== null); if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    };
    document.addEventListener('keydown', teclas, true);
    let inicioFora = false; // arrastar uma seleção de texto para fora não fecha o popup
    el.addEventListener('mousedown', (e) => { inicioFora = e.target === el; });
    el.addEventListener('click', (e) => { if ((e.target === el && inicioFora) || e.target.closest('[data-fechar]')) pedir(); });
    return { el, fechar };
  }
  function confirmar({ titulo, texto, botao = 'Confirmar', perigo = false }) {
    return new Promise((resolve) => {
      let r = false;
      const m = abrirModal({ titulo, classe: 'modal__caixa--pequena', corpo: `<p>${esc(texto)}</p>`, aoTentarFechar: () => { resolve(r); },
        rodape: `<span class="espaco"></span><button type="button" class="botao" data-fechar>Cancelar</button><button type="button" class="botao ${perigo ? 'botao--perigo' : 'botao--primario'}" data-sim>${esc(botao)}</button>` });
      $('[data-sim]', m.el).onclick = () => { r = true; resolve(true); m.fechar(); };
      $(perigo ? '.modal__rodape [data-fechar]' : '[data-sim]', m.el).focus();
    });
  }

  // ---------------------------------------------------------------- barra do topo e estado
  const barra = (titulo, acoes = '') => { $('#barra').innerHTML = `<h1>${esc(titulo)}</h1><div class="barra__acoes">${acoes}</div>`; };
  const segmentos = (id, itens, atual, rotulo) => `<div class="segmentos" id="${id}" role="group" aria-label="${esc(rotulo)}">${itens.map(([v, t]) => `<button type="button" data-v="${v}" aria-pressed="${String(atual) === String(v)}">${t}</button>`).join('')}</div>`;
  const chave = (id, ligado, rotulo, extra = '') => `<label class="chave"${extra}><input type="checkbox" role="switch" id="${id}" ${ligado ? 'checked' : ''}><span class="chave__trilho"></span>${rotulo ? `<span class="chave__texto">${rotulo}</span>` : ''}</label>`;
  const vazio = (icone, texto) => `<div class="vazio">${ic(icone)}<p>${texto}</p></div>`;
  const carregando = '<div class="carregando" role="status" aria-label="Carregando"></div>';

  // número no menu: leads esperando uma pessoa da equipe
  function contarAtencao(n) { $$('.conta-atencao').forEach((c) => { c.hidden = !n; c.textContent = n > 99 ? '99+' : n; }); }
  async function atualizarAtencao() { try { const a = await API.precisamAtencao(sb); contarAtencao(a.esperando.length); return a; } catch { return null; } }

  window.CT = {
    CFG, API, sb, $, $$, esc, TZ, fmt, fmtHora, fmtDataHora, chaveDia, fmtDia, fmtLista, maiuscula, tel, nomeLead, iniciais, ler, gravar, plural,
    STATUS, STATUS_CURTO, selo, seletorDiaria, ligarSeletoresDiaria, ic, avatar, dica, iDica, iniciarDicas, avisar, tentar, abrirModal, confirmar,
    barra, segmentos, chave, vazio, carregando, contarAtencao, atualizarAtencao, paginas: {},
    estado: { cfg: {}, filtroLead: 'todos', busca: '', leads: [], ultimas: {}, leadAtual: null, rascunhos: {}, enviando: null, timers: [] },
  };
})();
