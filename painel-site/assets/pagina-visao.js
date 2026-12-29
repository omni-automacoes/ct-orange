/* CT Orange House: visão geral */
(function () {
  'use strict';
  const { API, sb, CFG, TZ, $, esc, fmt, fmtHora, fmtDia, fmtLista, nomeLead, STATUS, selo, avatar, dica, iDica, barra, segmentos, vazio, carregando, contarAtencao, ler, gravar, plural, estado } = window.CT;
  const DIA = 86400000, NOMES = { 1: 'ontem até esta hora', 7: 'nos 7 dias anteriores', 30: 'nos 30 dias anteriores', 90: 'nos 90 dias anteriores' };
  let periodo = ler('periodo', 7), ultimo = '', cache = null;
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

  // começo do período: meia-noite de hoje ou do primeiro dia da janela (assim cada dia do gráfico é inteiro)
  const inicio = (dias) => {
    const k = new Date(new Date().toLocaleString('en-US', { timeZone: TZ }));
    return Math.floor((Date.now() - (k.getHours() * 3600 + k.getMinutes() * 60 + k.getSeconds()) * 1000) / 1000) * 1000 - (dias - 1) * DIA;
  };

  // funil na horizontal: uma faixa contínua cuja altura é proporcional ao número de pessoas em cada etapa
  function funil(etapas) {
    const total = etapas[0][2], alt = etapas.map((e) => Math.max(1, (e[2] / total) * 48));
    const faixa = (escala) => {
      const h = alt.map((a) => Math.max(0.8, a * escala)), lado = (s, ida) => {
        const p = h.map((a, i) => [i * 100, 50 + s * a]), x = (i) => i * 100;
        return (ida ? [1, 2, 3] : [3, 2, 1]).map((i) => { const [a, b] = ida ? [i - 1, i] : [i, i - 1], de = x(i) + (ida ? -34 : 34), ate = x(i) + (ida ? 34 : -34); return `L${de} ${p[a][1]}C${x(i)} ${p[a][1]} ${x(i)} ${p[b][1]} ${ate} ${p[b][1]}`; }).join('');
      };
      return `M0 ${50 - h[0]}${lado(-1, true)}L400 ${50 - h[3]}L400 ${50 + h[3]}${lado(1, false)}L0 ${50 + h[0]}Z`;
    };
    return `<div class="funil"><svg class="funil__faixa" viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id="cor-funil" x1="0" x2="1"><stop offset="0" stop-color="#d9480f"/><stop offset=".55" stop-color="#f26419"/><stop offset="1" stop-color="#ffb066"/></linearGradient></defs>
        ${[[1, 0.26], [0.72, 0.45], [0.44, 1]].map(([e, o]) => `<path d="${faixa(e)}" fill="url(#cor-funil)" opacity="${o}"/>`).join('')}</svg>
      <ol>${etapas.map(([nome, curto, v, um, varios], i) => { const sai = i < 3 ? v - etapas[i + 1][2] : 0; return `<li><div class="funil__topo"><span class="funil__nome">${nome === curto ? nome : `<span class="funil__longo">${nome}</span><span class="funil__curto">${curto}</span>`}</span><strong>${v}</strong><small>${i ? Math.round((v / total) * 100) + '%<span class="funil__longo"> dos leads</span>' : 'no período'}</small></div>
        <span class="funil__sai">${sai > 0 ? `${sai} ${sai === 1 ? um : varios}` : ''}</span></li>`; }).join('')}</ol></div>`;
  }

  // ---------------------------------------------------------------- pedaços
  const cartao = (classe, titulo, ajuda, corpo, lado = '') => `<section class="bloco ${classe}"><header class="bloco__topo"><h2>${titulo}${ajuda ? iDica(ajuda) : ''}</h2>${lado}</header>${corpo}</section>`;
  // barras deitadas: nome, barra proporcional e número
  const barras = (itens, total) => `<ul class="barras">${itens.map(([nome, n]) => `<li><span>${nome}</span><i${dica(`${n} de ${total} (${pct(n, total)}%)`)}><b style="width:${total ? (n / total) * 100 : 0}%"></b></i><strong>${n}</strong></li>`).join('')}</ul>`;
  // colunas com eixo; series = [[nome, classe, valores]], rotulos = [curto (vazio = não mostra), completo]
  function colunas(rotulos, series, resumo, unidade) {
    const maior = Math.max(1, ...series.flatMap((s) => s[2]));
    const passo = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000].find((p) => maior / p <= 4) || Math.ceil(maior / 4), topo = Math.ceil(maior / passo) * passo;
    const linhas = Array.from({ length: topo / passo + 1 }, (_, i) => i * passo);
    return `<div class="grafico" role="img" aria-label="${esc(resumo)}">
        <div class="grafico__area">${linhas.map((v) => `<span class="grafico__linha" style="bottom:${(v / topo) * 100}%"><small>${v}</small></span>`).join('')}
          <div class="grafico__colunas">${rotulos.map(([, completo], i) => `<div class="grafico__col"${dica(`${completo}: ${series.map((s) => unidade(s, s[2][i])).join(', ')}`)}>${series.map((s) => `<i class="${s[1]}" style="height:${(s[2][i] / topo) * 100}%"></i>`).join('')}</div>`).join('')}</div></div>
        <div class="grafico__rotulos" aria-hidden="true">${rotulos.map(([curto]) => `<span>${curto}</span>`).join('')}</div></div>
      <div class="so-leitor"><table><caption>${esc(resumo)}</caption><tr><th>Quando</th>${series.map((s) => `<th>${s[0]}</th>`).join('')}</tr>${rotulos.map(([, c], i) => `<tr><td>${c}</td>${series.map((s) => `<td>${s[2][i]}</td>`).join('')}</tr>`).join('')}</table></div>`;
  }

  // ---------------------------------------------------------------- contas
  const hora = (() => { const f = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: '2-digit', hourCycle: 'h23' }); return (d) => +f.format(new Date(d)); })();
  // as fatias do gráfico: horas de hoje, dias ou semanas
  function fatias(ini) {
    if (periodo === 1) return Array.from({ length: 24 }, (_, h) => ({ de: ini + h * 3600000, ate: ini + (h + 1) * 3600000, curto: h % 3 ? '' : h + 'h', completo: `Das ${h}h às ${h + 1}h` }));
    const tam = periodo === 90 ? 7 : 1, n = Math.ceil(periodo / tam), dm = { day: '2-digit', month: '2-digit' };
    return Array.from({ length: n }, (_, i) => {
      const de = ini + i * tam * DIA, ate = de + tam * DIA, d = fmt(de + 1000, dm), ds = fmt(de + 1000, { weekday: 'short' }).replace('.', '');
      const mostra = periodo === 7 || (n - 1 - i) % (periodo === 30 ? 5 : 3) === 0;
      return { de, ate, curto: !mostra ? '' : periodo === 7 ? `${ds} ${d.slice(0, 2)}` : d, completo: tam === 7 ? `De ${d} a ${fmt(Math.min(ate - 1000, Date.now()), dm)}` : `${ds}, ${d}` };
    });
  }

  async function mensagens(ini) { // lista grande: relida no máximo a cada 2 minutos
    if (!cache || cache.ini !== ini || Date.now() - cache.em > 120000) cache = { ini, em: Date.now(), dados: await API.movimento(sb, new Date(ini).toISOString()) };
    return cache.dados;
  }

  async function desenhar() {
    const alvo = $('#visao'); if (!alvo) return;
    const p = periodo, ini = inicio(p), agora = Date.now(), iniAntes = ini - p * DIA, fimAntes = agora - p * DIA;
    let r, prox, at, msgs;
    try { [r, prox, at, msgs] = await Promise.all([API.resumo(sb, new Date(iniAntes).toISOString()), API.proximosAgendamentos(sb, 5), API.precisamAtencao(sb), mensagens(ini)]); }
    catch (e) { if (alvo.isConnected && !ultimo) alvo.innerHTML = vazio('alerta', 'Não foi possível carregar os números. ' + esc(e.message)); return; }
    if (!alvo.isConnected || p !== periodo) return;
    contarAtencao(at.esperando.length);

    const entre = (campo, de, ate) => (x) => { const t = new Date(x[campo]).getTime(); return t >= de && t < ate; };
    const fatiar = (de, ate) => {
      const leads = r.leads.filter(entre('created_at', de, ate)), ids = new Set(leads.map((l) => l.id));
      const pedidos = r.ags.filter(entre('created_at', de, ate)), visitas = r.ags.filter(entre('data_hora', de, ate));
      const pessoas = (lista) => new Set(lista.map((a) => a.lead_id)).size, st = (s) => visitas.filter((a) => a.status === s).length;
      return { leads, pedidos, pediram: pessoas(pedidos), novosPediram: pessoas(pedidos.filter((a) => ids.has(a.lead_id))), novosVieram: pessoas(r.ags.filter((a) => ids.has(a.lead_id) && a.status === 'compareceu')), vieram: st('compareceu'), faltaram: st('faltou') };
    };
    const h = fatiar(ini, agora + 1), a = fatiar(iniAntes, fimAntes), { leads } = h;
    const aConfirmar = h.pedidos.filter((x) => x.status === 'solicitado').length;
    const conv = pct(h.novosPediram, leads.length);

    // variação contra o período anterior; sem movimento antes, não há o que comparar
    const compara = a.leads.length + a.pedidos.length > 0;
    const varia = (n, antes, pts = '') => { if (!compara) return ''; const d = n - antes; return `<span class="var ${d > 0 ? 'var--sobe' : d < 0 ? 'var--desce' : ''}"${dica(`${antes}${pts ? '%' : ''} ${NOMES[p]}`)}>${d > 0 ? '↑' : d < 0 ? '↓' : '='}${d ? ' ' + Math.abs(d) + pts : ''}</span>`; };
    const kpi = (rot, val, sub, ajuda, v = '') => `<div class="kpi"><span class="kpi__rotulo">${rot}${iDica(ajuda)}</span><span class="kpi__valor"><strong>${val}</strong>${v}</span><span class="kpi__sub">${sub}</span></div>`;

    const conversaram = leads.filter((l) => l.status !== 'novo').length;
    const etapas = [['Leads', 'Leads', leads.length, 'não conversou', 'não conversaram'], ['Conversaram', 'Conversaram', conversaram, 'não pediu Day Pass', 'não pediram Day Pass'],
      ['Pediram Day Pass', 'Pediram Day Pass', h.novosPediram, 'ainda não veio', 'ainda não vieram'], ['Compareceram', 'Vieram', h.novosVieram]];
    const atencao = [
      ...at.esperando.map((l) => ({ l, id: l.id, sub: l.status === 'pediu_humano' && l.ia_ativa ? 'Pediu um atendente' : 'Respondeu e espera a equipe', quando: l.ultima_msg_lead_em })),
      ...at.falhas.map((f) => ({ l: f.leads, id: f.lead_id, sub: 'Mensagem não entregue', quando: f.created_at, falha: true })),
    ];

    // movimento no tempo
    const fs = fatias(ini), porFatia = (lista) => fs.map((f) => lista.filter(entre('created_at', f.de, f.ate)).length);
    const sLeads = porFatia(leads), sPed = porFatia(h.pedidos);
    const un = { Leads: ['lead', 'leads'], Pedidos: ['pedido de Day Pass', 'pedidos de Day Pass'], Mensagens: ['mensagem', 'mensagens'] };
    const unidade = (s, n) => plural(n, ...un[s[0]]);
    const tMov = { 1: 'Movimento de hoje', 90: 'Movimento por semana' }[p] || 'Movimento por dia';
    const movimento = leads.length + h.pedidos.length ? colunas(fs.map((f) => [f.curto, f.completo]), [['Leads', 'cor-a', sLeads], ['Pedidos', 'cor-b', sPed]], `${tMov}: leads que chegaram e pedidos de Day Pass`, unidade) : vazio('conversas', 'Nenhum lead chegou neste período.');

    // horários em que as pessoas escrevem
    const recebidas = msgs, porHora = Array(24).fill(0);
    recebidas.forEach((m) => { porHora[hora(m.created_at)]++; });
    const pico = porHora.indexOf(Math.max(...porHora));

    const conta = (f) => leads.filter(f).length;
    const situacao = ['em_conversa', 'solicitado', 'agendado', 'compareceu', 'faltou', 'pediu_humano', 'sem_resposta', 'perdido'].map((s) => [STATUS[s], conta((l) => l.status === s || (s === 'em_conversa' && l.status === 'novo'))]);
    const nada = vazio('conversas', 'Nenhum lead chegou neste período.');

    const html = `
      <section class="bloco kpis" aria-label="Números do período">
        ${kpi('Leads novos', leads.length, p === 1 ? 'hoje' : `${(leads.length / p).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} por dia`, 'Pessoas que mandaram a primeira mensagem no período.', varia(leads.length, a.leads.length))}
        ${kpi('Pediram Day Pass', h.pediram, aConfirmar ? `<a href="#/agenda" class="link">${aConfirmar} para confirmar</a>` : 'nenhum para confirmar', 'Leads que passaram dia e horário para o Day Pass.', varia(h.pediram, a.pediram))}
        ${kpi('Conversão', conv + '%', 'dos leads pediram Day Pass', 'Quantos dos leads novos pediram o Day Pass.', a.leads.length >= 5 ? varia(conv, pct(a.novosPediram, a.leads.length), ' pts') : '')}
        ${kpi('Compareceram', h.vieram, h.vieram + h.faltaram ? `${pct(h.vieram, h.vieram + h.faltaram)}% de presença, ${plural(h.faltaram, 'falta', 'faltas')}` : 'nenhuma presença registrada', 'Day Passes do período marcados como Compareceu. A presença considera só quem veio ou faltou.', varia(h.vieram, a.vieram))}
      </section>
      <div class="inicio">
        ${cartao('l3', 'Próximos Day Passes', '', prox.length ? `<ul class="linhas">${prox.map((x) => `<li><a class="linha" href="#/conversas/${esc(x.lead_id)}">
            <span class="linha__data"><strong>${fmtHora(x.data_hora)}</strong><small>${/^(Hoje|Amanhã)$/.test(fmtDia(x.data_hora)) ? fmtDia(x.data_hora) : esc(fmt(x.data_hora, { weekday: 'short', day: '2-digit', month: '2-digit' }).replace('.', ''))}</small></span>
            <span class="linha__nome">${esc(nomeLead(x.leads))}</span>${selo(x.status, true)}</a></li>`).join('')}</ul>` : vazio('agenda', 'Nenhum Day Pass marcado para os próximos dias.'), '<a class="link" href="#/agenda">Ver todos</a>')}
        ${cartao('l3', 'Esperando a equipe', 'Quem pediu um atendente, quem respondeu com a Assistente pausada e mensagens que não foram entregues.', atencao.length ? `<ul class="linhas">${atencao.slice(0, 5).map((x) => `<li><a class="linha" href="#/conversas/${esc(x.id)}">${avatar(x.l)}
            <span class="linha__nome">${esc(nomeLead(x.l))}<small class="${x.falha ? 'erro' : ''}">${x.sub}</small></span><time>${esc(fmtLista(x.quando))}</time></a></li>`).join('')}</ul>` : vazio('check', 'Ninguém esperando. Tudo respondido.'), atencao.length > 5 ? `<a class="link" href="#/conversas">Ver ${atencao.length}</a>` : '')}
        ${cartao('l4', tMov, '', movimento, '<ul class="legenda"><li class="cor-a">Leads</li><li class="cor-b">Pedidos de Day Pass</li></ul>')}
        ${cartao('l2', 'Etapa dos leads', 'Em que ponto está hoje cada lead que chegou no período.', leads.length ? barras(situacao, leads.length) : nada)}
        ${cartao('l6', 'Do primeiro contato à visita', 'Acompanha as pessoas que chegaram no período escolhido, da primeira mensagem até o Day Pass.', leads.length ? funil(etapas) : nada)}
        ${cartao('l3', 'Horários mais movimentados', 'Mensagens que os leads mandaram em cada hora do dia, somando o período.', recebidas.length ? `<p class="destaque">Pico das <strong>${pico}h às ${pico + 1}h</strong></p>` + colunas(porHora.map((_, i) => [i % 6 ? '' : i + 'h', `Das ${i}h às ${i + 1}h`]), [['Mensagens', 'cor-b', porHora]], 'Mensagens recebidas por hora do dia', unidade) : vazio('relogio', 'Nenhuma mensagem recebida neste período.'))}
        ${cartao('l3', 'Quem são os leads', '', leads.length ? `<h3>De onde vieram</h3>${barras([['Anúncio', conta((l) => l.origem)], ['Mensagem direta', conta((l) => !l.origem)]], leads.length)}<h3>Experiência com treino</h3>${barras([['Já treina', conta((l) => l.ja_treina === true)], ['Vai começar', conta((l) => l.ja_treina === false)], ['Não informou', conta((l) => l.ja_treina == null)]], leads.length)}` : nada)}
      </div>`;
    if (html === ultimo && alvo.children.length > 1) return; // nada mudou: não mexe na tela
    ultimo = html; alvo.innerHTML = html;
  }

  window.CT.paginas.visao = {
    async abrir() {
      ultimo = '';
      barra('Visão geral', segmentos('seg-periodo', [[1, 'Hoje'], [7, '7 dias'], [30, '30 dias'], [90, '90 dias']], periodo, 'Período'));
      $('#seg-periodo').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; periodo = +b.dataset.v; gravar('periodo', periodo); $('#seg-periodo').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b)); desenhar(); };
      $('#pagina').innerHTML = `<div id="visao">${carregando}</div>`;
      estado.timers.push(setInterval(() => { if (!document.hidden) desenhar(); }, CFG.atualizarACada));
      await desenhar();
    },
  };
})();
