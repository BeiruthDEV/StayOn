// Grava a demonstração no aplicativo de verdade, cena a cena. Cada cena vira uma pasta de quadros.
// Uso: node demo/record.cjs <pasta-de-saida> <cena> [id-do-edital]
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const [, , OUT, SCENE, ID] = process.argv;
const APP = process.env.APP_URL ?? "http://localhost:3000";
const REFERENCE = process.env.DEMO_REFERENCE ?? "27165554000103-1-000577/2026";
const dir = path.join(OUT, SCENE);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clock = (s) => (s < 90 ? `${Math.round(s)} s` : `${Math.floor(s / 60)} min ${Math.round(s % 60)} s`);

class Recorder {
  frames = [];
  fast = [];

  async start() {
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    this.browser = await chromium.launch();
    this.page = await this.browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 });
    this.cdp = await this.page.context().newCDPSession(this.page);
    this.cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
      const file = `${String(this.frames.length).padStart(6, "0")}.jpg`;
      fs.writeFileSync(path.join(dir, file), Buffer.from(data, "base64"));
      this.frames.push({ file, t: metadata.timestamp });
      void this.cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
    });
  }

  async open(url) {
    await this.page.goto(url.startsWith("http") || url.startsWith("data:") ? url : APP + url, { waitUntil: "networkidle" });
    if (this.rolling) return;
    this.rolling = true;
    await this.cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: 1920, maxHeight: 1080 });
  }

  /** Legenda no rodapé. Fica até a próxima. */
  async say(text, hold = 0) {
    await this.page.evaluate((t) => {
      let el = document.getElementById("demo-caption");
      if (!el) {
        el = document.createElement("div");
        el.id = "demo-caption";
        el.style.cssText =
          "position:fixed;left:50%;bottom:22px;transform:translateX(-50%);max-width:860px;width:max-content;padding:12px 22px;border-radius:8px;" +
          "background:#10231dF2;color:#fff;font:500 19px/1.4 'Public Sans',system-ui,sans-serif;text-align:center;z-index:2147483647;pointer-events:none";
        document.body.append(el);
      }
      el.textContent = t;
      el.style.display = t ? "" : "none";
    }, text);
    await sleep(hold || Math.max(2200, text.length * 62));
  }

  async click(locator) {
    const target = locator.first();
    await target.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "smooth" }));
    await sleep(650);
    const box = await target.boundingBox();
    const [x, y] = [box.x + Math.min(box.width / 2, 120), box.y + box.height / 2];
    await this.page.evaluate(
      ([x, y]) => {
        let c = document.getElementById("demo-cursor");
        if (!c) {
          c = document.createElement("div");
          c.id = "demo-cursor";
          c.style.cssText =
            "position:fixed;width:26px;height:26px;margin:-13px;border-radius:50%;background:#0b5c4a55;border:2px solid #0b5c4a;left:640px;top:360px;" +
            "transition:left .45s ease,top .45s ease,transform .15s;z-index:2147483646;pointer-events:none";
          document.body.append(c);
          c.getBoundingClientRect();
        }
        c.style.left = `${x}px`;
        c.style.top = `${y}px`;
        setTimeout(() => (c.style.transform = "scale(.7)"), 460);
        setTimeout(() => (c.style.transform = ""), 640);
      },
      [x, y],
    );
    await sleep(560);
    await target.click({ position: { x: Math.min(box.width / 2, 120), y: box.height / 2 } });
    await sleep(500);
  }

  async scroll(px) {
    for (let i = 0; i < 24; i++) {
      await this.page.mouse.wheel(0, px / 24);
      await sleep(28);
    }
    await sleep(500);
  }

  /** Espera longa: entra acelerada no vídeo e a legenda diz quanto levou de verdade. */
  async skip(work, seconds = 5) {
    const from = Date.now() / 1000;
    await work();
    const to = Date.now() / 1000;
    if (to - from > seconds) this.fast.push({ from, to, seconds });
    return clock(to - from);
  }

  async stop() {
    await sleep(400);
    await this.cdp.send("Page.stopScreencast");
    fs.writeFileSync(
      path.join(dir, "scene.json"),
      JSON.stringify({ frames: this.frames, fast: this.fast, end: Date.now() / 1000 }),
    );
    await this.browser.close();
  }
}

