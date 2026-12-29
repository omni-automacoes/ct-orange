// A ação falhou (ex.: horário inválido): pede para a IA refazer a resposta
const pedido = $('Montar pedido').first().json;
const resp = $('Ler resposta').first().json;
const res = $('Aplicar ações').first().json;
const body = JSON.parse(JSON.stringify(pedido.body));
body.messages.push({ role: 'assistant', content: resp.bruto });
body.messages.push({ role: 'user', content:
  '[MENSAGEM DO SISTEMA, NÃO É DO LEAD] Sua resposta acima AINDA NÃO FOI ENVIADA porque a ação falhou: ' +
  (res.erros || []).join(' ') +
  ' Reescreva a resposta ao lead levando isso em conta (explique com naturalidade e sugira um horário válido, sem inventar motivo). ' +
  'Só preencha agendar_data_hora se tiver um horário válido confirmado pelo lead; caso contrário use null.' });
return [{ json: { ...pedido, body } }];
