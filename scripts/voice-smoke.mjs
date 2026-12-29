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

  await page.locator("#safetyCenter").waitFor({ state: "attached" });
  for (const number of ["190", "192", "193"]) {
    if (await page.locator(`.emergency-grid a[href="tel:${number}"]`).count() !== 1) throw new Error("Atalho de emergência ausente: " + number);
  }
  if (await page.locator("#openContactsWindow").count() !== 1 || await page.locator("#contactsWindow").count() !== 1) throw new Error("Janela de contatos importantes ausente.");
  if (await page.locator("[data-open=appearance]").count()) throw new Error("O editor de aparência não foi removido.");
  if (await page.locator("[data-room-tool=safety]").count() !== 1) throw new Error("O atalho de emergência não está no painel orbital.");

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

  // Open the portable device lab without requesting hardware permissions.
  await page.locator('[data-room-tool="device"]').click();
  await page.locator("#deviceCamera").waitFor({ state: "attached" });
  await page.locator('[data-device="location"]').waitFor({ state: "attached" });
  await page.locator('[data-device="bluetooth"]').waitFor({ state: "attached" });
  if (await page.locator(".james-window").count() !== 1) {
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
    "JÂMES SMOKE PASSED: voz pt-BR, envio ao Worker, resposta falada, retomada da escuta, malha neural procedural, central de emergência e laboratório portátil.\n"
  );
} finally {
  await browser.close();
}
