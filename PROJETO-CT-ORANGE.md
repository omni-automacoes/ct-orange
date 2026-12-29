# CT Orange — Agente de Atendimento IA (WhatsApp)

Status: **pronto e testado em MODO TESTE** (nada é enviado ao WhatsApp até a configuração da Meta).

## 1. Como funciona

```
Lead (anúncio Meta) → WhatsApp Cloud API → N8N "Receber Mensagens"
   → áudio: transcrição (OpenAI gpt-4o-mini-transcribe)   imagem: descrição (Claude Haiku 5.5)
   → espera 15 s para juntar mensagens seguidas
   → N8N "Agente IA" (Claude Haiku 5.5, saída JSON com mensagens + ações)
        → banco valida a ação (horário de funcionamento, data futura); se falhar, a IA refaz a resposta antes de enviar
   → N8N "Enviar Mensagem" (uma por vez, na ordem) → registra tudo no Supabase
   → N8N "Notificar Equipe" (WhatsApp da equipe + planilha Google) quando agenda, remarca, cancela ou pede humano
N8N "Lembretes e Follow-ups" (a cada 10 min): lembrete do agendamento e pós-visita (só das 6h às 23h, chave `janela_lembretes`) e follow-ups (1h, 20h, 3 dias; das 8h às 21h, chave `janela_envio`)
Painel do cliente: leads, conversas, agendamentos, base de conhecimento e configurações
```

## 2. Onde está cada coisa

| Item | Onde |
|---|---|
| Banco | Supabase, projeto **CT Orange** (`qfknhsbzjspqmwwqlklt`) |
| Pasta no N8N | **CT ORANGE** |
| Receber mensagens (webhook da Meta) | `🟢CT Orange \| WhatsApp - Receber Mensagens` (`ogq1pr4XZ9dhPAzr`) |
| Agente IA | `🟢CT Orange \| Comercial - Agente IA` (`gKqEzHXFt8GvfnEz`) |
| Enviar mensagem | `🟢CT Orange \| WhatsApp - Enviar Mensagem` (`6naJpuS8tloL0U5X`) |
| Notificar equipe | `🟢CT Orange \| Operação - Notificar Equipe` (`uhe9CrSfyMSXSwST`) |
| Lembretes e follow-ups | `🟢CT Orange \| Comercial - Lembretes e Follow-ups` (`7oZ4qpZxP8pj7XTt`) |
| Resposta da equipe pelo painel | `🟢CT Orange \| Painel - Enviar Mensagem da Equipe` (`GKdKYrQyGcMQ3RoL`, script `codigo/build_envio_humano.js`). O banco confere login e janela de 24h (`preparar_envio_humano`) e pausa a IA na conversa; ela só volta em "Ligar a Assistente" |
| Entregue e lido no painel | o workflow Receber Mensagens lê os avisos da Meta (`codigo/extrair_status.js`) e grava em `mensagens.status_envio` pela função `atualizar_status_envio` (enviado → entregue → lido, ou erro). Vale para mensagens enviadas a partir de 29/12/2026 |
| Painel de atendimento | **https://ctorange.visimarketing.com.br** (CNAME na Hostinger para a Vercel; https://ct-orange.vercel.app também funciona; publicado do GitHub omni-automacoes/ct-orange, pasta `painel-site/`; configuração em `vercel.json`). Refeito em 29/12/2026: um arquivo por página em `painel-site/assets/`, conversas no formato do WhatsApp, base de conhecimento com popup, configurações em abas |
| Painel antigo (desativado em 23/12/2026) | workflow `Suw3pepDQKBUGX9l` no N8N, inativo |
| Prévia temporária do painel (desativada) | workflow `na2Pufw9EpyG1lg0`, inativo |
| Login do painel (teste) | arquivo `ACESSO-PAINEL.txt` nesta pasta |
| Planilha de agendamentos (teste) | https://docs.google.com/spreadsheets/d/1Y7sh7pon5LP7f0cwWSbldVKk82wIsd6hL6wG3u6fa0Q |
| Erros | caem no workflow "Omni \| Operação - Notificar Erros" (Telegram) |
| Código-fonte dos workflows | pasta `codigo/` (scripts `build_*.js` recriam/atualizam os workflows) |

Credenciais N8N usadas: `Anthropic (OMNI AUTOMAÇÃO)`, `OpenAI - Omni Automações`, `Google Sheets`, `Supabase - CT Orange` (nova), `WhatsApp Cloud API - CT Orange` (nova, **token a preencher**).

