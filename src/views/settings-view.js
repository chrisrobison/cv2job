import { send } from '../worker-client.js';
import { WEBLLM_MODELS } from '../worker/providers/model-registry.js';

customElements.define('settings-view', class SettingsView extends HTMLElement {
  constructor(){ super(); this.attachShadow({mode:'open'}); this.state = { llmProvider: 'local:web-llm', localModelId: WEBLLM_MODELS[0]?.id || 'TinyLlama-1.1B-Chat-v1.0-q4f16_1-MLC', localModelUrl: '', remote: null }; }
  connectedCallback(){ this.load(); }
  async load(){
    this.render(true);
    try {
      const { promise } = send('LOAD_SETTINGS');
      const s = await promise;
      if (s) this.state = s;
    } catch {}
    this.render();
  }
  async save(){
    const llmProvider = this.shadowRoot.querySelector('#provider').value;
    const localModelId = this.shadowRoot.querySelector('#localModel').value;
    const localModelUrl = this.shadowRoot.querySelector('#localModelUrl').value;
    const provider = this.shadowRoot.querySelector('#remoteProvider').value;
    const baseUrl = this.shadowRoot.querySelector('#remoteBaseUrl').value;
    const model = this.shadowRoot.querySelector('#remoteModel').value;
    const apiKey = this.shadowRoot.querySelector('#remoteApiKey').value;
    const settings = { llmProvider, localModelId, localModelUrl, remote: llmProvider.startsWith('remote:') ? { provider, baseUrl, model, apiKey } : null };
    const { promise } = send('SAVE_SETTINGS', settings);
    await promise;
    this.state = settings;
    this.render();
  }
  render(loading=false){
    const s = this.state;
    this.shadowRoot.innerHTML = `
      <style>
        .box { border:1px solid #1f2937; border-radius:8px; background:#0d1016; }
        .box header { padding:10px 12px; border-bottom:1px solid #1f2937; font-weight:600; }
        .box .body { padding:12px; }
        .row { display:flex; gap:12px; align-items:center; margin-bottom:8px; }
        label { min-width:180px; color:#9ca3af; }
        input, select { flex:1; background:#0b0f16; color:#e5e7eb; border:1px solid #1f2937; border-radius:6px; padding:8px; }
        button { background:#2563eb; color:#fff; border:none; padding:8px 12px; border-radius:6px; cursor:pointer; }
        .muted { color:#9ca3af; }
      </style>
      <div class="box">
        <header>Settings</header>
        <div class="body">
          <div class="row">
            <label for="provider">Provider</label>
            <select id="provider">
              <option value="local:web-llm" ${s.llmProvider==='local:web-llm'?'selected':''}>Local (WebLLM)</option>
              <option value="remote:openai" ${s.llmProvider==='remote:openai'?'selected':''}>Remote (OpenAI-compatible)</option>
            </select>
          </div>
          <div class="row">
            <label for="localModel">Local model ID</label>
            <select id="localModel">
              ${WEBLLM_MODELS.map(m=>`<option value="${m.id}" ${s.localModelId===m.id?'selected':''}>${m.label}</option>`).join('')}
              <option value="custom" ${s.localModelId && !WEBLLM_MODELS.find(m=>m.id===s.localModelId)?'selected':''}>Custom (enter ID below)</option>
            </select>
          </div>
          <div class="row">
            <label for="localModelText">Custom model ID</label>
            <input id="localModelText" value="${WEBLLM_MODELS.find(m=>m.id===s.localModelId)?'':(s.localModelId||'')}" placeholder="Optional: e.g. TinyLlama-1.1B-Chat-v1.0-q4f16_1-MLC" />
          </div>
          <div class="row">
            <label for="localModelUrl">HF model URL</label>
            <input id="localModelUrl" value="${s.localModelUrl||''}" placeholder="Optional: https://huggingface.co/.../resolve/main/" />
          </div>
          <div class="row">
            <label for="remoteProvider">Remote provider</label>
            <select id="remoteProvider">
              <option value="openai">OpenAI</option>
              <option value="custom">Custom</option>
            </select>
          </div>
          <div class="row"><label>Remote base URL</label><input id="remoteBaseUrl" placeholder="/api/openai/v1" /></div>
          <div class="row"><label>Remote model</label><input id="remoteModel" placeholder="gpt-4o-mini" /></div>
          <div class="row"><label>Remote API key</label><input id="remoteApiKey" placeholder="sk-..." /></div>
          <div class="row" style="margin-top:12px; gap:8px">
            <span class="muted">${loading ? 'Loading settings…' : ''}</span>
            <span style="flex:1"></span>
            <button id="preloadBtn">Preload Local Model</button>
            <button id="saveBtn">Save</button>
          </div>
        </div>
      </div>
    `;
    const modelSelect = this.shadowRoot.querySelector('#localModel');
    const modelText = this.shadowRoot.querySelector('#localModelText');
    modelSelect?.addEventListener('change', ()=>{
      const val = modelSelect.value;
      if (val !== 'custom') modelText.value = '';
    });
    this.shadowRoot.querySelector('#saveBtn')?.addEventListener('click', ()=>{
      // When saving, if select is custom, use the text field value
      const sel = this.shadowRoot.querySelector('#localModel');
      if (sel.value === 'custom') {
        const textVal = modelText.value.trim();
        if (textVal) sel.value = textVal;
      }
      this.save();
    });
    this.shadowRoot.querySelector('#preloadBtn')?.addEventListener('click', async ()=>{
      const { promise } = send('INIT_LOCAL_MODEL', {} , { onProgress: (p)=>{ /* ignore */ } });
      await promise;
      alert('Local model preload complete (or fallback stub in use).');
    });
  }
});
