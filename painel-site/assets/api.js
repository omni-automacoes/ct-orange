// Camada de dados do painel: todas as consultas ao Supabase ficam aqui.
(function (g) {
  const ok = async (p) => {
    const { data, error } = await p;
    if (error && /horario_lotado/.test(error.message)) throw new Error('esse horário já está completo na agenda.');
    if (error) throw new Error(error.message);
    return data;
  };
  // o Supabase devolve no máximo 1000 linhas por vez: busca as páginas seguintes até acabar
  const todas = async (consulta) => {
    const linhas = [];
    for (let de = 0; ; de += 1000) { const parte = await ok(consulta().range(de, de + 999)); linhas.push(...parte); if (parte.length < 1000) return linhas; }
  };

  g.CTAPI = {
    // ---------- autenticação ----------
    entrar: (sb, email, senha) => sb.auth.signInWithPassword({ email, password: senha }),
    sair: (sb) => sb.auth.signOut(),
    sessao: async (sb) => (await sb.auth.getSession()).data.session,

    // ---------- configurações ----------
    configuracoes: async (sb) => {
      const rows = await ok(sb.from('configuracoes').select('chave,valor'));
      return Object.fromEntries(rows.map((r) => [r.chave, r.valor]));
    },
    salvarConfig: async (sb, pares) => {
      for (const [chave, valor] of pares) await ok(sb.from('configuracoes').update({ valor }).eq('chave', chave));
    },

    // ---------- visão geral ----------
    resumo: async (sb, desdeISO) => {
      const [leads, ags] = await Promise.all([
        todas(() => sb.from('leads').select('id,status,ia_ativa,ja_treina,origem,created_at').gte('created_at', desdeISO).order('id')),
        // Day Passes pedidos ou marcados dentro do período
        todas(() => sb.from('agendamentos').select('id,status,lead_id,data_hora,created_at').or(`created_at.gte.${desdeISO},data_hora.gte.${desdeISO}`).order('id')),
      ]);
      return { leads, ags };
    },
    // mensagens que os leads mandaram no período (só o horário)
    movimento: (sb, desdeISO) => todas(() => sb.from('mensagens').select('id,created_at').eq('direcao', 'entrada').gte('created_at', desdeISO).order('id')),
    proximosAgendamentos: (sb, limite = 6) => ok(
      sb.from('agendamentos').select('id,data_hora,status,lead_id,leads(nome,nome_whatsapp,telefone)')
        .in('status', ['solicitado', 'agendado']).gte('data_hora', new Date(Date.now() - 3600000).toISOString())
        .order('data_hora').limit(limite)),
    // esperando a equipe: pediu atendente e ainda não foi respondido, ou respondeu enquanto a IA está pausada
    precisamAtencao: async (sb) => {
      const campos = 'id,nome,nome_whatsapp,telefone,status,ia_ativa,ultima_msg_lead_em,ultima_msg_ia_em';
      const [humanos, pausados, falhas] = await Promise.all([
        ok(sb.from('leads').select(campos).eq('status', 'pediu_humano').limit(200)),
        ok(sb.from('leads').select(campos).eq('ia_ativa', false).limit(200)),
        ok(sb.from('mensagens').select('id,lead_id,created_at,leads(nome,nome_whatsapp,telefone)').eq('status_envio', 'erro').gte('created_at', new Date(Date.now() - 3 * 86400000).toISOString()).order('id', { ascending: false }).limit(20)),
      ]);
      const esperando = [...humanos, ...pausados.filter((l) => l.status !== 'pediu_humano')].filter(g.CTAPI.esperaEquipe)
        .sort((a, b) => new Date(b.ultima_msg_lead_em || 0) - new Date(a.ultima_msg_lead_em || 0));
      return { esperando, falhas };
    },
    esperaEquipe: (l) => {
      const leadPorUltimo = new Date(l.ultima_msg_lead_em || 0) > new Date(l.ultima_msg_ia_em || 0);
      return l.status === 'pediu_humano' ? l.ia_ativa || leadPorUltimo : !l.ia_ativa && leadPorUltimo;
    },

    // ---------- conversas ----------
    leads: (sb) => ok(sb.from('leads').select('*').order('updated_at', { ascending: false }).limit(1000)),
    ultimasMensagens: (sb) => ok(sb.from('mensagens').select('lead_id,direcao,autor,tipo,conteudo,status_envio,created_at').order('id', { ascending: false }).limit(600)),
    lead: async (sb, id) => (await ok(sb.from('leads').select('*').eq('id', id)))[0],
    mensagens: (sb, leadId) => ok(sb.from('mensagens').select('id,direcao,autor,tipo,conteudo,status_envio,erro,created_at').eq('lead_id', leadId).order('id')),
    agendamentosDoLead: (sb, leadId) => ok(sb.from('agendamentos').select('id,data_hora,status,pessoas,created_at').eq('lead_id', leadId).order('created_at', { ascending: false })),
    atualizarLead: (sb, id, campos) => ok(sb.from('leads').update(campos).eq('id', id).select('id')),

    // mensagem escrita pela equipe: passa pelo N8N, que confere o login e a janela de 24h antes de enviar
    enviarMensagem: async (sb, leadId, texto) => {
      const { data } = await sb.auth.getSession();
      if (!data.session) throw new Error('Entre no painel novamente para enviar mensagens.');
      let r;
      try {
        r = await fetch(g.CT_CONFIG.enviarUrl, { method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + data.session.access_token },
          body: JSON.stringify({ lead_id: leadId, texto }) });
      } catch { throw new Error('Sem resposta do servidor. Confira na conversa se a mensagem saiu antes de enviar de novo.'); }
      const j = await r.json().catch(() => ({}));
      if (!j.ok) { const e = new Error(j.motivo || 'Não foi possível enviar a mensagem.'); e.codigo = j.codigo; throw e; }
      return j;
    },

    // ---------- agendamentos ----------
    agendamentos: (sb, filtro) => {
      let q = sb.from('agendamentos').select('id,data_hora,status,pessoas,lead_id,leads(nome,nome_whatsapp,telefone,ja_treina)');
      if (filtro === 'proximos') q = q.in('status', ['solicitado', 'agendado']).gte('data_hora', new Date(Date.now() - 6 * 3600000).toISOString()).order('data_hora');
      else if (filtro === 'passados') q = q.lt('data_hora', new Date().toISOString()).gte('data_hora', new Date(Date.now() - 14 * 86400000).toISOString()).order('data_hora', { ascending: false });
      else q = q.order('data_hora', { ascending: false }).limit(300);
      return ok(q);
    },
    // tudo que aparece na agenda entre duas datas (cancelados e remarcados não ocupam horário)
    agendaEntre: (sb, de, ate) => ok(sb.from('agendamentos').select('id,data_hora,status,pessoas,lead_id,leads(nome,nome_whatsapp,telefone,ja_treina)')
      .in('status', ['solicitado', 'agendado', 'compareceu', 'faltou']).gte('data_hora', de).lt('data_hora', ate).order('data_hora')),
    // horários bloqueados pela equipe (vagas vazio = horário inteiro)
    bloqueiosEntre: (sb, de, ate) => ok(sb.from('bloqueios').select('id,inicio,fim,vagas,motivo').lt('inicio', ate).gt('fim', de).order('inicio')),
    criarBloqueio: (sb, b) => ok(sb.from('bloqueios').insert(b).select('id')),
    apagarBloqueio: (sb, id) => ok(sb.from('bloqueios').delete().eq('id', id)),
    // pedidos cuja data passou sem ninguém confirmar
    diariasVencidas: (sb) => ok(sb.from('agendamentos').select('id,data_hora,status,pessoas,lead_id,leads(nome,nome_whatsapp,telefone,ja_treina)')
      .eq('status', 'solicitado').lt('data_hora', new Date(Date.now() - 6 * 3600000).toISOString()).order('data_hora', { ascending: false }).limit(50)),
    atualizarAgendamento: (sb, id, status) => ok(sb.from('agendamentos').update({ status }).eq('id', id).select('id')),

    // ---------- base de conhecimento ----------
    base: (sb) => ok(sb.from('base_conhecimento').select('*').order('ordem').order('id')),
    criarItemBase: async (sb, item) => (await ok(sb.from('base_conhecimento').insert(item).select('*')))[0],
    salvarItemBase: (sb, id, campos) => ok(sb.from('base_conhecimento').update(campos).eq('id', id).select('id')),
    excluirItemBase: (sb, id) => ok(sb.from('base_conhecimento').delete().eq('id', id)),
  };
})(typeof window !== 'undefined' ? window : globalThis);
