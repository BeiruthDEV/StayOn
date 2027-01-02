# O que falta fazer no PC

## 1. Conferir as 100 perguntas

É o passo mais importante. As perguntas foram redigidas com ajuda de IA, e enquanto ninguém conferir o benchmark não pode dizer "verificado manualmente". Só precisa do Python 3.11 ou mais novo:

```bash
git clone -b claude/charming-wright-dsna8p https://github.com/BeiruthDEV/StayOn.git
cd StayOn/editalcheck
python benchmark/conferir.py
```

Abre uma página com a pergunta de um lado e o edital do outro, com o trecho marcado. Cada decisão fica salva na hora, então dá para parar e continuar. Nas 20 perguntas sem resposta, use a busca da página para confirmar que o edital não fala do assunto.

No fim, guarde o resultado:

```bash
git add benchmark/dataset/human_review.jsonl
git commit -m "Conferência das perguntas do benchmark"
git push
```

Pergunta reprovada precisa ser corrigida em `benchmark/dataset/questions.jsonl`, e as etapas `busca`, `respostas` e `relatorio` precisam rodar de novo.

## 2. Subir tudo com Docker

```bash
docker compose up --build
```

Depois abra <http://localhost:3000>. Com placa NVIDIA, ou se o Ollama já estiver instalado na máquina, veja a seção "Rodar" do README.

A imagem da API foi testada na nuvem sem a camada do Tesseract, porque lá o repositório do Debian é bloqueado. Confira se <http://localhost:3000/api/health> mostra `"ocr": true`.

## 3. Passar para um repositório próprio

Crie um repositório vazio chamado `editalcheck` no GitHub e, na raiz do StayOn:

```bash
git subtree split --prefix editalcheck -b editalcheck-main
git push https://github.com/BeiruthDEV/editalcheck.git editalcheck-main:main
```

A integração contínua só começa a rodar depois disso.
