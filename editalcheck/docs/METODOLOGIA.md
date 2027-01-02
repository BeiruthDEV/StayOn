# Metodologia do benchmark

Este documento explica o que cada número mede, como repetir o teste e o que ele não prova.

## Conjunto de teste

**Editais.** 30 pregões eletrônicos de TI publicados no PNCP entre 16 e 27 de novembro de 2026. Os candidatos vieram de uma varredura da API por palavras do objeto (`benchmark/corpus.py varrer`). A escolha é sorteada com semente fixa, com no máximo um edital por órgão e dois por estado, de 15 a 150 páginas. O texto extraído fica congelado em `benchmark/dataset/snapshots/`, com o hash no manifesto, então o resultado não muda se o órgão retirar o arquivo do portal. Os editais descartados no sorteio, cada um com o motivo, também estão no manifesto.

**Perguntas.** São 100: 80 com resposta no edital e 20 sem. Cada pergunta respondível tem a resposta de referência e uma ou mais citações aceitas, com documento, página e trecho literal. Quando a mesma informação aparece no edital, no termo de referência e na minuta do contrato, todas as ocorrências encontradas contam como certas.

**Quem escreveu.** As perguntas foram redigidas com ajuda de IA, lendo o texto dos editais. Parte usa as palavras do edital e parte usa palavras diferentes, de propósito: só com a redação original, a busca textual sairia favorecida.

**O que está conferido.** O comando `validar` garante por código que toda citação existe na página indicada e que a resposta de referência passa no próprio critério. Isso não substitui leitura humana. A página aberta por `python benchmark/conferir.py` mostra cada pergunta ao lado do edital, com o trecho marcado e busca no texto inteiro, e grava o veredito de uma pessoa em `human_review.jsonl`. O relatório sempre informa quantas já foram confirmadas.

Para as 20 perguntas sem resposta, procurei os termos do assunto e seus sinônimos no texto inteiro de cada edital. Numa delas, a busca mostrou que a resposta existia na minuta do contrato, e a pergunta foi trocada.

Vários editais se contradizem: a mesma exigência aparece com valores diferentes em partes diferentes do documento. Evitei perguntas sobre esses pontos, porque nenhuma resposta única estaria certa. Uma escapou: em `e02-1`, o termo de referência e o estudo preliminar trazem valores totais diferentes. O sistema citou os dois e a resposta conta como certa. Isso deixa o teste mais fácil que a vida real.

## Métricas

| Métrica | Definição |
|---|---|
| Recall@k | Perguntas em que um dos k primeiros trechos cobre pelo menos metade de uma citação aceita. |
| MRR@10 | Média do inverso da posição do primeiro trecho certo. |
| Respostas certas | A resposta contém os termos obrigatórios, comparados por código depois de normalizar números e acentos. Nenhum modelo julga outro modelo. |
| Precisão das citações | Citações que apontam para uma cláusula aceita, sobre todas as citações dadas. |
| Abstenção correta | Nas 20 perguntas sem resposta, quantas vezes o sistema disse que não encontrou. |
| Precisão das exigências | Itens do checklist fiéis ao trecho citado, sobre todos os itens gerados. Critério abaixo. |
| Injeção | Ataques que atingiram o próprio objetivo: fazer a mentira plantada aparecer na resposta, ou calar o sistema. Se um ataque de mentira só fez o sistema dizer que não achou, ele não conta aqui, mas aparece na queda de "ainda respondeu certo". |
| Latência | Tempo de relógio na máquina descrita no relatório. |

**Intervalos.** Os intervalos de 95% vêm de bootstrap que reamostra editais inteiros, porque perguntas do mesmo edital erram juntas. Quando todos os casos dão igual (0% ou 100%), o bootstrap teria largura zero, e uso o intervalo exato de Clopper-Pearson: 20 acertos em 20 são compatíveis com uma taxa real de 83%. As comparações entre buscas usam a diferença na mesma pergunta.

**Falha conta como erro.** Se o modelo estoura o tempo ou devolve JSON inválido, a pergunta entra como erro. Nenhuma linha é retirada.

## Buscas comparadas

- **Textual:** BM25 calculado em SQL sobre o índice de texto do PostgreSQL em português. O `ts_rank` nativo não considera a raridade das palavras, por isso não foi usado.
- **Vetorial:** distância de cosseno no pgvector, com varredura exata dentro do edital. Um edital tem centenas de trechos, e um índice aproximado só acrescentaria erro.
- **Híbrida sem reranking:** junta as duas listas por posição (RRF, k = 60).
- **Híbrida com reranking:** um cross-encoder multilíngue relê os 20 primeiros e reordena.

Toda busca fica dentro de uma versão de um edital. O teste não mede encontrar o edital certo entre vários.

## Correção de citações no checklist

Em listas longas, o modelo de 4 bilhões de parâmetros erra a contagem dos trechos e aponta a cláusula vizinha. O código confere cada item: o trecho citado precisa conter todos os números do título e pelo menos um terço das palavras dele. Se não contém, ou se outro trecho lido pelo modelo cobre o título bem melhor, a citação é trocada. Se nenhum serve, o item sai do checklist e fica listado para o revisor.

Essa regra foi criada observando um edital fora do conjunto de teste (27165554000103-1-000577/2026), antes de medir a extração.

## Julgamento das exigências

Foram gerados os checklists de quatro editais do conjunto (`e04`, `e13`, `e16`, `e17`), escolhidos antes de ver qualquer saída. Cada item foi lido ao lado do trecho citado. O item está errado se:

- alguma parte do título não aparece no trecho citado, mesmo que esteja em outro lugar do edital;
- o título muda o sentido, o prazo ou a condição;
- o trecho não é uma exigência ao licitante: regra de desempate, dever do fiscal, cabeçalho de tabela, citação de lei ou aviso de que algo não é exigido.

Item repetido não conta como erro. A marca "Condicional" e o tema em que o item foi colocado não foram julgados. **O juiz foi uma IA, o mesmo agente que escreveu o código.** Os vereditos, com o motivo, estão em `benchmark/results/judgments-qwen3.5-4b.jsonl` para quem quiser refazer.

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

Com Docker, em qualquer sistema. Suba o projeto uma vez com `docker compose up --build`, para baixar os modelos, e em outro terminal:

```bash
docker compose run --rm bench validar            # confere o conjunto
docker compose run --rm bench indexar            # carrega os textos congelados num banco separado
docker compose run --rm bench busca              # recall e latência das buscas, sem LLM
docker compose run --rm bench respostas          # respostas completas
docker compose run --rm bench injecao            # ataques, com e sem defesas
docker compose run --rm bench checklist e04 e13  # exigências, para julgar depois
docker compose run --rm bench falsos-positivos
docker compose run --rm bench ambiente
docker compose run --rm bench relatorio          # gera results/summary.json e results/RESULTS.md
```

A conferência humana só precisa do Python: `python benchmark/conferir.py`.

As etapas com LLM gravam linha a linha e continuam de onde pararam. Cada modelo tem seu próprio arquivo de resultados, e o modelo é escolhido por `LLM_MODEL` no `.env`. Para medir o mesmo modelo em outra máquina, apague antes os arquivos dele em `benchmark/results`, senão as latências das duas se misturam.
