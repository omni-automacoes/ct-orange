// Configuração do painel CT Orange.
// A chave abaixo é a chave PÚBLICA (anon) do Supabase: ela pode ficar no site,
// pois o acesso aos dados só é liberado para quem fizer login.
window.CT_CONFIG = {
  supabaseUrl: 'https://qfknhsbzjspqmwwqlklt.supabase.co',
  supabaseAnonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFma25oc2J6anNwcW13d3Fsa2x0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTUxMzQ4NjIsImV4cCI6MjExMDcxMDg2Mn0.l30bZWgXkNcRmgyi6J45dO6PNuaEVFt10l9KITPfFRI',
  // envio de mensagens escritas pela equipe (exige login; o servidor confere a janela de 24h)
  enviarUrl: 'https://n8n.omniautomacoes.com.br/webhook/ct-orange-painel-enviar',
  fuso: 'America/Sao_Paulo',
  // custo do modelo de IA (US$ por milhão de tokens) — usado na estimativa de custo
  custoEntrada: 0.10,
  custoSaida: 0.50,
  // intervalo de atualização automática (ms)
  atualizarACada: 20000
};
