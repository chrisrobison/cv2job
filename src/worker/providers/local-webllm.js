import { createLocalStubProvider } from './local-stub.js';

import { getDefaultModelId } from './model-registry.js';

export function createLocalWebLLMProvider() {
  let engine = null;
  let stub = null;
  let webllm = null;

  async function ensureEngine(settings, progressCb) {
    if (engine) return engine;
    try {
      webllm = await import('https://esm.run/@mlc-ai/web-llm');
      const modelId = settings?.localModelId || getDefaultModelId();
      const modelUrl = settings?.localModelUrl || null;
      const initProgressCallback = (report) => { if (progressCb) progressCb(report); };
      if (modelUrl) {
        const appConfig = { model_list: [{ model_url: modelUrl, model_id: 'custom-webllm-model' }] };
        try {
          engine = await webllm.CreateMLCEngine('custom-webllm-model', { appConfig, initProgressCallback });
        } catch {
          engine = await webllm.CreateMLCEngine('custom', { appConfig, initProgressCallback });
        }
      } else {
        engine = await webllm.CreateMLCEngine(modelId, { initProgressCallback });
      }
      return engine;
    } catch (e) {
      if (!stub) { stub = createLocalStubProvider(); await stub.init(); }
      return null;
    }
  }

  return {
    async init(settings, progressCb) {
      await ensureEngine(settings, progressCb);
    },
    async generate({ job, profile }, progressCb) {
      if (!engine) {
        if (!stub) { stub = createLocalStubProvider(); await stub.init(); }
        return stub.generate({ job, profile });
      }
      const sys = 'You are an assistant that outputs JSON only.';
      const prompt = `Given base profile and job description, return JSON with keys: match{score,keywords[],gaps[],rationale}, resumeHtml, coverHtml. Keep resume concise and ATS-friendly.\nPROFILE:\n${JSON.stringify(profile)}\nJOB:\n${job.rawText || ''}`;
      try {
        const messages = [ { role: 'system', content: sys }, { role: 'user', content: prompt } ];
        if (progressCb) progressCb({ stage: 'chat', text: 'Generating…' });
        const result = await engine.chat.completions.create({ messages, temperature: 0.3 });
        const txt = result?.choices?.[0]?.message?.content || '';
        const parsed = JSON.parse(txt);
        return parsed;
      } catch {
        if (!stub) { stub = createLocalStubProvider(); await stub.init(); }
        return stub.generate({ job, profile });
      }
    }
  };
}