const card = (title, lines) =>
  "data:text/html;charset=utf-8," +
  encodeURIComponent(
    `<body style="margin:0;height:100vh;display:grid;place-content:center;background:#eef0ef;color:#16211d;font-family:'Public Sans',system-ui,sans-serif">
     <div style="width:900px"><h1 style="font-size:60px;margin:0 0 24px;letter-spacing:-.02em">${title}</h1>
     ${lines.map((l) => `<p style="font-size:26px;line-height:1.45;margin:0 0 12px;color:#45534d">${l}</p>`).join("")}</div>`,
  );

const scenes = {
  async abertura(r) {
    await r.open(
      card("Edital<span style='background:#ffe45c;padding:0 8px'>Check</span>", [
        "Lê editais publicados no PNCP e lista as exigências com a página de origem.",
        "Uma pessoa revisa tudo antes de aprovar.",
        "Modelos abertos, rodando na própria máquina.",
      ]),
    );
    await sleep(5500);
  },

  async importar(r) {
    const { page } = r;
    await r.open("/");
    await r.say("O edital entra pelo número ou link do PNCP.");
    const field = page.getByPlaceholder("00394460005887-1-000021/2026");
    await r.click(field);
    await field.pressSequentially(REFERENCE, { delay: 45 });
    await r.click(page.getByRole("button", { name: "Importar", exact: true }));
    await r.say("O sistema baixa os arquivos oficiais, extrai o texto e gera os embeddings. (acelerado)", 1500);
    const took = await r.skip(() => page.waitForURL(/\/editais\//, { timeout: 1_800_000 }), 7);
    await page.waitForLoadState("networkidle");
    await r.say(`Importado. Levou ${took} nesta máquina, sem placa de vídeo.`);
    await r.click(page.getByRole("button", { name: "Arquivos" }));
    await r.say("O órgão publicou várias versões lado a lado. As substituídas saem da análise sozinhas.", 5500);
  },

  async prazos(r) {
    const { page } = r;
    await r.open(`/editais/${ID}?aba=prazos`);
    await r.say("Os prazos vêm do PNCP e do próprio texto, sempre com a origem.");
    if (await page.getByText("O PNCP informa encerramento em").count())
      await r.say("Aqui o PNCP diz uma data e o edital retificado diz outra. O sistema avisa a divergência.", 5500);
    await r.click(page.locator("dd button").nth(0));
    await r.say("Cada citação abre a página original com o trecho marcado.", 4500);
    await r.click(page.locator("dd button").nth(3));
    await sleep(3500);
  },

  async gerar(r) {
    const { page } = r;
    await r.open(`/editais/${ID}`);
    await r.say("O checklist é gerado por um grafo em LangGraph, um tema por vez.");
    await r.click(page.getByRole("button", { name: "Gerar checklist" }));
    await r.say("O modelo só aponta números de trechos. O texto citado sai do banco. (acelerado)", 1500);
    const took = await r.skip(() => page.getByLabel("Quem está revisando").waitFor({ timeout: 3_600_000 }), 9);
    await r.say(`Rascunho pronto em ${took}, só com processador.`);
  },

  async revisar(r) {
    const { page } = r;
    await r.open(`/editais/${ID}`);
    await r.say("Nada está aprovado. Cada exigência espera a decisão de uma pessoa.");
    await r.click(page.getByLabel("Quem está revisando"));
    await page.getByLabel("Quem está revisando").pressSequentially("Analista de licitações", { delay: 40 });
    const items = page.locator("li[id^=item-]");
    for (let i = 0; i < 2; i++) {
      await r.click(items.nth(i).locator("button").first());
      if (i === 0) await r.say("O revisor confere o trecho na página original e decide.", 4200);
      await r.click(items.nth(i).getByRole("button", { name: "Aceitar" }));
    }
    const corrected = items.filter({ hasText: "a citação foi corrigida" });
    if (await corrected.count()) {
      await r.click(corrected.first().locator("button").first());
      await r.say("Aqui o modelo apontou a cláusula errada. O código achou a certa e avisou o revisor.", 5500);
    }
    // O balanço aparece em dois temas: o repetido sai.
    const repeated = items.filter({ hasText: "balanço patrimonial" }).first();
    await r.click(repeated.getByRole("button", { name: "Rejeitar" }));
    await r.say("Item repetido ou que não serve é rejeitado. Também dá para editar e incluir o que faltou.", 4500);
    await r.say("Com itens pendentes, aprovar fica bloqueado. Para encurtar o vídeo, um script aceita o resto.", 4500);
    await r.skip(async () => {
      for (const item of await items.all()) {
        const accept = item.getByRole("button", { name: "Aceitar", exact: true });
        if ((await accept.count()) && !(await item.getByRole("button", { name: "Rejeitada" }).count())) {
          await accept.click();
          await item.getByRole("button", { name: "Aceita", exact: true }).waitFor();
        }
      }
    }, 6);
    await r.click(page.getByRole("button", { name: "Aprovar checklist" }));
    await r.say("A aprovação registra quem aprovou e quando. O sistema nunca declara a empresa habilitada.", 5500);
  },

  async versoes(r) {
    const { page } = r;
    await r.open(`/editais/${ID}?aba=versoes`);
    await page.getByText("cláusulas iguais").waitFor();
    await r.say("O que mudou entre o edital original e o retificado, cláusula a cláusula e sem usar IA.");
    await r.scroll(430);
    await r.say("Datas, valores e quantidades alterados ficam separados das mudanças de redação.", 5000);
    await r.click(page.getByRole("button", { name: /depois, p\./ }));
    await sleep(3000);
    await r.click(page.getByLabel("Só prazo, valor e quantidade"));
    await sleep(1500);
    await r.scroll(500);
    await sleep(2500);
  },

  async perguntar(r) {
    const { page } = r;
    await r.open(`/editais/${ID}?aba=perguntar`);
    const ask = async (question) => {
      const field = page.getByLabel("Pergunta sobre este edital");
      await r.click(field);
      await field.pressSequentially(question, { delay: 32 });
      await r.click(page.getByRole("button", { name: "Perguntar", exact: true }).last());
      await r.skip(() => page.getByText(/Busca em \d+ ms/).nth(asked++).waitFor({ timeout: 600_000 }), 4);
      await sleep(900);
    };
    let asked = 0;
    await r.say("Perguntas passam pela busca híbrida: textual, vetorial e reordenação. (espera acelerada)", 3500);
    await ask(process.env.DEMO_QUESTION ?? "Qual é o prazo de validade da proposta?");
    await r.say("A resposta vem com a cláusula. Número que não está no trecho citado derruba a resposta.", 6000);
    await ask(process.env.DEMO_MISSING ?? "Qual é o uniforme exigido para os técnicos?");
    await r.say("Quando o edital não responde, o sistema diz que não encontrou.", 5000);
  },

  async mcp(r) {
    const session = JSON.parse(fs.readFileSync(process.env.DEMO_MCP, "utf8"));
    const html = `<body style="margin:0;height:100vh;background:#10231d;color:#dfe9e5;font:17px/1.55 'JetBrains Mono',ui-monospace,monospace;padding:34px 44px;box-sizing:border-box"><div id=t style="white-space:pre-wrap"></div>`;
    await r.open("data:text/html;charset=utf-8," + encodeURIComponent(html));
    const add = (text, color) =>
      r.page.evaluate(
        ([text, color]) => {
          const s = document.createElement("span");
          s.style.color = color;
          s.textContent = text;
          document.getElementById("t").append(s);
        },
        [text, color],
      );
    await r.say("As mesmas consultas ficam disponíveis para o Claude Code e outros agentes, por MCP e só para leitura.", 4500);
    for (const call of session) {
      await add(`› ${call.tool}(${call.args})\n`, "#ffe45c");
      await sleep(700);
      await add(`${call.output}\n\n`, "#dfe9e5");
      await sleep(3200);
    }
    await sleep(1500);
  },

  async benchmark(r) {
    await r.open("/benchmark");
    await r.say("O benchmark usa 30 editais reais de TI e 100 perguntas com a página da resposta.", 5500);
    for (const [section, text] of [
      ["respostas", "91% de respostas certas. Mais de um terço das citações não aponta para a cláusula de referência."],
      ["exigencias", "Uma em cada cinco exigências sai com erro. Por isso a revisão humana é obrigatória."],
      ["injecao", "O modelo resistiu a quase todos os ataques, com ou sem as defesas. Elas não mostraram ganho."],
    ]) {
      await r.page.locator(`section[id^=${section}], [id^=${section}]`).first().evaluate((e) =>
        window.scrollTo({ top: e.getBoundingClientRect().top + window.scrollY - 40, behavior: "smooth" }),
      );
      await r.say(text, 6000);
    }
  },

  async fim(r) {
    await r.open(
      card("Para conferir", [
        "Código, perguntas, resultados e metodologia estão no repositório.",
        "O sistema organiza a leitura. A decisão é de quem assina a proposta.",
      ]),
    );
    await sleep(5000);
  },
};

(async () => {
  const r = new Recorder();
  await r.start();
  await scenes[SCENE](r);
  await r.stop();
  console.log(SCENE, r.frames.length, "quadros, trechos acelerados:", r.fast.length);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
