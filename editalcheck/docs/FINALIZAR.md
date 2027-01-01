# O que falta fazer no PC

Estes passos dependem de uma pessoa, de outra máquina ou de uma conta. O resto já roda.

## 1. Conferir as 100 perguntas (o mais importante)

As perguntas foram redigidas com ajuda de IA. Enquanto ninguém conferir, o benchmark não pode dizer "verificado manualmente", e o relatório mostra isso.

```bash
PYTHONPATH=. backend/.venv/bin/python -m benchmark.bench conferir seu-nome
```

O comando mostra a pergunta, a resposta de referência e o trecho da página. Dá para parar e continuar depois. Se reprovar alguma, corrija em `benchmark/dataset/questions.jsonl` e rode de novo as etapas `busca`, `respostas` e `relatorio`.

## 2. Passar para um repositório próprio

```bash
git subtree split --prefix editalcheck -b editalcheck-main
git push git@github.com:SEU-USUARIO/editalcheck.git editalcheck-main:main
```

A integração contínua (`.github/workflows/ci.yml`) só começa a rodar depois disso.

## 3. Subir tudo com Docker

```bash
docker compose up --build
```

A imagem da API foi testada sem a camada do Tesseract, porque o ambiente em nuvem bloqueia o repositório do Debian. Confira se `http://localhost:3000/api/health` mostra `"ocr": true`.

## 4. Opcional: repetir com placa de vídeo ou outro modelo

```bash
EDITALCHECK_LLM_MODEL=qwen3.5:9b PYTHONPATH=. backend/.venv/bin/python -m benchmark.bench respostas
PYTHONPATH=. backend/.venv/bin/python -m benchmark.bench ambiente
PYTHONPATH=. backend/.venv/bin/python -m benchmark.bench relatorio
```

Cada modelo grava seu próprio arquivo, então os resultados atuais não se perdem. A latência publicada é de um processador de 4 núcleos sem placa de vídeo.
