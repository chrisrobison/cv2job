function pickKeywords(text, max=12){
  const words = (text||'').toLowerCase().match(/[a-z][a-z\-\+]{2,}/g) || [];
  const stop = new Set('the and for with from this that your you are our his her she him they them was were have has had not but all any can may will would could should into over under per via on in at to of a an is as by or be if then else than when where which'.split(/\s+/));
  const count = new Map();
  for (const w of words){ if (stop.has(w)) continue; count.set(w, (count.get(w)||0)+1); }
  return Array.from(count.entries()).sort((a,b)=>b[1]-a[1]).slice(0,max).map(([w])=>w);
}

export function createLocalStubProvider(){
  return {
    async init(){ /* no-op for stub */ },
    async generate({ job, profile }){
      const text = job.rawText || '';
      const kws = pickKeywords(text, 10);
      const score = Math.min(100, 40 + Math.floor(Math.random()*55));
      const resumeHtml = `
        <section>
          <h2 style="margin:0 0 6px">${profile?.basics?.name || 'Candidate'}</h2>
          <div style="color:#64748b;margin:0 0 10px">Tailored Resume for: ${job.title || 'Role'}</div>
          <h3>Key Highlights</h3>
          <ul>${kws.map(k=>`<li>Experience with ${k}</li>`).join('')}</ul>
          <h3>Experience</h3>
          <ul><li>Recent role demonstrating relevant skills and outcomes.</li><li>Older role supporting required competencies.</li></ul>
        </section>`;
      const coverHtml = `
        <section>
          <p>Dear Hiring Team,</p>
          <p>I’m excited about the ${job.title || 'position'}. My background aligns with priorities like ${kws.slice(0,3).join(', ')}. I focus on measurable outcomes and clear communication, and I’d bring that to your team.</p>
          <p>Best regards,<br/>${profile?.basics?.name || 'Candidate'}</p>
        </section>`;
      return { match: { score, keywords: kws, gaps: [], rationale: 'Initial local stub match.' }, resumeHtml, coverHtml };
    }
  };
}

