import { send } from '../worker-client.js';

customElements.define('jobs-view', class JobsView extends HTMLElement {
  constructor(){
    super();
    this.attachShadow({mode:'open'});
    this.jobs = [];
    this.selectedJobId = null;
    this.submissions = [];
    this.isGenerating = false;
    this.genStatus = '';
  }
  connectedCallback(){
    this.render();
    this.refresh();
  }
  async refresh(){
    const { promise } = send('LIST_JOBS');
    const jobs = await promise;
    this.jobs = jobs.sort((a,b)=> (b.updatedAt||0)-(a.updatedAt||0));
    if (!this.selectedJobId && this.jobs[0]) this.selectedJobId = this.jobs[0].id;
    await this.loadSubmissions();
    this.render();
  }
  async loadSubmissions(){
    if (!this.selectedJobId) { this.submissions = []; return; }
    const { promise } = send('LIST_SUBMISSIONS', { jobId: this.selectedJobId });
    this.submissions = await promise;
  }
  async addJobFromText(){
    const textarea = this.shadowRoot.querySelector('#jdText');
    const text = textarea.value.trim();
    if (!text) return;
    textarea.disabled = true;
    const { promise } = send('ADD_JOB_FROM_TEXT', { text });
    const job = await promise;
    this.selectedJobId = job.id;
    textarea.value='';
    textarea.disabled = false;
    await this.refresh();
  }
  async generate(){
    if (!this.selectedJobId) return;
    const btn = this.shadowRoot.querySelector('#genBtn');
    this.isGenerating = true;
    this.genStatus = 'Starting…';
    this.render();
    const { promise } = send('GENERATE_TAILORED', { jobId: this.selectedJobId, profileId: 'base' }, { onProgress: (p)=>{ this.genStatus = p?.message || '…'; this.render(); } });
    await promise;
    this.isGenerating = false;
    this.genStatus = '';
    await this.loadSubmissions();
    this.render();
  }
  selectJob(id){ this.selectedJobId = id; this.loadSubmissions().then(()=> this.render()); }
  render(){
    const job = this.jobs.find(j=>j.id===this.selectedJobId) || null;
    const latest = this.submissions[0] || null;
    this.shadowRoot.innerHTML = `
      <style>
        .grid { display:grid; grid-template-columns: 280px 1fr; gap:16px; }
        .panel { border:1px solid #1f2937; border-radius:8px; background:#0d1016; }
        .panel header { padding:10px 12px; border-bottom:1px solid #1f2937; font-weight:600; }
        .panel .body { padding:12px; }
        textarea { width:100%; min-height:120px; background:#0b0f16; color:#e5e7eb; border:1px solid #1f2937; border-radius:6px; padding:8px; }
        button { background:#2563eb; color:#fff; border:none; padding:8px 12px; border-radius:6px; cursor:pointer; }
        button[disabled]{ opacity:0.6; cursor:not-allowed; }
        ul { list-style:none; margin:0; padding:0; }
        li { padding:8px 10px; border-bottom:1px solid #1f2937; cursor:pointer; }
        li.active { background:#111827; }
        .muted { color:#9ca3af; }
        .row { display:flex; gap:8px; align-items:center; }
        .row > * { flex:1; }
        .content { background:#0b0f16; border:1px solid #1f2937; border-radius:6px; padding:8px; }
        .split { display:grid; grid-template-columns: 1fr 1fr; gap:12px; }
        .score { font-weight:600; }
        .empty { color:#9ca3af; font-style:italic; }
      </style>
      <div class="grid">
        <div class="panel">
          <header>Jobs</header>
          <div class="body">
            <div class="row">
              <button id="genBtn" ${(!job||this.isGenerating)?'disabled':''}>${this.isGenerating?'Generating…':'Generate'}</button>
              <button id="refreshBtn">Refresh</button>
            </div>
            ${this.isGenerating ? `<div class="muted" style="margin:8px 0">${this.genStatus}</div>` : ''}
            <ul>
              ${this.jobs.map(j=>`
                <li class="${j.id===this.selectedJobId?'active':''}" data-id="${j.id}">
                  <div><strong>${j.title||'Untitled role'}</strong></div>
                  <div class="muted">${(j.company||'') + (j.location? ' · '+j.location:'')}</div>
                </li>`).join('')}
            </ul>
          </div>
        </div>
        <div class="panel">
          <header>Details</header>
          <div class="body">
            <section>
              <label class="muted">Paste job description:</label>
              <textarea id="jdText" placeholder="Paste job text here..."></textarea>
              <div style="margin-top:8px; display:flex; gap:8px">
                <button id="addJobBtn">Add Job</button>
              </div>
            </section>
            ${job ? `
            <section style="margin-top:16px">
              <div class="muted">${job.company||''} ${job.location? '· '+job.location:''}</div>
              <h3 style="margin:6px 0 8px">${job.title||'Untitled role'}</h3>
              <div class="content" style="white-space:pre-wrap; max-height:180px; overflow:auto">${(job.rawText||'').slice(0,2000)}</div>
            </section>
            <section style="margin-top:16px">
              <h4 style="margin:0 0 8px">Latest submission</h4>
              ${latest ? `
                <div class="muted">Score: <span class="score">${latest.match?.score ?? '-'}</span></div>
                <div class="split" style="margin-top:8px">
                  <div>
                    <div class="muted">Resume</div>
                    <div class="content" style="max-height:240px; overflow:auto">${latest.resumeHtml||''}</div>
                  </div>
                  <div>
                    <div class="muted">Cover letter</div>
                    <div class="content" style="max-height:240px; overflow:auto">${latest.coverHtml||''}</div>
                  </div>
                </div>
              ` : `<div class="empty">No submission yet. Click Generate.</div>`}
            </section>
            `: '<div class="empty" style="margin-top:12px">No job selected.</div>'}
          </div>
        </div>
      </div>
    `;
    this.shadowRoot.querySelector('#addJobBtn')?.addEventListener('click', ()=> this.addJobFromText());
    this.shadowRoot.querySelector('#genBtn')?.addEventListener('click', ()=> this.generate());
    this.shadowRoot.querySelector('#refreshBtn')?.addEventListener('click', ()=> this.refresh());
    this.shadowRoot.querySelectorAll('li[data-id]')?.forEach(li=>{
      li.addEventListener('click', ()=> this.selectJob(li.getAttribute('data-id')));
    });
  }
});
