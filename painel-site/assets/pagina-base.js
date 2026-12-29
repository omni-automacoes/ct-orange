/* CT Orange House: base de conhecimento */
(function () {
  'use strict';
  const { API, sb, $, esc, ic, dica, barra, chave, vazio, carregando, avisar, tentar, abrirModal, confirmar } = window.CT;

  // categorias fixas, na ordem em que a Assistente Virtual lê (a mesma ordem está na função obter_contexto do banco)
  const CATEGORIAS = [
    ['Academia', 'Estrutura, endereço, diferenciais e modalidades'],
    ['Planos e preços', 'Valores, planos e formas de pagamento'],
    ['Day Pass', 'Regras do Day Pass: o que levar e quem pode usar'],
    ['Horários', 'Feriados e horários especiais'],
    ['Atendimento', 'Contato da recepção e quando passar para uma pessoa'],
    ['Perguntas frequentes', 'Dúvidas que não se encaixam nas outras categorias'],
  ];
  let itens = [], categoria = '', busca = '';
  const categorias = () => { const nomes = CATEGORIAS.map((c) => c[0]); return [...CATEGORIAS, ...[...new Set(itens.map((k) => k.categoria))].filter((c) => !nomes.includes(c)).map((c) => [c, 'Categoria antiga'])]; };
  const daCategoria = (c) => itens.filter((k) => k.categoria === c).sort((a, b) => a.ordem - b.ordem || a.id - b.id);
  const exemplo = (k) => /\[EXEMPLO\]/i.test(k.conteudo);

  async function carregar() {
    try { itens = (await API.base(sb)).map((k) => (k.categoria === 'Diária grátis' ? { ...k, categoria: 'Day Pass' } : k)); } catch (e) { const l = $('#base-lista'); if (l) l.innerHTML = vazio('alerta', 'Não foi possível carregar. ' + esc(e.message)); return; }
    desenhar();
  }
  function desenhar() {
    const nav = $('#base-cats'), lista = $('#base-lista'); if (!nav) return;
    nav.innerHTML = [['', 'Todas', itens.length], ...categorias().map(([c]) => [c, c, daCategoria(c).length])].map(([v, t, n]) => `<button type="button" data-c="${esc(v)}" aria-pressed="${categoria === v}">${esc(t)}<span>${n}</span></button>`).join('');
    const b = busca.toLowerCase().trim();
    const bate = (k) => !b || (k.titulo + ' ' + k.conteudo).toLowerCase().includes(b);
    const grupos = categorias().filter(([c]) => !categoria || c === categoria).map(([c, d]) => [c, d, daCategoria(c).filter(bate)]).filter((g) => g[2].length || (categoria && !b));
    lista.innerHTML = grupos.length ? grupos.map(([c, d, ks]) => `<section class="bloco info-grupo"><header class="bloco__topo"><div><h2>${esc(c)}</h2><p>${esc(d)}</p></div><button type="button" class="botao-icone" data-novo="${esc(c)}" aria-label="Adicionar em ${esc(c)}"${dica('Adicionar nesta categoria')}>${ic('mais')}</button></header>
        ${ks.length ? ks.map((k, i) => `<article class="info ${k.ativo ? '' : 'info--desligada'}" data-id="${k.id}">
          ${ks.length > 1 && !b ? `<div class="info__ordem"><button type="button" class="botao-icone" data-mover="-1" ${i ? '' : 'disabled'} aria-label="Subir ${esc(k.titulo)}">${ic('cima')}</button><button type="button" class="botao-icone" data-mover="1" ${i < ks.length - 1 ? '' : 'disabled'} aria-label="Descer ${esc(k.titulo)}">${ic('baixo')}</button></div>` : ''}
          <button type="button" class="info__texto" data-editar><strong>${esc(k.titulo)}${exemplo(k) ? '<span class="selo selo--solicitado">Exemplo</span>' : ''}</strong><span>${esc(k.conteudo)}</span></button>
          ${chave('', k.ativo, `<span class="so-leitor">Usar ${esc(k.titulo)}</span>`, dica(k.ativo ? 'Em uso nas conversas. Desligue para guardar sem usar.' : 'Desligada: a Assistente não usa esta informação.'))}</article>`).join('')
          : `<div class="vazio"><p>Nada nesta categoria ainda.</p><button type="button" class="botao" data-novo="${esc(c)}">${ic('mais')}Adicionar informação</button></div>`}</section>`).join('')
      : `<div class="bloco">${vazio('busca', 'Nenhuma informação encontrada para esta busca.')}</div>`;
  }

  // popup para criar ou editar: nada é gravado antes de salvar
  function abrirFormulario(item, catInicial) {
    const novo = !item, k = item || { titulo: '', conteudo: '', ativo: true, categoria: catInicial || categoria || CATEGORIAS[0][0] };
    const valores = () => ({ titulo: $('#kb-titulo', m.el).value.trim(), conteudo: $('#kb-conteudo', m.el).value.trim(), categoria: $('#kb-categoria', m.el).value, ativo: $('#kb-ativo', m.el).checked });
    let salvando = false;
    const m = abrirModal({
      titulo: novo ? 'Nova informação' : 'Editar informação', classe: 'modal__caixa--larga',
      corpo: `<form id="kb-form" novalidate>
        ${!novo && exemplo(k) ? `<div class="faixa">${ic('alerta')}<p>Este texto ainda é de <strong>exemplo</strong>. Troque pela informação real e apague a marca [EXEMPLO].</p></div>` : ''}
        <label class="campo"><span class="campo__rotulo">Título</span><input class="campo__input" id="kb-titulo" maxlength="120" value="${esc(k.titulo)}" placeholder="Ex.: Formas de pagamento"><span class="campo__ajuda">Só a equipe vê. Serve para encontrar a informação na lista.</span></label>
        <label class="campo"><span class="campo__rotulo">Categoria</span><select class="campo__input" id="kb-categoria">${categorias().map(([c]) => `<option ${c === k.categoria ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select><span class="campo__ajuda" id="kb-cat-ajuda"></span></label>
        <label class="campo"><span class="campo__rotulo">O que a Assistente deve saber</span><textarea class="campo__input" id="kb-conteudo" rows="8" placeholder="Escreva como explicaria para um atendente novo. Ex.: Aceitamos Pix, cartão de crédito em até 12 vezes e dinheiro.">${esc(k.conteudo)}</textarea></label>
        ${chave('kb-ativo', k.ativo, 'Usar nas conversas')}
        <p class="campo__erro" id="kb-erro" role="alert"></p></form>`,
      rodape: `<div class="modal__acoes" id="kb-acoes">${novo ? '' : `<button type="button" class="botao botao--perigo-leve" id="kb-excluir">${ic('lixo')}Excluir</button>`}<span class="espaco"></span><button type="button" class="botao" data-fechar>Cancelar</button><button type="submit" form="kb-form" class="botao botao--primario" id="kb-salvar">${novo ? 'Adicionar' : 'Salvar'}</button></div>
        <div class="modal__acoes" id="kb-descarte" hidden><span>Descartar o que você escreveu?</span><span class="espaco"></span><button type="button" class="botao" id="kb-continuar">Continuar editando</button><button type="button" class="botao botao--perigo" id="kb-descartar">Descartar</button></div>`,
      aoTentarFechar: () => {
        if (salvando) return false;
        if (JSON.stringify(valores()) === inicial) return true;
        descarte(true); return false;
      },
    });
    const descarte = (v) => { $('#kb-acoes', m.el).hidden = v; $('#kb-descarte', m.el).hidden = !v; $(v ? '#kb-continuar' : '#kb-conteudo', m.el).focus(); };
    const inicial = JSON.stringify(valores());
    const sel = $('#kb-categoria', m.el), ajuda = () => { $('#kb-cat-ajuda', m.el).textContent = (categorias().find((c) => c[0] === sel.value) || ['', ''])[1]; };
    sel.onchange = ajuda; ajuda();
    $('#kb-continuar', m.el).onclick = () => descarte(false); $('#kb-descartar', m.el).onclick = () => m.fechar();
    const campo = $(novo ? '#kb-titulo' : '#kb-conteudo', m.el); campo.focus(); if (!novo) campo.setSelectionRange(campo.value.length, campo.value.length);
    $('#kb-form', m.el).onsubmit = async (e) => {
      e.preventDefault(); if (salvando) return;
      const v = valores(), erro = $('#kb-erro', m.el);
      const falta = !v.titulo ? ['#kb-titulo', 'Dê um título para a informação.'] : !v.conteudo ? ['#kb-conteudo', 'Escreva a informação.'] : null;
      if (falta) { erro.textContent = falta[1]; $(falta[0], m.el).focus(); return; }
      erro.textContent = ''; salvando = true;
      const bt = $('#kb-salvar', m.el); bt.disabled = true; bt.textContent = 'Salvando…';
      // nova ou mudou de categoria: entra no fim da lista dela
      if (novo || v.categoria !== k.categoria) v.ordem = Math.max(0, ...daCategoria(v.categoria).map((x) => x.ordem || 0)) + 1;
      try { if (novo) await API.criarItemBase(sb, v); else await API.salvarItemBase(sb, k.id, v); }
      catch (x) { salvando = false; bt.disabled = false; bt.textContent = novo ? 'Adicionar' : 'Salvar'; erro.textContent = 'Não foi possível salvar: ' + x.message; return; }
      m.fechar(); avisar(novo ? 'Informação adicionada' : 'Informação salva');
      if (categoria && categoria !== v.categoria) categoria = v.categoria;
      carregar();
    };
    const ex = $('#kb-excluir', m.el);
    if (ex) ex.onclick = async () => {
      if (!(await confirmar({ titulo: 'Excluir informação?', texto: `A Assistente Virtual deixa de saber "${k.titulo}". Não dá para desfazer. Se quiser só parar de usar, desligue a informação.`, botao: 'Excluir', perigo: true }))) return;
      try { await tentar(() => API.excluirItemBase(sb, k.id), 'Informação excluída'); m.fechar(); } catch { /* aviso já exibido */ }
      carregar();
    };
  }

  async function mover(k, passo) {
    const lista = daCategoria(k.categoria), i = lista.indexOf(k), j = i + passo; if (j < 0 || j >= lista.length) return;
    lista.splice(j, 0, lista.splice(i, 1)[0]);
    const mudou = lista.map((x, n) => [x, n + 1]).filter(([x, n]) => x.ordem !== n);
    mudou.forEach(([x, n]) => { x.ordem = n; }); desenhar();
    const alvo = $(`.info[data-id="${k.id}"] [data-mover="${passo}"]`); if (alvo) (alvo.disabled ? $(`.info[data-id="${k.id}"] [data-mover="${-passo}"]`) : alvo).focus();
    try { await Promise.all(mudou.map(([x, n]) => API.salvarItemBase(sb, x.id, { ordem: n }))); } catch (e) { avisar('A nova ordem não foi salva: ' + e.message, 'erro'); carregar(); }
  }

  window.CT.paginas.base = {
    async abrir() {
      barra('Base de conhecimento', `<label class="busca">${ic('busca')}<input type="search" id="base-busca" placeholder="Pesquisar" aria-label="Pesquisar na base" autocomplete="off"></label><button type="button" class="botao botao--primario" id="base-nova">${ic('mais')}<span>Nova informação</span></button>`);
      $('#pagina').innerHTML = `<div class="com-lateral"><nav class="abas" id="base-cats" aria-label="Categorias"></nav><div><p class="intro">A Assistente Virtual só responde com o que está aqui. As mudanças valem na hora. Dentro de cada categoria, ela lê de cima para baixo.</p><div id="base-lista">${carregando}</div></div></div>`;
      $('#base-busca').value = busca; $('#base-busca').oninput = (e) => { busca = e.target.value; desenhar(); };
      $('#base-nova').onclick = () => abrirFormulario(null);
      $('#base-cats').onclick = (e) => { const b = e.target.closest('[data-c]'); if (b) { categoria = b.dataset.c; desenhar(); } };
      const lista = $('#base-lista'), item = (el) => itens.find((k) => k.id === +el.closest('.info').dataset.id);
      lista.onclick = (e) => {
        const n = e.target.closest('[data-novo]'), ed = e.target.closest('[data-editar]'), mv = e.target.closest('[data-mover]');
        if (n) abrirFormulario(null, n.dataset.novo); else if (ed) abrirFormulario(item(ed)); else if (mv) mover(item(mv), +mv.dataset.mover);
      };
      lista.onchange = async (e) => {
        if (!e.target.matches('[role="switch"]')) return;
        const k = item(e.target), v = e.target.checked;
        try { await tentar(() => API.salvarItemBase(sb, k.id, { ativo: v }), v ? 'Informação em uso' : 'Informação desligada'); k.ativo = v; } catch { /* aviso já exibido */ }
        desenhar();
      };
      await carregar();
    },
  };
})();
