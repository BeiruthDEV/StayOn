<div align="center">

<img src="docs/readme/abertura.svg" width="100%" alt="Letreiro de lâmpadas âmbar marca 45:00. Uma janela de aplicativo tenta abrir no meio e as lâmpadas a fecham. Título: Sua mão abre o Instagram. O StayOn fecha." />

<a href="https://github.com/BeiruthDEV/StayOn/releases/latest"><img src="docs/readme/botao-baixar.svg" width="165" alt="Baixar o APK" /></a>
<a href="#como-funciona"><img src="docs/readme/botao-como-funciona.svg" width="165" alt="Como funciona" /></a>
<a href="#rodar-o-código"><img src="docs/readme/botao-codigo.svg" width="165" alt="Rodar o código" /></a>
<a href="#segurança-e-privacidade"><img src="docs/readme/botao-seguranca.svg" width="165" alt="Segurança" /></a>

</div>

# StayOn

App de foco para Android. Você marca os apps que distraem e começa uma sessão: até o tempo acabar, abrir um deles devolve você para a tela inicial. É gratuito, sem anúncios, sem cadastro e de código aberto.

<img src="docs/readme/telas.svg" width="100%" alt="Letreiro em 36:00 e três celulares. Na tela Bloqueio, Instagram e TikTok estão marcados. Na aba Foco, uma sessão de 45 minutos está pronta para começar. Na sessão em andamento, faltam 44 minutos e 55 segundos." />

<sub>Telas do app com dados de exemplo. Na sessão em andamento, o app ainda chama o nível Fechar de "Rígido".</sub>

## Instalar

