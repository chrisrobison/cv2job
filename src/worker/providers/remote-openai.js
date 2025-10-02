import { createLocalStubProvider } from './local-stub.js';

export function createRemoteOpenAIProvider() {
  let stub = null;
  let currentSettings = null;

  async function callOpenAI(body) {
    const base = (currentSettings?.remote?.baseUrl || '').replace(/\/$/, '') || '/api/openai/v1';
    const url = `${base}/chat/completions`;
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body)
    });
    if (!resp.ok) throw new Error(`OpenAI HTTP ${resp.status}`);
    return resp.json();
  }

  return {
    async init(settings) { currentSettings = settings; },
    async generate({ job, profile }) {
      try {
        const sys = 'You are an assistant that outputs JSON only.';
        const prompt = `Given base profile and job description, return JSON with keys: match{score,keywords[],gaps[],rationale}, resumeHtml, coverHtml. Keep resume concise and ATS-friendly.\nPROFILE:\n${JSON.stringify(profile)}\nJOB:\n${job.rawText || ''}`;
        const model = (currentSettings?.remote?.model) || (profile?.meta?.preferredRemoteModel) || 'gpt-4o-mini';
        const result = await callOpenAI({ model, messages: [
          { role: 'system', content: sys },
          { role: 'user', content: prompt }
        ], temperature: 0.3 });
        const txt = result?.choices?.[0]?.message?.content || '';
        const parsed = JSON.parse(txt);
        return parsed;
      } catch (e) {
        if (!stub) { stub = createLocalStubProvider(); await stub.init(); }
        return stub.generate({ job, profile });
      }
    }
  };
}
