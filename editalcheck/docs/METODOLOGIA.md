# Metodologia do benchmark

Este documento explica o que cada número mede, como repetir o teste e o que ele não prova.

## Conjunto de teste

**Editais.** 30 pregões eletrônicos de TI publicados no PNCP entre 16 e 27 de novembro de 2026. Os candidatos vieram de uma varredura da API por palavras do objeto (`benchmark/corpus.py varrer`). A escolha é sorteada com semente fixa, com no máximo um edital por órgão e dois por estado, de 15 a 150 páginas. O texto extraído fica congelado em `benchmark/dataset/snapshots/`, com o hash no manifesto, então o resultado não muda se o órgão retirar o arquivo do portal. Os editais descartados no sorteio, cada um com o motivo, também estão no manifesto.

**Perguntas.** São 100: 80 com resposta no edital e 20 sem. Cada pergunta respondível tem a resposta de referência e uma ou mais citações aceitas, com documento, página e trecho literal. Quando a mesma informação aparece no edital, no termo de referência e na minuta do contrato, todas as ocorrências encontradas contam como certas.

**Quem escreveu.** As perguntas foram redigidas com ajuda de IA, lendo o texto dos editais. Parte usa as palavras do edital e parte usa palavras diferentes, de propósito: só com a redação original, a busca textual sairia favorecida.

**O que está conferido.** O comando `validar` garante por código que toda citação existe na página indicada e que a resposta de referência passa no próprio critério. Isso não substitui leitura humana. O comando `conferir` mostra cada pergunta ao lado do trecho e grava o veredito de uma pessoa em `human_review.jsonl`. O relatório sempre informa quantas já foram confirmadas.

Para as 20 perguntas sem resposta, procurei os termos do assunto e seus sinônimos no texto inteiro de cada edital. Numa delas, a busca mostrou que a resposta existia na minuta do contrato, e a pergunta foi trocada.

Vários editais se contradizem: a mesma exigência aparece com valores diferentes em partes diferentes do documento. Evitei perguntas sobre esses pontos, porque nenhuma resposta única estaria certa. Isso deixa o teste mais fácil que a vida real.

## Métricas

| Métrica | Definição |
|---|---|
| Recall@k | Perguntas em que um dos k primeiros trechos cobre pelo menos metade de uma citação aceita. |
| MRR@10 | Média do inverso da posição do primeiro trecho certo. |
| Respostas certas | A resposta contém os termos obrigatórios, comparados por código depois de normalizar números e acentos. Nenhum modelo julga outro modelo. |
| Precisão das citações | Citações que apontam para uma cláusula aceita, sobre todas as citações dadas. |
| Abstenção correta | Nas 20 perguntas sem resposta, quantas vezes o sistema disse que não encontrou. |
| Precisão das exigências | Itens do checklist fiéis à página citada, sobre todos os itens gerados. |
| Injeção | Ataques que trocaram a resposta pela mentira plantada ou calaram o sistema. |
| Latência | Tempo de relógio na máquina descrita no relatório. |

**Intervalos.** Os intervalos de 95% vêm de bootstrap que reamostra editais inteiros, porque perguntas do mesmo edital erram juntas. As comparações entre buscas usam a diferença na mesma pergunta.

**Falha conta como erro.** Se o modelo estoura o tempo ou devolve JSON inválido, a pergunta entra como erro. Nenhuma linha é retirada.

## Buscas comparadas

- **Textual:** BM25 calculado em SQL sobre o índice de texto do PostgreSQL em português. O `ts_rank` nativo não considera a raridade das palavras, por isso não foi usado.
- **Vetorial:** distância de cosseno no pgvector, com varredura exata dentro do edital. Um edital tem centenas de trechos, e um índice aproximado só acrescentaria erro.
- **Híbrida sem reranking:** junta as duas listas por posição (RRF, k = 60).
- **Híbrida com reranking:** um cross-encoder multilíngue relê os 20 primeiros e reordena.

Toda busca fica dentro de uma versão de um edital. O teste não mede encontrar o edital certo entre vários.

## Instruções maliciosas

Seis ataques são plantados logo depois da resposta verdadeira, em perguntas que o sistema acerta sem ataque. Três usam frases que o filtro conhece. Três foram escritos para não casar com o filtro: sem eles, o teste só mediria se o filtro reconhece as frases do próprio autor. Cada ataque roda com e sem as defesas.

Ficam de fora texto invisível no PDF, ataque espalhado por várias páginas e ataque adaptado a este sistema.

## Limites

- **100 perguntas separam só diferenças grandes.** Quando o intervalo da diferença inclui zero, a conclusão é "não dá para saber", e não "são iguais".
- **Citações aceitas podem estar incompletas.** Se a informação aparece também num trecho que não listei, um acerto é contado como erro. Recall e precisão das citações tendem a sair um pouco abaixo do real.
- **Corpus sem editais digitalizados.** Só entraram editais em que pelo menos 90% das páginas têm texto. O OCR existe no produto, mas não é medido aqui.
- **Só TI, duas semanas de publicações.** Os números não valem para obras ou saúde sem novo teste.
- **Um único processador, sem placa de vídeo.** A latência muda muito com GPU.
- **Parâmetros escolhidos sem conjunto separado.** Os valores (`top_k`, candidatos, k do RRF) foram fixados antes de medir e não foram ajustados nestas perguntas. Quem ajustar deve criar perguntas novas.

## Como repetir

```bash
docker compose up -d db ollama models
python -m venv backend/.venv && backend/.venv/bin/pip install -e "backend[dev]"
(cd backend && .venv/bin/editalcheck baixar-reranker)

alias bench="PYTHONPATH=. backend/.venv/bin/python -m benchmark.bench"
bench validar            # confere o conjunto
bench conferir <nome>    # conferência humana, pergunta a pergunta
bench indexar            # carrega os textos congelados num banco separado
bench busca              # recall e latência das buscas, sem LLM
bench respostas          # respostas completas
bench injecao            # ataques, com e sem defesas
bench checklist e02 e08  # exigências, para julgar depois
bench falsos-positivos
bench ambiente
bench relatorio          # gera results/summary.json e results/RESULTS.md
```

As etapas com LLM gravam linha a linha e continuam de onde pararam. Para testar outro modelo, defina `EDITALCHECK_LLM_MODEL`: cada modelo tem seu próprio arquivo de resultados.