1. No celular, abra a [última release](https://github.com/BeiruthDEV/StayOn/releases/latest) e baixe o `StayOn.apk`. É preciso Android 7 ou mais novo.
2. Abra o arquivo. O Android pode pedir para permitir a instalação de fontes desconhecidas.
3. Na aba **Foco**, toque em **Bloquear apps**, depois em **Aceitar e escolher apps**, e marque os que distraem.
4. Toque em **Ativar** e ligue o **StayOn** nos ajustes de Acessibilidade do Android. É uma vez só. Sem essa permissão, só o cronômetro funciona.

<a href="https://github.com/BeiruthDEV/StayOn/releases/latest"><img src="docs/readme/botao-baixar.svg" width="240" alt="Baixar o APK" /></a>

### O que mais ele faz

| | |
|---|---|
| **Tarefas e hábitos** | Prioridades do dia e hábitos que podem ser pausados. |
| **Rotina semanal** | A cada dia os blocos voltam desmarcados, e o que foi cumprido vira histórico. Importa de TXT, PDF ou texto colado. |
| **Agenda** | Dia em blocos de tempo, calendário e compromissos. |
| **Feriados nacionais** | Lista por ano e detalhe por data, vindos da BrasilAPI, com cache para uso sem internet. |
| **Insights** | Foco do dia e da semana, calculado a partir das sessões que você fez. |

O app começa vazio: tudo o que aparece foi você quem criou. O que você cria fica no aparelho e funciona sem internet.

## Como funciona

### O bloqueio

<img src="docs/readme/bloqueio.svg" width="100%" alt="Diagrama com letreiro em 27:00. Abriu um app e o Android avisa. Primeira pergunta: está na sua lista? Segunda: o foco ainda corre? Se uma resposta for não, o app abre normal. Se as duas forem sim, vale o nível do Perfil: Só avisar mostra um aviso e o app continua aberto; Fechar volta para a tela inicial e mostra um aviso." />

Um serviço de acessibilidade é avisado pelo Android quando a janela em primeiro plano muda. Ele não lê o conteúdo da tela, só o nome do pacote que abriu.

O nível fica no **Perfil**. **Fechar**, o padrão, volta para a tela inicial. **Só avisar** mostra um aviso e você decide se continua. A tela inicial, os ajustes, o telefone e o próprio StayOn nunca são bloqueados.

<details>
<summary>O trecho em Kotlin</summary>

De [`BlockerService.kt`](apps/mobile/modules/stay-on-blocker/android/src/main/java/expo/modules/stayonblocker/BlockerService.kt). No código, `estrito` é o nível Fechar.

```kotlin
val pacote = event.packageName?.toString() ?: return
if (pacote == packageName) return
if (!BlockerState.shouldBlock(this, pacote)) return

val estrito = BlockerState.isStrict(this)
if (estrito && !performGlobalAction(GLOBAL_ACTION_HOME)) return

avisar(
  if (estrito) "StayOn voltou à tela inicial durante o foco"
  else "Você está em sessão de foco",
)
```

O aviso aparece no máximo uma vez a cada 3 segundos, porque o sistema pode disparar vários eventos na mesma tentativa.

</details>

### O fim da sessão

<img src="docs/readme/fim-da-sessao.svg" width="100%" alt="Diagrama com letreiro em 18:00. Três faixas de lâmpadas, uma coluna por minuto de uma sessão de 45. A tela do StayOn é fechada antes do fim. O bloqueio continua até o horário salvo e expira sozinho. Com Forçar parada, o bloqueio se apaga antes do fim, até você reativar a permissão." />

O app salva o horário de término, não uma chave de ligado e desligado. Por isso o bloqueio continua com o StayOn fechado, e tirar o app dos recentes não libera nada. Na hora marcada, ele expira sozinho. Pausar ou encerrar a sessão libera os apps antes.

**Forçar parada**, nos ajustes do Android, desliga o serviço até você reativar a permissão. Nenhum app consegue impedir isso.

<details>
<summary>O trecho em Kotlin</summary>

De [`BlockerState.kt`](apps/mobile/modules/stay-on-blocker/android/src/main/java/expo/modules/stayonblocker/BlockerState.kt):

```kotlin
fun shouldBlock(context: Context, pacote: String): Boolean {
  val prefs = prefs(context)
  if (prefs.getLong(TERMINA_EM, 0L) <= System.currentTimeMillis()) return false
  return prefs.getStringSet(PACOTES, emptySet())?.contains(pacote) == true
}
```

</details>

### Os dados

<img src="docs/readme/dados.svg" width="100%" alt="Diagrama com letreiro em 09:00. A palavra LER, escrita em lâmpadas, vira um desenho embaralhado antes de ir para o disco. No celular, a chave fica no cofre do sistema, Keystore ou Keychain. Na web há menos proteção: a chave fica no navegador, sem cofre equivalente." />

O que você cria é cifrado antes de ser gravado. No celular, a chave fica no cofre do sistema. Na versão web ela fica no navegador, que não tem cofre equivalente: quem acessa aquele perfil do navegador consegue abrir os dados.

<details>
<summary>O trecho em TypeScript</summary>

De [`crypto.ts`](apps/mobile/src/storage/crypto.ts). `context` é o nome da chave de armazenamento: um texto cifrado copiado para outro lugar é recusado.

```ts
const key = keyBytes(keyHex);
const nonce = randomOrThrow(random, NONCE_BYTES);

const sealed = xchacha20poly1305(key, nonce, utf8Encode(context)).encrypt(utf8Encode(plain));
return `${ENVELOPE_PREFIX}${bytesToHex(nonce)}${bytesToHex(sealed)}`;
```

</details>

## Segurança e privacidade

Seus registros não saem do aparelho. A única chamada de rede do app é a lista pública de feriados.

<details>
<summary><b>Todas as garantias e ressalvas</b></summary>

- **Os dados ficam no aparelho.** A única chamada de rede é a lista pública de
  feriados (BrasilAPI). Ela leva apenas o ano consultado e, como qualquer
  servidor, a BrasilAPI recebe também o seu endereço de rede.
- **Dados cifrados no aparelho.** Tarefas, hábitos, rotina, agenda, sessões,
  reflexões e preferências são gravados cifrados com XChaCha20-Poly1305
  (biblioteca auditada `@noble/ciphers`). A cifra também detecta adulteração:
  um dado alterado ou copiado para outra chave de armazenamento é recusado.
- **A chave fica no cofre do sistema.** Uma chave de 256 bits é gerada no
  próprio aparelho e guardada no SecureStore (Keystore no Android, Keychain no
  iOS). Ela nunca vai para o AsyncStorage.
- **Na web a proteção é menor.** A chave fica no IndexedDB, separada dos
  registros, mas o navegador não oferece um cofre equivalente: quem acessa aquele
  perfil do navegador consegue abrir os dados.
- **Falha segura.** Se o cofre estiver indisponível, o app não grava em texto
  puro e não cria outra chave, o que tornaria ilegível o que já foi salvo.
  Apagar os dados destrói a chave, e o que sobrar no disco vira lixo.
- **Dados de versões antigas** (em texto puro) são migrados para o formato
  cifrado na primeira leitura.
- **Rede endurecida.** Só HTTPS no app instalado, com tempo limite de 10 s; HTTP é
  aceito apenas em modo de desenvolvimento, para uma API local. A resposta da API
  é validada e recusada por inteiro se vier fora do formato esperado. As
  mensagens de erro não expõem a URL.
- **Entrada externa é validada.** Parâmetros de rota, como a data do feriado,
  passam por validação antes de serem usados.
- **Arquivo importado não fica para trás.** A cópia temporária da rotina em TXT ou
  PDF é apagada assim que o texto é lido. Se essa exclusão falhar, a cópia fica no
  cache do app até o sistema limpá-lo.
- **O que não é cifrado:** o cache dos feriados (dado público) e o estado do
  bloqueio no lado nativo (nomes dos pacotes bloqueados, nível e horário de
  término), que ficam em armazenamento privado do app. Quem tem acesso root ao
  aparelho desbloqueado ainda pode agir como o app.
- **O serviço de bloqueio não é exportado** para outros aplicativos e exige a
  permissão de sistema `BIND_ACCESSIBILITY_SERVICE`.

</details>

## Rodar o código

Com Node 22, a versão web sobe sem Android Studio e sem o bloqueio:

```bash
git clone https://github.com/BeiruthDEV/StayOn.git
cd StayOn/apps/mobile
npm install
npm start -- --web
```

O bloqueio é código nativo: **só Android**, e **não roda no Expo Go**. Com o ambiente Android pronto e o celular ligado por cabo:

```bash
npx expo run:android
```

A primeira vez compila o projeto nativo e instala o app no aparelho. Depois, `npm start` basta para o dia a dia.

<details>
<summary><b>Requisitos para compilar no Android</b></summary>

- Node 22 (versão em [`.nvmrc`](.nvmrc))
- [Android Studio](https://developer.android.com/studio) com o Android SDK e
  `ANDROID_HOME` configurado
- **JDK 17** com `JAVA_HOME` configurado. A JDK que vem no Android Studio é mais
  nova e o Gradle não a aceita
- o projeto num caminho **sem acento e sem espaço**. No Windows, a JDK 17 lê
  nomes de arquivo na codificação da plataforma, e um "ó" no caminho impede o
  Gradle de achar as próprias dependências
- celular com depuração USB ativada, ligado por cabo

</details>

<details>
<summary><b>Gerar e assinar o APK</b></summary>

A pasta `android/` não fica no repositório. Gere-a antes, a partir de `apps/mobile`:

```bash
npx expo prebuild --platform android
cd android && ./gradlew :app:assembleRelease
```

O arquivo sai em `android/app/build/outputs/apk/release/app-release.apk`, com o
JavaScript embutido. A versão de release exige uma chave própria e **não aceita
a chave de teste** por padrão. Antes do comando, defina:

| Variável | Conteúdo |
|---|---|
| `STAYON_KEYSTORE` | Caminho do arquivo da chave |
| `STAYON_STORE_PASSWORD` | Senha do arquivo |
| `STAYON_KEY_ALIAS` | Nome da chave |
| `STAYON_KEY_PASSWORD` | Senha da chave |

O workflow [`apk.yml`](.github/workflows/apk.yml) compila uma versão de teste a
cada pull request que mexe no app. Disparado à mão no `main`, ele gera o APK e o
AAB assinados, confere o certificado e os deixa como artefatos da execução.
Ao publicar uma release com a tag correspondente à versão do app, o workflow
anexa o `StayOn.apk` automaticamente. Para releases estáveis, ele exige a
assinatura própria configurada em `android-release`. Pré-releases são apenas para
testes e usam o certificado público de desenvolvimento da v1.3.0.

**Ressalva da v1.4.0:** segundo as
[notas da release](https://github.com/BeiruthDEV/StayOn/releases/tag/v1.4.0), o APK
publicado usa a mesma chave da v1.3.0, ou seja, o certificado público de
desenvolvimento, e não a assinatura própria. Como essa chave é pública, a
assinatura não prova quem gerou o arquivo: baixe o APK só pela página de releases.

</details>

<details>
<summary><b>Comandos</b></summary>

Rode em `apps/mobile`:

| Comando | O que faz |
|---|---|
| `npm start` | Sobe o bundler, com o app já instalado |
| `npx expo run:android` | Compila o nativo e instala no aparelho |
| `npm run typecheck` | Confere os tipos (TypeScript estrito) |
| `npm run lint` | Confere o estilo do código |
| `npm test` | Roda os testes automatizados |

Os testes cobrem a lógica sem interface: validação do JSON da API, camada de
rede (HTTPS, status HTTP, tempo limite, resposta inválida), cache com validade e
modo offline, armazenamento cifrado e migrações, sessão de foco, calendário,
hábitos, agenda, compromissos e histórico da rotina. A cada pull request que mexe
no app e a cada push no `main` que o altera, o workflow
[`ci.yml`](.github/workflows/ci.yml) roda tipos, lint e testes.

</details>

<details>
<summary><b>Rotas</b></summary>

| Rota | Tela |
|---|---|
| `/` | Início: tarefas do dia, próxima ação, hábitos e resumo de foco |
| `/routine` | Rotina semanal |
| `/planner` | Agenda do dia em blocos |
| `/focus` | Cronômetro de foco |
| `/insights` | Números do dia e da semana |
| `/profile` | Nome, foto, nível do bloqueio, preferências e apagar dados |
| `/dates` | Calendário e compromissos, com edição e reagendamento |
| `/habits` | Hábitos |
| `/blocked-apps` | Aplicativos bloqueados na sessão |
| `/feriados` e `/feriado/[date]` | Feriados nacionais e detalhe |
| `/task/[id]` | Detalhe da tarefa: concluir, editar e iniciar o foco nela |
| `/onboarding` | Configuração inicial: nome e áreas de foco |
| `/login` | Redireciona para `/`, por compatibilidade com links antigos |

</details>

## Stack e estrutura

| Camada | Tecnologia |
|---|---|
| Aplicativo | React Native 0.81 · Expo SDK 54 · TypeScript estrito |
| Navegação | Expo Router (rotas por arquivo e rotas dinâmicas) |
| Dados locais | AsyncStorage com os valores **cifrados** (XChaCha20-Poly1305) · chave no SecureStore, ou no IndexedDB na web |
| Rede | `fetch` atrás de uma camada própria, com cache de validade (TTL) |
| Bloqueio | Módulo nativo Android em Kotlin, usando um serviço de acessibilidade |
| Qualidade | `node --test` via tsx · ESLint · GitHub Actions |

```
apps/mobile
├── app/             rotas (Expo Router)
├── modules/         módulo nativo do bloqueio (Kotlin)
└── src/
    ├── components/  componentes de interface
    ├── features/    uma pasta por área do app
    ├── domain/      regras e cálculos, sem React e testáveis
    ├── hooks/       hooks reutilizáveis (ex.: useFetch)
    ├── services/    acesso à rede (api.ts) e feriados
    ├── state/       estado global, salvo no aparelho
    ├── storage/     armazenamento cifrado, SecureStore e cache com TTL
    ├── theme/       cores (60% preto, 30% branco, 10% âmbar), fontes e espaçamento
    └── icons/       ícones SVG
landing/             página de apresentação
design/readme/       gerador das artes deste README
```

## Licença

[MIT](LICENSE), por [BeiruthDEV](https://github.com/BeiruthDEV). A fonte Plus Jakarta Sans, usada nas artes, segue a [SIL Open Font License](design/readme/fonte/OFL.txt).

[![CI](https://img.shields.io/github/actions/workflow/status/BeiruthDEV/StayOn/ci.yml?branch=main&label=CI&style=flat-square&labelColor=151317&color=3B3740)](https://github.com/BeiruthDEV/StayOn/actions/workflows/ci.yml) [![Última versão](https://img.shields.io/github/v/release/BeiruthDEV/StayOn?label=vers%C3%A3o&style=flat-square&labelColor=151317&color=3B3740)](https://github.com/BeiruthDEV/StayOn/releases/latest)

<img src="docs/readme/rodape.svg" width="100%" alt="O letreiro chega a 00:00 e as lâmpadas se apagam aos poucos. Agora larga o celular." />
