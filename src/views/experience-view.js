import { send } from '../worker-client.js';

function defaultProfile(){
  return { id:'base', basics:{ name:'Candidate', email:'', location:'' }, skills:[], work:[], projects:[], education:[], meta:{}, updatedAt: Date.now() };
}

customElements.define('experience-view', class ExperienceView extends HTMLElement {
  constructor(){
    super();
    this.attachShadow({mode:'open'});
    this.profile = defaultProfile();
    this.loading = false;
    this.saving = false;
  }
  connectedCallback(){ this.load(); }
  async load(){
    this.loading = true; this.render();
    try{
      const { promise } = send('GET_PROFILE', { id:'base' });
      const p = await promise;
      if (p) this.profile = p;
    } catch {}
    this.loading = false; this.render();
  }
  updateBasicsField(key, value){
    this.profile = { ...this.profile, basics: { ...this.profile.basics, [key]: value } };
  }
  updateSkills(value){
    const arr = value.split(',').map(s=>s.trim()).filter(Boolean);
    this.profile = { ...this.profile, skills: arr.map(n=>({ name:n })) };
  }
  addWork(){
    const w = this.profile.work ? [...this.profile.work] : [];
    w.unshift({ id: crypto.randomUUID(), name:'', position:'', company:'', startDate:'', endDate:'', summary:'', highlights:[] });
    this.profile = { ...this.profile, work: w };
    this.render();
  }
  removeWork(id){
    const w = (this.profile.work||[]).filter(x=>x.id!==id);
    this.profile = { ...this.profile, work: w };
    this.render();
  }
  updateWork(id, field, value){
    const w = (this.profile.work||[]).map(x=> x.id===id ? { ...x, [field]: value } : x);
    this.profile = { ...this.profile, work: w };
  }
  async save(){
    this.saving = true; this.render();
    const profile = { ...this.profile };
    const { promise } = send('UPSERT_PROFILE', { profile });
    await promise;
    this.saving = false; this.render();
  }
  exportJSON(){
    const data = JSON.stringify(this.profile, null, 2);
    const blob = new Blob([data], { type:'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'profile.json'; a.click();
    URL.revokeObjectURL(url);
  }
  importJSON(){
    const input = document.createElement('input');
    input.type = 'file'; input.accept = 'application/json';
    input.onchange = async () => {
      const file = input.files?.[0]; if (!file) return;
      try {
        const text = await file.text();
        const obj = JSON.parse(text);
        if (obj && typeof obj === 'object') {
          if (!obj.id) obj.id = 'base';
          this.profile = obj; this.render();
        }
      } catch(e) { alert('Invalid JSON'); }
    };
    input.click();
  }
  render(){
    const p = this.profile || defaultProfile();
    const skillsText = (p.skills||[]).map(s=>s.name||s).join(', ');
    this.shadowRoot.innerHTML = `
      <style>
        .box { border:1px solid #1f2937; border-radius:8px; background:#0d1016; }
        .box header { padding:10px 12px; border-bottom:1px solid #1f2937; font-weight:600; display:flex; align-items:center; gap:8px; }
        .box .body { padding:12px; }
        .row { display:flex; gap:12px; align-items:center; margin-bottom:8px; }
        label { min-width:140px; color:#9ca3af; }
        input, textarea { flex:1; background:#0b0f16; color:#e5e7eb; border:1px solid #1f2937; border-radius:6px; padding:8px; }
        button { background:#2563eb; color:#fff; border:none; padding:8px 12px; border-radius:6px; cursor:pointer; }
        button.secondary { background:#374151; }
        .muted { color:#9ca3af; }
        .work-card { border:1px solid #1f2937; border-radius:6px; padding:10px; margin-bottom:10px; background:#0b0f16; }
        .actions { display:flex; gap:8px; justify-content:flex-end; }
      </style>
      <div class="box">
        <header>
          <span>Experience</span>
          <span class="muted" style="font-weight:400">${this.loading? 'Loading…' : this.saving ? 'Saving…' : ''}</span>
          <span style="flex:1"></span>
          <button class="secondary" id="exportBtn">Export JSON</button>
          <button class="secondary" id="importBtn">Import JSON</button>
          <button id="saveBtn" ${this.saving?'disabled':''}>Save</button>
        </header>
        <div class="body">
          <section>
            <div class="row"><label>Name</label><input id="name" value="${p.basics?.name||''}" placeholder="Full name"/></div>
            <div class="row"><label>Email</label><input id="email" value="${p.basics?.email||''}" placeholder="email@example.com"/></div>
            <div class="row"><label>Location</label><input id="location" value="${p.basics?.location||''}" placeholder="City, Country"/></div>
            <div class="row"><label>Skills</label><input id="skills" value="${skillsText}" placeholder="comma,separated,skills"/></div>
          </section>
          <section style="margin-top:16px">
            <div class="row"><label>Work</label><span style="flex:1"></span><button id="addWorkBtn">Add Role</button></div>
            <div>
              ${(p.work||[]).map(w=>`
                <div class="work-card" data-id="${w.id}">
                  <div class="row"><label>Title</label><input data-field="position" value="${w.position||''}" placeholder="Role title"/></div>
                  <div class="row"><label>Company</label><input data-field="company" value="${w.company||''}" placeholder="Company"/></div>
                  <div class="row"><label>Start</label><input data-field="startDate" value="${w.startDate||''}" placeholder="YYYY-MM"/></div>
                  <div class="row"><label>End</label><input data-field="endDate" value="${w.endDate||''}" placeholder="YYYY-MM or Present"/></div>
                  <div class="row"><label>Summary</label><textarea data-field="summary" rows="3" placeholder="Achievements and impact">${w.summary||''}</textarea></div>
                  <div class="actions"><button class="secondary" data-action="remove">Remove</button></div>
                </div>
              `).join('')}
            </div>
          </section>
        </div>
      </div>
    `;
    // Bind basics
    this.shadowRoot.querySelector('#name')?.addEventListener('input', e=> this.updateBasicsField('name', e.target.value));
    this.shadowRoot.querySelector('#email')?.addEventListener('input', e=> this.updateBasicsField('email', e.target.value));
    this.shadowRoot.querySelector('#location')?.addEventListener('input', e=> this.updateBasicsField('location', e.target.value));
    this.shadowRoot.querySelector('#skills')?.addEventListener('input', e=> this.updateSkills(e.target.value));
    // Work events
    this.shadowRoot.querySelector('#addWorkBtn')?.addEventListener('click', ()=> this.addWork());
    this.shadowRoot.querySelectorAll('.work-card').forEach(card=>{
      const id = card.getAttribute('data-id');
      card.querySelectorAll('input[data-field],textarea[data-field]').forEach(inp=>{
        inp.addEventListener('input', e=> this.updateWork(id, inp.getAttribute('data-field'), e.target.value));
      });
      card.querySelector('[data-action="remove"]')?.addEventListener('click', ()=> this.removeWork(id));
    });
    // Actions
    this.shadowRoot.querySelector('#saveBtn')?.addEventListener('click', ()=> this.save());
    this.shadowRoot.querySelector('#exportBtn')?.addEventListener('click', ()=> this.exportJSON());
    this.shadowRoot.querySelector('#importBtn')?.addEventListener('click', ()=> this.importJSON());
  }
});
