/* CT Orange House: configurações, em abas. As mudanças ficam num rascunho até salvar. */
(function () {
  'use strict';
  const { API, sb, $, $$, esc, ic, dica, barra, chave, avisar, tentar, confirmar, estado } = window.CT;

  const ABAS = [
    ['funcionamento', 'Funcionamento', 'relogio'], ['equipe', 'Avisos da equipe', 'sino'], ['lembretes', 'Lembrete e visita', 'agenda'],
    ['retomada', 'Retomar contato', 'retomar'],
  ];
  const DIAS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
  const CHAVES = ['horario_funcionamento', 'numeros_equipe', 'textos', 'followup_minutos', 'lembrete_horas_antes', 'posvisita_horas_depois', 'janela_envio', 'janela_lembretes'];
  const PADRAO = { horario_funcionamento: {}, numeros_equipe: [], textos: {}, followup_minutos: [60], lembrete_horas_antes: 3, posvisita_horas_depois: 2, janela_envio: ['08:00', '21:00'], janela_lembretes: ['06:00', '23:00'] };
  let aba = 'funcionamento', r = null; // r = rascunho
  const copia = (x) => JSON.parse(JSON.stringify(x));
  const original = (k) => estado.cfg[k] ?? PADRAO[k];
  const mudadas = () => (r ? CHAVES.filter((k) => JSON.stringify(r[k]) !== JSON.stringify(original(k))) : []);
  const novoRascunho = () => { r = Object.fromEntries(CHAVES.map((k) => [k, copia(original(k))])); };
  const marcar = () => { const n = mudadas().length; const b = $('#salvar'); if (b) b.hidden = !n; };

  // ---------------------------------------------------------------- pedaços
  const bloco = (titulo, texto, corpo) => `<section class="bloco ajuste"><header class="bloco__topo"><div><h2>${titulo}</h2>${texto ? `<p>${texto}</p>` : ''}</div></header><div class="ajuste__corpo">${corpo}</div></section>`;
  const VARS = { nome: ['{nome_virgula}', 'Nome'], hora: ['{hora}', 'Horário'], quando: ['{quando}', 'Dia'] };
  const formatarPrevia = (t) => esc(t).replace(/\*(\S(?:[^*\n]*\S)?)\*/g, '<strong>$1</strong>');
  const previa = (t) => formatarPrevia(String(t).split('{nome_virgula}').join(', Ana').split('{hora}').join('19:00').split('{quando}').join('hoje')) || '<em>Escreva o texto para ver como fica</em>';
  // editor de mensagem com botões de variável e prévia ao lado
  const editor = (id, texto, vars) => `<div class="editor"><div><textarea class="campo__input" id="${id}" rows="4" aria-label="Texto da mensagem">${esc(texto)}</textarea>
      <div class="editor__vars"><span>Inserir:</span>${vars.map((v) => `<button type="button" class="botao botao--pequeno" data-var="${VARS[v][0]}" data-em="${id}">${VARS[v][1]}</button>`).join('')}</div></div>
      <div class="editor__previa" aria-label="Como a pessoa recebe"><div class="msg msg--sai msg--cauda"><div class="msg__texto" id="${id}-previa">${previa(texto)}</div></div></div></div>`;
  function ligarEditor(id, gravarTexto) {
    const t = $('#' + id), p = $(`#${id}-previa`);
    t.oninput = () => { gravarTexto(t.value); p.innerHTML = previa(t.value); marcar(); };
    $$(`[data-em="${id}"]`).forEach((b) => (b.onclick = () => { t.setRangeText(b.dataset.var, t.selectionStart, t.selectionEnd, 'end'); t.focus(); t.oninput(); }));
  }
  // minutos <-> "3 dias", "20 horas"
  const UNID = [[1440, 'dias'], [60, 'horas'], [1, 'minutos']];
  const partes = (min) => { const u = UNID.find(([f]) => min >= f && min % f === 0) || UNID[2]; return [min / u[0], u[0]]; };

  // quando sai a mensagem de um Day Pass às 21h (a mesma regra do banco: fora do horário, espera a próxima abertura)
  function exemploVisita() {
    const min = (h) => +h.slice(0, 2) * 60 + +h.slice(3, 5), [ini, fim] = r.janela_lembretes, h = r.posvisita_horas_depois;
    if (!ini || !fim || ini >= fim || !(h >= 1 && h <= 24)) return '';
    const certo = 21 * 60 + h * 60; let dia = Math.floor(certo / 1440), t = certo % 1440; const espera = t < min(ini) || t >= min(fim);
    if (espera) { if (t >= min(fim)) dia++; t = min(ini); }
    const hora = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
    return `Exemplo: para um Day Pass às 21:00, a mensagem sai às <strong>${hora(t)}</strong> ${['do mesmo dia', 'do dia seguinte', 'dois dias depois'][dia]}${espera ? `, porque às ${hora(certo % 1440)} o envio já está fechado` : ''}.`;
  }

  // ---------------------------------------------------------------- abas
  const conteudo = {
    funcionamento() {
      const teste = estado.cfg.modo_teste !== false, h = r.horario_funcionamento;
      const modo = (classe, ligado, titulo, texto, itens, botao) => `<article class="modo modo--${classe} ${ligado ? 'modo--ligado' : ''}"><header><h3>${titulo}</h3>${ligado ? '<span class="modo__agora">Ligado agora</span>' : ''}</header>
          <p>${texto}</p><ul>${itens.map((x) => `<li>${x}</li>`).join('')}</ul>${ligado ? '' : `<button type="button" class="botao" id="cfg-modo">${botao}</button>`}</article>`;
      return bloco('Envio de mensagens', 'Escolha se as mensagens saem de verdade pelo WhatsApp. A troca vale na hora, para todas as conversas.', `<div class="modos">${
        modo('real', !teste, 'Atendimento real', 'Para o dia a dia da academia.', ['A Assistente Virtual responde os leads no WhatsApp.', 'Lembretes, retomadas e respostas da equipe chegam para a pessoa.', 'A equipe recebe no WhatsApp os avisos de Day Pass e de quem pediu atendente.'], 'Ativar atendimento real')}${
        modo('teste', teste, 'Modo de teste', 'Para conferir as respostas sem enviar nada a ninguém.', ['Quem escrever para a academia <strong>fica sem resposta</strong> no WhatsApp.', 'A Assistente continua escrevendo as respostas, mas elas aparecem só neste painel.', 'A equipe não recebe avisos no WhatsApp. Os pedidos ficam só no painel.', 'O que foi escrito durante o teste não é enviado depois.'], 'Mudar para teste')}</div>`)
        + bloco('Horário de funcionamento', 'A Assistente só anota Day Passes dentro destes horários. Para fechar à meia-noite, use 00:00.', `<div class="horarios">${DIAS.map((d, i) => {
          const f = (h[i + 1] || [])[0]; return `<div class="horario" data-dia="${i + 1}">${chave('', !!f, d)}${f ? `<span class="horario__faixa"><input class="campo__input" type="time" value="${esc(f[0])}" data-p="0" aria-label="${d}, abre às"><span>às</span><input class="campo__input" type="time" value="${esc(f[1])}" data-p="1" aria-label="${d}, fecha às"></span>
            <button type="button" class="botao-icone" data-copiar aria-label="Copiar o horário de ${d} para todos os dias"${dica('Copiar para todos os dias')}>${ic('copiar')}</button>` : '<span class="apagado">Fechado</span>'}</div>`; }).join('')}</div>`);
    },
    equipe() {
      return bloco('Quem recebe os avisos', 'Cada número recebe no WhatsApp os pedidos de Day Pass, trocas de horário, cancelamentos e pedidos de atendente.', `<div class="numeros">${r.numeros_equipe.map((n, i) => `<div class="numero"><input class="campo__input" type="tel" inputmode="tel" data-n="${i}" value="${esc(mascara(n))}" placeholder="(12) 99999-9999" aria-label="WhatsApp ${i + 1}"><button type="button" class="botao-icone" data-tirar="${i}" aria-label="Remover ${esc(mascara(n)) || 'número'}">${ic('lixo')}</button></div>`).join('') || '<p class="apagado">Ninguém está recebendo os avisos. Os pedidos aparecem só neste painel.</p>'}</div>
        <button type="button" class="botao" id="cfg-add-numero">${ic('mais')}Adicionar número</button>`);
    },
    lembretes() {
      return bloco('Horário de envio', 'Lembretes e mensagens depois da visita só saem neste intervalo, entre 6h e 23h. O que cair fora dele espera e sai na próxima abertura.', `<div class="frase"><span>Das</span><input class="campo__input" type="time" min="06:00" max="23:00" id="cfg-lem-0" value="${esc(r.janela_lembretes[0])}" aria-label="Enviar a partir de"><span>às</span><input class="campo__input" type="time" min="06:00" max="23:00" id="cfg-lem-1" value="${esc(r.janela_lembretes[1])}" aria-label="Enviar até"></div>`)
        + bloco('Lembrete do Day Pass', 'Vai para quem está com o Day Pass confirmado.', `<div class="frase"><span>Enviar</span><input class="campo__input" type="number" min="1" max="24" id="cfg-lemb-h" value="${esc(r.lembrete_horas_antes)}" aria-label="Horas antes"><span>horas antes. Day Passes bem cedo recebem o lembrete na noite anterior.</span></div>${editor('txt-lembrete', r.textos.lembrete || '', ['nome', 'quando', 'hora'])}`)
        + bloco('Depois da visita', 'Pergunta como foi o treino e ajuda a remarcar quem faltou.', `<div class="frase"><span>Enviar</span><input class="campo__input" type="number" min="1" max="24" id="cfg-pos-h" value="${esc(r.posvisita_horas_depois)}" aria-label="Horas depois"><span>horas depois do horário do Day Pass</span></div><p class="campo__ajuda" id="cfg-pos-ex">${exemploVisita()}</p>${editor('txt-pos', r.textos.posvisita || '', ['nome', 'quando'])}`)
        + avisoModelo();
    },
    retomada() {
      const n = r.followup_minutos.length;
      return bloco('Horário de envio', 'As mensagens de retomada só saem neste intervalo. Lembretes e visitas têm o próprio horário, na aba Lembrete e visita.', `<div class="frase"><span>Das</span><input class="campo__input" type="time" id="cfg-jan-0" value="${esc(r.janela_envio[0])}" aria-label="Enviar a partir de"><span>às</span><input class="campo__input" type="time" id="cfg-jan-1" value="${esc(r.janela_envio[1])}" aria-label="Enviar até"></div>`)
        + r.followup_minutos.map((min, i) => { const [v, u] = partes(min); return bloco(`${i + 1}ª mensagem`, i ? '' : 'Vai para quem parou de responder antes de pedir o Day Pass. Se a pessoa responder, a contagem recomeça.', `<div class="frase"><span>Enviar</span><input class="campo__input" type="number" min="1" value="${v}" data-fv="${i}" aria-label="Quantidade"><select class="campo__input" data-fu="${i}" aria-label="Unidade">${UNID.map(([f, nome]) => `<option value="${f}" ${f === u ? 'selected' : ''}>${nome}</option>`).join('')}</select><span>depois da última mensagem da pessoa</span>${n > 1 && i === n - 1 ? `<span class="espaco"></span><button type="button" class="botao botao--pequeno" id="cfg-tirar-f">${ic('lixo')}Remover</button>` : ''}</div>${editor('txt-f' + i, (r.textos.followup || [])[i] || '', ['nome'])}`); }).join('')
        + (n < 3 ? `<button type="button" class="botao" id="cfg-add-f">${ic('mais')}Adicionar mensagem</button>` : '') + avisoModelo();
    },
  };
  const avisoModelo = () => `<p class="nota">${ic('info')}<span>Estes textos valem até 24 horas depois da última mensagem da pessoa. Passado esse prazo, o WhatsApp só aceita o modelo aprovado na Meta, que tem um texto fixo.</span></p>`;
  const mascara = (n) => { const d = String(n || '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, ''); const m = d.match(/^(\d{2})(\d{4,5})(\d{4})$/); return m ? `(${m[1]}) ${m[2]}-${m[3]}` : String(n || ''); };
  const numero = (v) => { const d = String(v).replace(/\D/g, ''); return d.length === 10 || d.length === 11 ? '55' + d : d; };

  const ligar = {
    funcionamento() {
      $('#cfg-modo').onclick = async () => {
        const real = estado.cfg.modo_teste !== false;
        if (!(await confirmar(real ? { titulo: 'Ativar o atendimento real?', texto: 'A Assistente Virtual passa a enviar mensagens de verdade pelo WhatsApp para os leads.', botao: 'Ativar' }
          : { titulo: 'Mudar para o modo de teste?', texto: 'Os leads ficam sem resposta no WhatsApp, e a equipe sem avisos, até o atendimento real ser ativado de novo.', botao: 'Mudar para teste', perigo: true }))) return;
        try { await tentar(() => API.salvarConfig(sb, [['modo_teste', !real]]), real ? 'Atendimento real ativado' : 'Modo de teste ligado'); } catch { return; }
        estado.cfg.modo_teste = !real; $('#faixa-teste').hidden = real; desenhar();
      };
      $$('.horario').forEach((l) => {
        const d = l.dataset.dia, h = r.horario_funcionamento;
        $('[role="switch"]', l).onchange = (e) => { h[d] = e.target.checked ? [copia(((estado.cfg.horario_funcionamento || {})[d] || [])[0] || ['06:00', '22:00'])] : []; marcar(); desenhar(); $(`.horario[data-dia="${d}"] [role="switch"]`).focus(); };
        $$('[data-p]', l).forEach((i) => (i.oninput = () => { h[d][0][+i.dataset.p] = i.value; marcar(); }));
        const c = $('[data-copiar]', l); if (c) c.onclick = () => { for (let i = 1; i <= 7; i++) h[i] = copia(h[d]); marcar(); desenhar(); avisar('Horário copiado para todos os dias. Falta salvar.'); };
      });
    },
    equipe() {
      $$('[data-n]').forEach((i) => { i.oninput = () => { r.numeros_equipe[+i.dataset.n] = numero(i.value); marcar(); }; i.onblur = () => { i.value = mascara(r.numeros_equipe[+i.dataset.n]); }; });
      $$('[data-tirar]').forEach((b) => (b.onclick = () => { r.numeros_equipe.splice(+b.dataset.tirar, 1); marcar(); desenhar(); }));
      $('#cfg-add-numero').onclick = () => { r.numeros_equipe.push(''); marcar(); desenhar(); $$('[data-n]').pop().focus(); };
    },
    lembretes() {
      $('#cfg-lemb-h').oninput = (e) => { r.lembrete_horas_antes = +e.target.value; marcar(); };
      const exemplo = () => { $('#cfg-pos-ex').innerHTML = exemploVisita(); };
      $('#cfg-pos-h').oninput = (e) => { r.posvisita_horas_depois = +e.target.value; marcar(); exemplo(); };
      [0, 1].forEach((i) => ($('#cfg-lem-' + i).oninput = (e) => { r.janela_lembretes[i] = e.target.value; marcar(); exemplo(); }));
      ligarEditor('txt-lembrete', (v) => { r.textos.lembrete = v; }); ligarEditor('txt-pos', (v) => { r.textos.posvisita = v; });
    },
    retomada() {
      [0, 1].forEach((i) => ($('#cfg-jan-' + i).oninput = (e) => { r.janela_envio[i] = e.target.value; marcar(); }));
      r.textos.followup = r.textos.followup || [];
      r.followup_minutos.forEach((__, i) => {
        const q = $(`[data-fv="${i}"]`), u = $(`[data-fu="${i}"]`); q.oninput = u.onchange = () => { r.followup_minutos[i] = Math.round(+q.value * +u.value); marcar(); };
        ligarEditor('txt-f' + i, (v) => { r.textos.followup[i] = v; });
      });
      const t = $('#cfg-tirar-f'), a = $('#cfg-add-f');
      if (t) t.onclick = () => { r.followup_minutos.pop(); r.textos.followup.length = r.followup_minutos.length; marcar(); desenhar(); };
      if (a) a.onclick = () => { r.followup_minutos.push(Math.max(...r.followup_minutos) + 1440); r.textos.followup.push(''); marcar(); desenhar(); $('#txt-f' + (r.followup_minutos.length - 1)).focus(); };
    },
  };

  // devolve [aba, seletor, mensagem] do primeiro problema
  function problema() {
    const h = r.horario_funcionamento;
    for (let d = 1; d <= 7; d++) { const f = (h[d] || [])[0]; if (f && (!f[0] || !f[1] || (f[1] !== '00:00' && f[0] >= f[1]))) return ['funcionamento', `.horario[data-dia="${d}"] [data-p="1"]`, `${DIAS[d - 1]}: o fechamento precisa ser depois da abertura.`]; }
    const i = r.numeros_equipe.findIndex((n) => !/^\d{12,13}$/.test(n)); if (i >= 0) return ['equipe', `[data-n="${i}"]`, r.numeros_equipe[i] ? 'Número incompleto. Use o DDD e o número, como (12) 99999-9999.' : 'Preencha o número ou remova a linha vazia.'];
    if (new Set(r.numeros_equipe).size !== r.numeros_equipe.length) return ['equipe', '[data-n]', 'O mesmo número está repetido.'];
    const hora = (v) => Number.isInteger(v) && v >= 1 && v <= 24;
    if (!hora(r.lembrete_horas_antes)) return ['lembretes', '#cfg-lemb-h', 'O lembrete precisa ser entre 1 e 24 horas antes.'];
    if (!hora(r.posvisita_horas_depois)) return ['lembretes', '#cfg-pos-h', 'A mensagem depois da visita precisa ser entre 1 e 24 horas depois.'];
    const [li, lf] = r.janela_lembretes;
    if (!li || li < '06:00') return ['lembretes', '#cfg-lem-0', 'Lembretes e visitas só podem sair a partir das 6h.'];
    if (!lf || lf > '23:00') return ['lembretes', '#cfg-lem-1', 'Lembretes e visitas só podem sair até as 23h.'];
    if (li >= lf) return ['lembretes', '#cfg-lem-1', 'O fim do horário de envio precisa ser depois do começo.'];
    if (!(r.textos.lembrete || '').trim()) return ['lembretes', '#txt-lembrete', 'Escreva o texto do lembrete.'];
    if (!(r.textos.posvisita || '').trim()) return ['lembretes', '#txt-pos', 'Escreva a mensagem depois da visita.'];
    if (!r.janela_envio[0] || !r.janela_envio[1] || r.janela_envio[0] >= r.janela_envio[1]) return ['retomada', '#cfg-jan-1', 'O fim do horário de envio precisa ser depois do começo.'];
    for (let k = 0; k < r.followup_minutos.length; k++) {
      const m = r.followup_minutos[k];
      if (!(m >= 1)) return ['retomada', `[data-fv="${k}"]`, `${k + 1}ª mensagem: informe o tempo.`];
      if (k && m <= r.followup_minutos[k - 1]) return ['retomada', `[data-fv="${k}"]`, `A ${k + 1}ª mensagem precisa sair depois da ${k}ª.`];
      if (!((r.textos.followup || [])[k] || '').trim()) return ['retomada', '#txt-f' + k, `Escreva o texto da ${k + 1}ª mensagem.`];
    }
    return null;
  }
  async function salvar() {
    const p = problema();
    if (p) { if (aba !== p[0]) { aba = p[0]; history.replaceState(null, '', '#/config/' + aba); desenhar(); } avisar(p[2], 'erro'); const c = $(p[1]); if (c) c.focus(); return; }
    const ks = mudadas(), b = $('#cfg-salvar'); b.disabled = true;
    try { await tentar(() => API.salvarConfig(sb, ks.map((k) => [k, r[k]])), 'Configurações salvas'); ks.forEach((k) => { estado.cfg[k] = copia(r[k]); }); } catch { /* aviso já exibido; o rascunho continua */ }
    b.disabled = false; marcar();
  }

  function desenhar() {
    $('#cfg-abas').innerHTML = ABAS.map(([id, nome, icone]) => `<a href="#/config/${id}" class="${aba === id ? 'ativo' : ''}" ${aba === id ? 'aria-current="page"' : ''}>${ic(icone)}${nome}</a>`).join('');
    const atual = $('#cfg-abas .ativo'); if (atual && innerWidth <= 860) atual.scrollIntoView({ inline: 'center', block: 'nearest' });
    $('#cfg-conteudo').innerHTML = conteudo[aba](); ligar[aba](); marcar();
  }
  addEventListener('beforeunload', (e) => { if (mudadas().length) e.preventDefault(); });

  const valida = (a) => (ABAS.some((x) => x[0] === a) ? a : 'funcionamento');
  window.CT.paginas.config = {
    async abrir(param) {
      aba = valida(param); barra('Configurações', `<button type="button" class="botao botao--pequeno so-celular" id="cfg-sair">${ic('sair')}Sair</button>`); $('#cfg-sair').onclick = window.CT.sair;
      $('#pagina').innerHTML = `<div class="com-lateral com-lateral--config"><nav class="abas" id="cfg-abas" aria-label="Seções das configurações"></nav><div class="cfg" id="cfg-conteudo"></div></div>
        <div class="salvar" id="salvar" hidden><span>Você tem mudanças não salvas.</span><button type="button" class="botao" id="cfg-desfazer">Desfazer</button><button type="button" class="botao botao--primario" id="cfg-salvar">Salvar</button></div>`;
      if (!mudadas().length) { await window.CT.carregarConfig(); novoRascunho(); }
      if (!$('#cfg-abas')) return; // saiu da página enquanto carregava
      $('#cfg-salvar').onclick = salvar; $('#cfg-desfazer').onclick = () => { novoRascunho(); desenhar(); };
      desenhar();
    },
    trocar(param) { aba = valida(param); $('#pagina').scrollTop = 0; desenhar(); },
  };
})();
