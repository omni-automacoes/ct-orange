# CT Orange House · Assistente Virtual (WhatsApp)

Agente de IA que atende os leads do CT Orange House pelo WhatsApp oficial (Cloud API), agenda a diária grátis e avisa a equipe. Feito pela Omni Automações.

- **Fluxos:** N8N da Omni (pasta "CT ORANGE"), recriados pelos scripts `codigo/build_*.js`.
- **Banco:** Supabase, projeto "CT Orange".
- **Painel do cliente:** site estático em `painel-site/` (instruções em `painel-site/LEIA-ME.txt`).
- **Documentação completa:** [`PROJETO-CT-ORANGE.md`](PROJETO-CT-ORANGE.md).

## Pastas

| Pasta | O que tem |
|---|---|
| `codigo/` | Scripts que montam os workflows do N8N, o roteiro da IA (`montar_pedido.js`), as proteções antes do envio (`final.js`) e a bateria de testes (`bateria.js`) |
| `codigo/testes/` | Resultados das baterias de testes (conversas simuladas) |
| `painel-site/` | Painel de atendimento (HTML, CSS e JS) |
| `painel/` | Painel antigo, servido pelo N8N (a desativar) |
| `fluxo-atendimento/` | Imagem do fluxo de atendimento para apresentar ao cliente |

## Variáveis de ambiente

Os scripts leem as chaves do ambiente, nunca do código: `N8N_URL`, `N8N_KEY`, `SB_URL`, `SB_REF`, `SB_PAT`, `SB_SR` e `META_TOKEN`. Nenhuma delas fica neste repositório.
