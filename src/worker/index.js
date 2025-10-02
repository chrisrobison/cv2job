import { openDB, saveJob, listJobs, getJob, saveSubmission, listSubmissions, saveSettings, loadSettings, saveProfile, getProfile } from './db.js';
import { getProvider } from './providers/index.js';

const ctx = {
  provider: null,
  settings: { llmProvider: 'local:web-llm', localModelId: 'stub-compact', remote: null },
};

async function init() {
  await openDB();
  const s = await loadSettings();
  if (s) ctx.settings = s;
  ctx.provider = getProvider(ctx.settings);
  // Defer heavy model initialization unless explicitly requested.
}

function respond(opId, type, payload) {
  self.postMessage(Object.assign({ opId }, type === 'PROGRESS' ? { type, payload } : { type, ...payload }));
}

self.onmessage = async (ev) => {
  const { opId, type, payload } = ev.data || {};
  if (!opId || !type) return;
  try {
    switch (type) {
      case 'LOAD_SETTINGS': {
        const s = await loadSettings();
        respond(opId, 'RESULT', { data: s || ctx.settings });
        break;
      }
      case 'SAVE_SETTINGS': {
        const settings = Object.assign({}, ctx.settings, payload);
        ctx.settings = settings;
        await saveSettings(settings);
        ctx.provider = getProvider(settings);
        try { await ctx.provider.init(settings); } catch {}
        respond(opId, 'RESULT', { data: true });
        break;
      }
      case 'INIT_LOCAL_MODEL': {
        await ctx.provider.init(ctx.settings, (report) => {
          respond(opId, 'PROGRESS', { step: 'load', message: report?.text || 'Loading…' });
        });
        respond(opId, 'RESULT', { data: true });
        break;
      }
      case 'PARSE_RESUME': {
        // Stub: create/update a base profile from plain text
        const text = payload?.text || '';
        const profile = {
          id: 'base',
          basics: { name: 'Candidate', email: null, location: null },
          skills: [],
          work: [],
          projects: [],
          education: [],
          meta: { source: 'stub', length: text.length },
          updatedAt: Date.now(),
        };
        await saveProfile(profile);
        respond(opId, 'RESULT', { data: profile });
        break;
      }
      case 'GET_PROFILE': {
        const id = payload?.id || 'base';
        let profile = await getProfile(id);
        if (!profile) {
          profile = { id: 'base', basics: { name:'Candidate', email:null, location:null }, skills:[], work:[], projects:[], education:[], meta:{}, updatedAt: Date.now() };
          await saveProfile(profile);
        }
        respond(opId, 'RESULT', { data: profile });
        break;
      }
      case 'UPSERT_PROFILE': {
        const profile = Object.assign({}, payload?.profile || {});
        if (!profile.id) profile.id = 'base';
        profile.updatedAt = Date.now();
        await saveProfile(profile);
        respond(opId, 'RESULT', { data: profile });
        break;
      }
      case 'ADD_JOB_FROM_TEXT': {
        const text = payload?.text || '';
        const titleGuess = (text.match(/(?:(?:Position|Title)[:\-]\s*)(.*)/i)?.[1] || text.split('\n')[0] || '').slice(0, 80).trim();
        const job = {
          id: crypto.randomUUID(),
          sourceUrl: null,
          title: titleGuess || 'Untitled role',
          company: null,
          location: null,
          level: null,
          rawHtml: null,
          rawText: text,
          extracted: {},
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        await saveJob(job);
        respond(opId, 'RESULT', { data: job });
        break;
      }
      case 'LIST_JOBS': {
        const jobs = await listJobs();
        respond(opId, 'RESULT', { data: jobs });
        break;
      }
      case 'GET_JOB': {
        const job = await getJob(payload?.jobId);
        respond(opId, 'RESULT', { data: job });
        break;
      }
      case 'LIST_SUBMISSIONS': {
        const subs = await listSubmissions(payload?.jobId);
        respond(opId, 'RESULT', { data: subs });
        break;
      }
      case 'GENERATE_TAILORED': {
        const job = await getJob(payload?.jobId);
        if (!job) throw new Error('Job not found');
        let profile = await getProfile(payload?.profileId || 'base');
        if (!profile) {
          // Ensure a base profile exists
          profile = { id: 'base', basics: { name:'Candidate' }, skills:[], work:[], projects:[], education:[], meta:{}, updatedAt: Date.now() };
          await saveProfile(profile);
        }
        respond(opId, 'PROGRESS', { step: 'llm:start', message: 'Generating locally…' });
        const out = await ctx.provider.generate({ job, profile }, (report) => {
          const msg = typeof report === 'string' ? report : (report?.text || report?.stage || '…');
          respond(opId, 'PROGRESS', { step: 'llm:progress', message: String(msg) });
        });
        const submission = {
          id: crypto.randomUUID(),
          jobId: job.id,
          resumeHtml: out.resumeHtml,
          coverHtml: out.coverHtml,
          match: out.match,
          status: 'draft',
          notes: null,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        await saveSubmission(submission);
        respond(opId, 'RESULT', { data: submission });
        break;
      }
      default:
        throw new Error('Unknown message type: ' + type);
    }
  } catch (err) {
    respond(opId, 'ERROR', { message: String(err?.message || err) });
  }
};

// initialize on load
init();