## 3. Checklist para colocar no ar

1. **Meta / WhatsApp Cloud API**
   - Business Manager do cliente verificado, número novo (que não esteja em uso no WhatsApp), app no developers.facebook.com com o produto WhatsApp.
   - Gerar **token permanente** (usuário do sistema) e colar no N8N, credencial `WhatsApp Cloud API - CT Orange`: valor `Bearer SEU_TOKEN`.
   - Webhook do app: URL `https://n8n.omniautomacoes.com.br/webhook/ct-orange-whatsapp`, token de verificação `ctorange_verifica_2026`, assinar o campo **messages**.
   - Adicionar a forma de pagamento do cliente na conta do WhatsApp.
2. **Templates** — criados pela API na conta do CT Orange House (script `codigo/criar_templates.js`). Usados só fora da janela de 24h. Em 29/12/2026 foram enviadas para análise as versões com o termo "Day Pass"; até a aprovação, a configuração `templates` usa as antigas (`ct_lembrete_diaria`, `ct_followup`, `ct_pos_visita`):

   | Nome | Categoria | Texto |
   |---|---|---|
   | `ct_lembrete_day_pass` | Utilidade | Oi, {{1}}! Passando para lembrar do seu Day Pass no CT Orange House {{2}}. Traga documento e roupa de treino. Te esperamos! 💪 |
   | `ct_followup_day_pass` | Marketing | Oi, {{1}}! Seu Day Pass no CT Orange House continua disponível. Quer conhecer a nossa estrutura? É só responder esta mensagem que a gente combina o melhor dia. |
   | `ct_pos_visita_day_pass` | Utilidade | Oi, {{1}}! Conseguiu vir usar o seu Day Pass no CT Orange House? Conta pra gente como foi o treino! |
   | `ct_aviso_equipe` (em uso) | Marketing | Aviso da Assistente Virtual do CT Orange House: {{1}}.<br>Lead: {{2}}<br>WhatsApp: {{3}}<br>Quando: {{4}}<br>Veja a conversa completa no painel de atendimento. |

   O aviso à equipe usa template porque a equipe não conversa com o número. Para evitar esse custo, a equipe pode mandar um "oi" ao número uma vez por dia (abre a janela), ou trocar o aviso para o WhatsApp de automação da Omni.
3. **Painel → Configurações**
   - WhatsApp (Phone Number ID e nomes dos modelos): só no banco, tabela `configuracoes`, chaves `whatsapp` e `templates`; não aparece no painel.
   - Avisos: números da equipe e ID da planilha real (pode reaproveitar a de teste).
   - Avisos: trocar os 2 números provisórios (do Rodrigo, para teste) pelos WhatsApps da Emilly e da Keyla.
   - **Base de conhecimento**: completa com os dados reais (endereço, horário, preço, estrutura e Day Pass).
4. **Desligar o modo de teste** (Painel → Configurações → Funcionamento) e rodar a bateria real com 1–2 celulares.
5. Criar o login definitivo do cliente e trocar a senha do usuário de teste.
6. No anúncio da Meta, usar o objetivo "mensagens para o WhatsApp" apontando para o número novo.

## 4. Regras do agente (resumo)

