import { chromium } from "playwright";

const browser = await chromium.launch({
  headless: true,
  args: ["--autoplay-policy=no-user-gesture-required"]
});

try {
  const page = await browser.newPage({
    viewport: { width: 360, height: 800 },
    deviceScaleFactor: 1
  });
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));

  // Browser APIs are deterministic in CI; this exercises the real UI flow,
  // recognition callbacks, Worker request, spoken reply, and listening restart.
  await page.addInitScript(() => {
    window.__recognitions = [];
    window.webkitSpeechRecognition = class {
      constructor() {
        this.lang = "";
        this.continuous = false;
        this.interimResults = false;
        this.maxAlternatives = 1;
        window.__recognitions.push(this);
      }
      start() { queueMicrotask(() => this.onstart?.()); }
      stop() { queueMicrotask(() => this.onend?.()); }
    };
    window.SpeechRecognition = window.webkitSpeechRecognition;
    window.SpeechSynthesisUtterance = class {
      constructor(text) { this.text = text; this.lang = ""; this.rate = 1; }
    };
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: {
        speaking: false,
        cancel() { this.speaking = false; },
        speak(utterance) {
          this.speaking = true;
          window.__spoken = [...(window.__spoken || []), utterance.text];
          queueMicrotask(() => {
            this.speaking = false;
            utterance.onend?.();
          });
        }
      }
    });
    const nativeFetch = window.fetch.bind(window);
    window.fetch = async (input, init = {}) => {
      const url = String(input);
      if (url.includes("james-ai.systemjames01.workers.dev")) {
        if (!init.method || init.method === "GET") {
          return new Response(JSON.stringify({
            status: "online", aiConfigured: true, databaseConfigured: false
          }), { status: 200, headers: { "Content-Type": "application/json" } });
        }
        window.__workerRequest = JSON.parse(init.body || "{}");
        const encoder = new TextEncoder();
        const chunks = [
          'data: {"candidates":[{"content":{"parts":[{"text":"Olá, Jamerson. "}]}}]}\n\n',
          'data: {"candidates":[{"content":{"parts":[{"text":"Estou ouvindo você."}]}}]}\n\n'
        ];
        const body = new ReadableStream({
          async start(controller) {
            controller.enqueue(encoder.encode(chunks[0]));
            await new Promise(resolve => setTimeout(resolve, 180));
            window.__secondStreamChunkSent = true;
            controller.enqueue(encoder.encode(chunks[1]));
            controller.close();
          }
        });
        return new Response(body, {
          status: 200,
          headers: { "Content-Type": "text/event-stream; charset=utf-8" }
        });
      }
      return nativeFetch(input, init);
    };
  });

  await page.goto("http://127.0.0.1:4173/", {
    waitUntil: "domcontentloaded",
    timeout: 60000
  });

  await page.locator("#power").click();
  await page.locator("#listen").click();
  await page.waitForFunction(() => window.__recognitions?.length === 1);
  await page.waitForFunction(() => window.__recognitions[0]?.onstart !== undefined);

  await page.evaluate(() => {
    const recognition = window.__recognitions[0];
    recognition.onresult?.({
      results: [[{ transcript: "Jâmes, como você está?" }]]
    });
    recognition.onend?.();
  });

  await page.locator("#messages .msg.bot").filter({
    hasText: "Olá, Jamerson. Estou ouvindo você."
  }).waitFor({ state: "attached", timeout: 15000 });
  await page.waitForFunction(
    () => window.__workerRequest?.message === "Jâmes, como você está?"
  );
  await page.waitForFunction(
    () => window.__spoken?.some(text => text.includes("Estou ouvindo você"))
  );
  await page.waitForFunction(() => window.__recognitions?.length >= 2, {
    timeout: 10000
  });

  // Exercise the actual engineering studio: the preview and main hologram
  // must receive identical edits, including independent orbit visibility.
  await page.locator('[data-open="appearance"]').click();
  await page.locator(".studio-stage .holo").waitFor({ state: "attached" });
  await page.locator('input[data-prop="accent"]').evaluate(el => {
    el.value = "#ff00aa";
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.locator('input[data-prop="ringCount"]').evaluate(el => {
    el.value = "2";
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.locator('input[data-prop="backgroundColor"]').evaluate(el => {
    el.value = "#112233";
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.locator('input[data-prop="network"]').evaluate(el => {
    el.value = "50";
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  const studio = await page.evaluate(() => {
    const main = document.querySelector(".core-stage .holo");
    const preview = document.querySelector(".studio-stage .holo");
    return {
      mainAccent: main?.style.getPropertyValue("--core-accent"),
      previewAccent: preview?.style.getPropertyValue("--core-accent"),
      mainBackground: main?.style.getPropertyValue("--core-background-color"),
      previewBackground: preview?.style.getPropertyValue("--core-background-color"),
      mainPoints: [...(main?.querySelectorAll(".neural-points circle") || [])].filter(n => n.style.display !== "none").length,
      previewPoints: [...(preview?.querySelectorAll(".neural-points circle") || [])].filter(n => n.style.display !== "none").length,
      mainOrbits: [...(main?.querySelectorAll(".orbit") || [])].filter(node => node.style.display !== "none").length,
      previewOrbits: [...(preview?.querySelectorAll(".orbit") || [])].filter(node => node.style.display !== "none").length,
      neuralPoints: preview?.querySelectorAll(".neural-points circle").length || 0
    };
  });
  if (studio.mainAccent !== "#ff00aa" || studio.previewAccent !== studio.mainAccent) {
    throw new Error("A prévia do estúdio não corresponde ao núcleo real após alterar a cor.");
  }
  if (studio.mainBackground !== "#112233" || studio.previewBackground !== studio.mainBackground) {
    throw new Error("A cor do ambiente não foi sincronizada entre núcleo e prévia.");
  }
  if (studio.mainPoints !== 42 || studio.previewPoints !== 42) {
    throw new Error("A densidade da malha neural não foi aplicada ao núcleo e à prévia.");
  }
  if (studio.mainOrbits !== 2 || studio.previewOrbits !== 2) {
    throw new Error("A edição de órbitas não foi aplicada ao núcleo real e à prévia.");
  }
  if (studio.neuralPoints !== 84) {
    throw new Error("A malha neural procedural não foi gerada corretamente.");
  }
  await page.evaluate(() => {
    const input = document.querySelector("#input");
    input.value = "mude a cor do fundo para azul elétrico";
    document.querySelector("#form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });
  await page.waitForFunction(() => document.querySelector(".core-stage .holo")?.style.getPropertyValue("--core-background-color") === "#168bff");
  const commandState = await page.evaluate(() => ({
    accent: document.querySelector(".core-stage .holo")?.style.getPropertyValue("--core-accent"),
    background: document.querySelector(".studio-stage .holo")?.style.getPropertyValue("--core-background-color"),
    control: document.querySelector('input[data-prop="backgroundColor"]')?.value
  }));
  if (commandState.accent !== "#ff00aa" || commandState.background !== "#168bff" || commandState.control !== "#168bff") {
    throw new Error("O comando em português não atualizou o fundo sem alterar a cor principal ou os controles.");
  }
  await page.locator('[data-action="save"]').click();
  const appearanceWindow = page.locator(".james-window").filter({ has: page.locator(".core-studio") });
  await appearanceWindow.locator('[data-act="max"]').click();
  await page.waitForFunction(() => document.querySelector(".james-window")?.classList.contains("maximized"));
  await appearanceWindow.locator('[data-act="max"]').click();
  await page.waitForFunction(() => !document.querySelector(".james-window")?.classList.contains("maximized"));

  // Open the portable device lab without requesting hardware permissions.
  await page.locator('[data-open="device"]').click();
  await page.locator("#deviceCamera").waitFor({ state: "attached" });
  await page.locator('[data-device="location"]').waitFor({ state: "attached" });
  await page.locator('[data-device="bluetooth"]').waitFor({ state: "attached" });
  if (await page.locator(".james-window").count() !== 2) {
    throw new Error("O desktop não manteve duas janelas independentes abertas.");
  }

  const result = await page.evaluate(() => ({
    request: window.__workerRequest,
    spoken: window.__spoken,
    recognitions: window.__recognitions.length,
    voiceLabel: document.querySelector("#voiceModeLabel")?.textContent
  }));

  if (result.request.message !== "Jâmes, como você está?") {
    throw new Error("A fala reconhecida não chegou ao Worker.");
  }
  if (result.recognitions < 2) {
    throw new Error("O reconhecimento não foi reiniciado após a resposta.");
  }
  if (pageErrors.length) {
    throw new Error("Erros JavaScript na página: " + pageErrors.join(" | "));
  }

  process.stdout.write(
    "JÂMES SMOKE PASSED: voz pt-BR, envio ao Worker, resposta falada, retomada da escuta, núcleo/preview sincronizados, malha neural procedural e laboratório portátil.\n"
  );
} finally {
  await browser.close();
}
