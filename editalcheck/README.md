# EditalCheck

Triagem de editais de licitação publicados no PNCP. O sistema importa o edital oficial, lista as exigências com a página e o trecho original, mostra o que mudou entre versões e espera uma pessoa revisar cada item antes de aprovar o checklist.

Roda inteiro na sua máquina, com modelos abertos e sem API paga.

**O que ele não faz:** não declara nenhuma empresa habilitada e não envia proposta.

[Vídeo de demonstração](docs/demo.mp4) · [Resultados completos](benchmark/results/RESULTS.md) · [Metodologia](docs/METODOLOGIA.md)

![Exigência do checklist ao lado da página original do edital, com o trecho marcado](docs/checklist.png)

## Resultados

<!-- RESULTADOS -->

## Como funciona

```mermaid
flowchart LR
  P[API do PNCP] --> I[Importação: PDF, DOCX, ZIP e OCR]
  I --> S[Cláusulas com página e posição]
  S --> DB[(PostgreSQL + pgvector)]
  DB --> B[Busca híbrida: BM25, vetores e reranking]
  B --> A[Agentes em LangGraph]
  A --> V[Verificação por código]
  V --> H{Revisão humana}
  H --> C[Checklist aprovado]
  DB --> D[Comparação de versões]
  DB --> M[Servidor MCP, só leitura]
```

Decisões que mais pesam:

- **O modelo não escreve citação.** Ele recebe trechos numerados e devolve só os números. O texto citado e a página saem do banco, então não há como inventar um trecho.
- **Número sem apoio derruba a resposta.** Se a resposta diz "30 dias" e nenhum trecho citado traz 30, o sistema responde que não encontrou.
- **Aprovar é ato de uma pessoa.** O grafo do checklist para numa interrupção do LangGraph e só continua quando todos os itens foram revisados. Nem a API interna nem o MCP oferecem outro caminho.
- **Comparação de versões sem modelo.** O diff é feito cláusula a cláusula e separa mudança de prazo, valor e quantidade. Exigências já levantadas cujo trecho sumiu aparecem em destaque.
- **Edital é texto de terceiros.** O conteúdo entra delimitado, trechos com cara de instrução ao modelo são omitidos e avisados, e o modelo não tem nenhuma ferramenta à disposição enquanto lê o documento.

## Rodar

Precisa de Docker e de cerca de 12 GB de disco. Os modelos pedem por volta de 6 GB de RAM livre.

```bash
docker compose up --build
```

Na primeira vez, os modelos são baixados (uns 4 GB). Depois abra <http://localhost:3000> e cole o link de um edital do [PNCP](https://pncp.gov.br/app/editais).

Com placa NVIDIA:

```bash
docker compose -f docker-compose.yml -f docker-compose.gpu.yml up --build
```

Se o Ollama já roda na sua máquina, a porta 11434 está ocupada. Crie um arquivo `.env` com `OLLAMA_PORT=11500`. `DB_PORT`, `API_PORT` e `WEB_PORT` funcionam do mesmo jeito.

Para trocar os modelos, defina `LLM_MODEL` e `EMBED_MODEL` no `.env`. Depois de trocar o de embeddings, rode `docker compose exec api editalcheck reindexar`.

### Linha de comando

```bash
docker compose exec api editalcheck procurar "notebook" --uf SC
docker compose exec api editalcheck importar 10635424000186-1-000289/2026
docker compose exec api editalcheck perguntar 10635424000186-1-000289/2026 "Qual é o prazo de entrega?"
```

### Claude Code e outros agentes (MCP)

O arquivo `.mcp.json` já registra o servidor: com os containers no ar, abra o Claude Code nesta pasta.

| Ferramenta | O que faz |
|---|---|
| `listar_editais` | Lista os editais importados |
| `buscar_evidencias` | Devolve trechos literais com documento e página |
| `recuperar_prazos` | Prazos do PNCP e do texto, com a origem |
| `obter_checklist` | Checklist e estado da revisão |
| `comparar_versoes` | Alterações entre duas versões |

Todas são só de leitura.

## Desenvolvimento

```bash
docker compose up -d db ollama models
python -m venv backend/.venv && backend/.venv/bin/pip install -e "backend[dev]"
cd backend
.venv/bin/editalcheck migrar && .venv/bin/editalcheck baixar-reranker
.venv/bin/uvicorn editalcheck.api.main:app --reload      # http://localhost:8000/docs
.venv/bin/pytest                                          # usa o banco editalcheck_test, sem LLM
cd ../frontend && npm ci && npm run dev                   # http://localhost:3000
```

O OCR de páginas digitalizadas usa o Tesseract com o pacote de português (`tesseract-ocr-por`). Ele já vem na imagem Docker.

| Pasta | Conteúdo |
|---|---|
| `backend/src/editalcheck/pncp` | Cliente da API do PNCP |
| `backend/src/editalcheck/ingest` | Extração, OCR, divisão em cláusulas, prazos e classificação dos anexos |
| `backend/src/editalcheck/retrieval` | BM25, vetores, fusão e reranking |
| `backend/src/editalcheck/agent` | Perguntas, checklist e defesas contra instruções maliciosas |
| `backend/src/editalcheck/versions` | Comparação entre versões |
| `frontend` | Interface em Next.js |
| `benchmark` | Corpus congelado, perguntas, métricas e resultados |

## Limites conhecidos

- **Não há login.** O nome de quem revisa é declarado, não autenticado. Use só em máquina própria ou rede confiável.
- **O checklist pode deixar exigências de fora.** O benchmark mede se os itens gerados estão certos, e não se a lista está completa.
- **Editais digitalizados dependem do OCR**, e o benchmark não mede esse caso.
- **Tabelas viram texto corrido.** Em planilhas de itens, a relação entre coluna e valor pode se perder.
- **O filtro de instruções maliciosas é uma camada, não uma garantia.** Texto invisível no PDF não é tratado.