- **Abertura natural (desde 27/11/2026):** não há mais texto fixo. A IA cumprimenta de forma curta e natural, adapta ao que o lead escreveu, apresenta a academia em no máximo uma frase e pergunta se a pessoa já treina ou vai começar. Ajustável em `codigo/montar_pedido.js` (passo 1), publicando com `build_w2.js`.
- **Fluxo de confirmação (25/11/2026):** a IA só anota dia, horário e nome e avisa a equipe; quem confirma é a **Emilly (diurno)** ou a **Keyla (noturno)**. O pedido nasce como `solicitado` ("Aguardando confirmação") e vira `agendado` ("Confirmado") no botão **Confirmar** do painel (Agendamentos). Lembrete e pós-visita só saem para confirmados.
- Passo 2 com os textos do cliente (já treina / vai iniciar) → oferece o **Day Pass** (o termo "diária grátis" não é mais usado) → pega dia/horário → pede o nome → "Anotado" numa única mensagem, com endereço, documento/roupa e maiores de 18.
- Preço (21/12/2026): "temos planos a partir de R$ 189,90, treinando 3x na semana, para dar o start nos treinos". O valor vem da base de conhecimento (item "Valores"), editável no painel.
- Não repete informações já enviadas, faz uma pergunta por vez, varia as palavras.
- Só diz que agendou/remarcou/cancelou quando realmente fez; se a data pedida for contraditória ou ambígua, confirma com o lead antes de agendar.
- Responde preço com o valor da base e puxa o Day Pass; não negocia nem fecha plano.
- Só agenda dentro do horário de funcionamento (validado no banco); remarca e cancela.
- **Agenda (29/12/2026):** cada Day Pass ocupa 1 hora e cabem até 2 pessoas por horário (2 profissionais; chave `vagas_por_horario`), mesmo antes da confirmação da equipe (status `solicitado`, `agendado` e `compareceu` ocupam; cancelar, remarcar ou faltar libera). Duas pessoas juntas vão num pedido só, pelo mesmo chat (`agendamentos.pessoas`); grupo de 3 ou mais vai para a equipe. A trava é do banco (gatilho `t_trava_horario`), então leads ao mesmo tempo não passam do limite. A equipe bloqueia horários pela agenda do painel (tabela `bloqueios`; `vagas` vazio = horário inteiro). A IA recebe os horários ocupados e oferece os 2 livres mais próximos, sem dizer o motivo. O último horário é 1 hora antes de fechar. Teste: `codigo/teste_agenda.js` (apaga os próprios leads; os testes também ocupam horário, então apague os leads da `bateria.js` logo depois de rodar).
- Pede humano / aluno atual / fora do escopo: avisa a equipe e diz que ela entra em contato (não passa telefone).
- Sem interesse: agradece e não insiste (para os follow-ups).
- Não inventa: se não está na base, encaminha para a recepção.
- Pós-visita: registra compareceu/faltou; se faltou, remarca; se compareceu, não oferece outro Day Pass.

## 5. Custos estimados (medidos nos testes)

- IA (Claude Haiku 5.5): **~US$ 0,0006 por resposta**. Uma conversa completa sai por menos de US$ 0,005. Com 300 leads/mês, menos de US$ 2.
- Transcrição de áudio: centavos por mês.
- Supabase: plano gratuito. N8N: instância da Omni. Painel: Vercel, a partir do GitHub.
- Meta: respostas dentro de 24h são grátis; leads de anúncio têm janela grátis de 72h. Pagos: templates fora da janela (lembrete, follow-up 3, avisos à equipe). Conferir a tabela da Meta para o Brasil.

## 6. Testes realizados

- Banco: registro e deduplicação de mensagens, contexto, validação de horário (passado, madrugada, dia fechado), agendar, remarcar, cancelar, pedir humano, rotinas (lembrete, pós-visita, follow-ups 1 e 2, "sem resposta"), segurança (anônimo bloqueado, cadastro público desligado).
- N8N: envio simulado e envio real com token inválido (erro registrado sem quebrar); planilha Google; verificação do webhook da Meta; agrupamento de mensagens; ordem das mensagens; correção automática quando o banco recusa o agendamento; rotinas sem repetição.
- Painel: 14 testes de dados/permissões, todas as abas, layout de celular.
- Painel novo (29/12/2026): cerca de 70 verificações de tela com dados fictícios (login, conversas, base, configurações, agenda), larguras de 360 a 1920 px, e o fluxo real de envio e resposta com contatos fictícios.
- Bateria final: 16 cenários + 2 refeitos (resultados em `codigo/testes/`), todos com comportamento correto.
- 20/11: 10 baterias completas de 20 cenários (rodadas 45, 47–55; a 46 foi anulada por reaproveitar telefones). Últimas 6 rodadas: 20/20 sem falha, nota 8,2–8,4. Corrigido no caminho: IA às vezes ficava sem resposta (limite de tokens 2000 → 8000), confirmação que terminava em pergunta, pergunta "já treina?" repetida, >3 balões, insistir no Day Pass quando pedem humano.

## 7. Limitações conhecidas

- O painel antigo (servido pelo N8N) não guarda o login ao recarregar; o painel novo, hospedado no subdomínio, guarda.
- A equipe responde só com texto pelo painel (sem áudio, foto ou arquivo) e só até 24h depois da última mensagem do lead (regra do WhatsApp). Fora disso, o envio é bloqueado.
- Dados de teste (telefones `5500000000…`) continuam no banco e no bucket `testes` do Supabase. Apagar antes de entrar em produção.
