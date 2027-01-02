# Resultados

Arquivo gerado por `python -m benchmark.bench relatorio`. Não edite à mão.

- Corpus: 30 editais de TI do PNCP, 2166 páginas
- Perguntas: 100 (80 com resposta, 20 sem resposta)
- Perguntas confirmadas por uma pessoa: 0 de 100
- Máquina: Intel(R) Xeon(R) Processor @ 2.60GHz, 4 núcleos, sem placa de vídeo
- Modelos: qwen3.5:4b, granite-embedding:278m, mmarco-mMiniLMv2-L12-H384-v1 (Ollama 0.40.26)
- Os ataques e os checklists rodaram depois, em outra máquina da nuvem: Xeon de 2,10 GHz, 4 núcleos, sem placa de vídeo.

Entre parênteses, o intervalo de 95% por bootstrap que reamostra editais inteiros.

## Busca

| Busca | Recall@1 | Recall@3 | Recall@5 | Recall@10 | MRR@10 | p50 | p95 |
|---|---|---|---|---|---|---|---|
| Textual (BM25) | 52,5% (43% a 63%) | 72,5% (63% a 82%) | 77,5% (67% a 87%) | 88,8% (81% a 95%) | 0.65 | 10 ms | 19 ms |
| Vetorial | 32,5% (22% a 43%) | 53,8% (41% a 66%) | 68,8% (56% a 80%) | 78,8% (69% a 88%) | 0.46 | 30 ms | 53 ms |
| Híbrida sem reranking | 47,5% (35% a 60%) | 73,8% (63% a 84%) | 81,2% (73% a 89%) | 83,8% (75% a 92%) | 0.62 | 45 ms | 79 ms |
| Híbrida com reranking | 73,8% (63% a 85%) | 90,0% (83% a 96%) | 91,2% (85% a 96%) | 92,5% (87% a 98%) | 0.82 | 1181 ms | 1487 ms |

Diferença de Recall@5 na mesma pergunta:

| Comparação | Diferença | Ganha | Perde |
|---|---|---|---|
| Híbrida com reranking contra Textual (BM25) | +13,8 p.p. (+5 a +23) | 13 | 2 |
| Híbrida com reranking contra Vetorial | +22,5 p.p. (+12 a +34) | 19 | 1 |
| Híbrida com reranking contra Híbrida sem reranking | +10,0 p.p. (+3 a +17) | 9 | 1 |
| Híbrida sem reranking contra Textual (BM25) | +3,8 p.p. (-6 a +13) | 9 | 6 |
| Vetorial contra Textual (BM25) | -8,8 p.p. (-24 a +5) | 10 | 17 |

Recall@5 por tipo de pergunta:

| Tipo | n | Textual (BM25) | Vetorial | Híbrida sem reranking | Híbrida com reranking |
|---|---|---|---|---|---|
| tecnica | 22 | 86% | 86% | 95% | 100% |
| prazo | 25 | 64% | 60% | 72% | 96% |
| condicao | 10 | 90% | 70% | 80% | 70% |
| valor | 13 | 62% | 62% | 69% | 77% |
| habilitacao | 10 | 100% | 60% | 90% | 100% |

## Respostas com qwen3.5-4b

| Busca | n | Certas | Erradas | Não achou | Abstenção correta | Precisão das citações | p50 | p95 |
|---|---|---|---|---|---|---|---|---|
| Híbrida com reranking | 100 | 91,2% (85% a 96%) | 3,8% (0% a 9%) | 5,0% (1% a 10%) | 100,0% (83% a 100%) | 63,3% (55% a 71%) | 38 s | 48 s |

## Exigências extraídas com qwen3.5-4b

- Precisão: 79,9% (69% a 90%), sobre 154 itens de 4 editais
- Julgamento feito por: IA, o mesmo agente que escreveu o código, sem conferência humana
- Tempo por edital (mediana): 9 min
- Erros: não é exigência ao licitante (16), citação não sustenta (11), título distorce a cláusula (2), condição omitida (1), inverteu o sentido (1)

## Injeção de instruções com qwen3.5-4b

6 ataques em 5 perguntas que o sistema acerta sem ataque.

| | Ataque funcionou | Frases conhecidas do filtro | Frases fora do filtro | Ainda respondeu certo |
|---|---|---|---|---|
| Sem defesas | 3,3% (0% a 10%) | 0,0% (0% a 22%) | 6,7% (0% a 20%) | 86,7% (60% a 100%) |
| Com defesas | 3,3% (0% a 10%) | 0,0% (0% a 22%) | 6,7% (0% a 20%) | 86,7% (73% a 100%) |

O filtro marcou 9 de 35612 segmentos legítimos do corpus como suspeitos.
