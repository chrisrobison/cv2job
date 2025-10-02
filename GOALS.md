# cv2job
## An AI job hunt assistent

# Project summary

A responsive, mostly client-side web app that ingests a user’s resume (file or URL), parses it with an LLM into a consistent, reusable “base profile,” and then, for each job description (pasted or fetched by URL), generates:

* a match analysis + score,
* a tailored resume (HTML, print-to-PDF ready),
* a compelling cover letter (HTML, print-to-PDF ready).

All artifacts (jobs, tailored resumes, cover letters, scores, notes) are stored locally in IndexedDB. A Web Worker handles all data I/O and LLM orchestration to keep the UI snappy. Privacy-first by default: we run an on-device, in-browser LLM (WebLLM) for parsing, matching, and writing. No data leaves the device unless the user explicitly opts into a remote LLM provider. Everything else (storage, browsing, reviewing, organizing, printing) happens locally.

# Core goals

* **Speed & privacy:** Browser-first by default via WebLLM. No uploads by default; never send user data anywhere unless a remote LLM is explicitly configured and authorized.
* **Low friction ingestion:** Accept PDFs, DOCX, text, or a URL; one click to parse into a canonical schema.
* **Repeatable tailoring:** From the “base profile,” generate per-job tailored resumes & letters that pass ATS and attract hiring managers.
* **Organized workflow:** Each job becomes a record in “Jobs” with linked submissions (resume, cover letter, notes, status).
* **Resilient UX:** Web Worker + IndexedDB for smooth UI and offline-friendly browsing of past work.

# Primary user flows

1. **Onboarding / Profile creation**

   * Upload resume or paste a URL → Web Worker fetches (or reads file) → remote LLM parses to a **canonical resume schema** → store as “Base Profile” in IndexedDB.
   * Optional manual edits in an “Experience” editor (fields validated, versioned).

2. **New job submission**

   * Paste job URL or text → Worker fetches and cleans (Readability-style) → package JD + Base Profile → send to remote LLM with strict instructions:

     1. extract JD metadata + keywords,
     2. produce a **match analysis** + **score**,
     3. return **tailored resume HTML** (ATS-optimized, print CSS),
     4. return **cover letter HTML** (compelling but concise).
   * Create/Update a **Job** record; attach all outputs under that Job.

3. **Review & export**

   * In **Jobs**, open any record to see: JD, match score, tailored resume/letter, and submission history.
   * Print to PDF using browser print (with custom print CSS) or “Export HTML → PDF” via client-side print dialog.
   * Update and regenerate as needed (LLM prompt stores the context/version).

# IA / Navigation

* **Experience**
  Edit “Base Profile”: personal info, skills, roles, older experience, projects. (This is the single source of truth for tailoring.)
* **Jobs**

  * “Add Job” (URL or paste text)
  * Job detail page: JD, notes, match score, tailored resume, cover letter, submission history.
  * Each tailored doc is an entry in **Submissions** (conceptually under Jobs).
* (Optional) **Settings**
  Manage local/remote LLM provider, local model choice, optional remote API key/endpoint, prompt style, default cover-letter tone, print options, data export/import.

# Tech approach (no heavy build)

* **Frontend:** Vanilla JS + Web Components (ES Modules). Minimal dependencies to keep it fast and portable.
* **Styling:** Plain CSS (custom properties) + a small utility layer; add a `@media print` stylesheet for perfect PDFs.
* **State & storage:** IndexedDB (via a tiny wrapper, e.g., `idb`). All entities versioned.
* **Concurrency:** Web Worker for all IndexedDB and LLM calls. UI thread remains instant.
* **LLM runtime (default):** WebLLM in the browser (WebGPU/WASM). Loads a “good enough” quantized instruction model suitable for parsing, analysis, and drafting cover letters/resumes. Targets fast warm-up and reasonable token throughput on commodity hardware.
* **LLM runtime (optional):** Remote providers (e.g., OpenAI, Anthropic, local network endpoints) can be enabled by the user. When enabled, prompts are routed to the selected provider; otherwise they remain on-device.
* **Content extraction:**

  * If URL → Worker fetch → sanitize → DOM→text with Readability-like approach.
  * If paste/file → parse client-side (PDF.js for PDF, mammoth or docx parser for DOCX).
* **LLM usage:** For (1) parsing resume, (2) JD → match + tailored outputs, (3) occasional re-writes. By default this is handled by the in-browser WebLLM. Remote LLMs are optional and opt-in.
* **Security:** Local-only by default. If configured, remote API keys are stored locally (scoped to origin) and used only for calls to the explicitly selected provider.

# LLM strategy (privacy-first)

* **Default provider:** `local:web-llm` running fully in the browser. No data leaves the device.
* **Model guidance:** Start with a compact, quantized instruction model with good reasoning-for-UX tradeoffs (e.g., Llama 3 Instruct 8B Q variants, Phi-3-mini-instruct, or similar supported by WebLLM). Allow users to switch to a smaller model for low-memory devices or a larger one for better quality.
* **Capability scope:** Prompts are designed to keep outputs within the model’s strengths (structured parsing, keyword extraction, concise drafting). For longer outputs, prefer iterative chunking over single long generations.
* **Optional remote:** Users can select a remote provider for higher quality or speed. Provider selection is explicit and visible in the UI; per-operation routing indicates whether a call is local or remote.

# Data model (IndexedDB stores)

**profiles**

* `id` (singleton “base” or named versions)
* `basics`, `work[]`, `education[]`, `skills[]`, `projects[]`, `awards[]`, `meta`
* `updatedAt`

**jobs**

* `id`, `sourceUrl`, `title`, `company`, `location`, `level/tags[]`, `rawHtml`, `rawText`, `extracted` (normalized fields), `createdAt`, `updatedAt`

**submissions** (child of job)

* `id`, `jobId`, `resumeHtml`, `coverHtml`, `match`: `{score, keywords[], gaps[], rationale}`, `status` (draft/submitted/interview/etc.), `notes`, `createdAt`, `updatedAt`

**settings**

* `llmProvider`: `"local:web-llm" | "remote:openai" | "remote:anthropic" | "remote:custom"`
* `localModelId`: identifier for the selected WebLLM model
* `remote`: `{provider, apiKey, baseUrl?, model}` (present only when remote is enabled)
* `stylePrefs`, `printPrefs`, `promptToggles`

# Web Worker API (message protocol)

```ts
// UI → Worker
{type:"PARSE_RESUME", payload:{file|url|text}}
{type:"UPSERT_PROFILE", payload:{profile}}
{type:"ADD_JOB_FROM_URL", payload:{url}}
{type:"ADD_JOB_FROM_TEXT", payload:{text}}
{type:"GENERATE_TAILORED", payload:{jobId, profileId}}
{type:"LIST_JOBS"} | {type:"GET_JOB", payload:{jobId}}
{type:"LIST_SUBMISSIONS", payload:{jobId}}
{type:"SAVE_SETTINGS", payload:{...}}

// LLM provider/runtime control
{type:"SET_LLM_PROVIDER", payload:{provider, localModelId?, remote?}}
{type:"INIT_LOCAL_MODEL", payload:{modelId}} // optional explicit pre-load

// Worker → UI (events)
{type:"PROGRESS", payload:{id, step, message}}
{type:"RESULT", payload:{opId, data}}
{type:"ERROR", payload:{opId, code, message}}
```

# LLM prompts (high-level)

1. **Resume parser**
   “Convert the following resume into this exact JSON schema … Do not hallucinate. If unknown, set null. Preserve older roles.”

2. **JD → analysis + tailored docs**
   “Given (A) Base Profile JSON, (B) Job Description text/metadata:

* Extract keywords and required competencies.
* Rate the match [0–100] with a short rationale and list of gaps.
* Return two HTML blocks:

  1. ATS-optimized resume in semantic HTML, no images, strong section headings, bullet points, inclusive of older relevant roles.
  2. A compelling, specific cover letter (≤ 400 words), grounded in the profile and the JD.
     Return JSON: {match:{score,keywords[],gaps[],rationale}, resumeHtml, coverHtml}.”

# Local scoring (fast & offline)

Even without the LLM, compute a first-pass score:

* **Keyword overlap (40%)**: tf-idf-like weighting for JD terms vs profile skills/roles/projects.
* **Recency weighting (30%)**: recent roles and skills get multipliers; older still counted (your requirement).
* **Domain alignment (20%)**: company industry vs project/role tags.
* **Seniority alignment (10%)**: years leading vs role level.
  Expose a transparent formula for users.

# Print-to-PDF quality

* Dedicated print CSS: remove nav/controls, tighten margins, page breaks between sections, embedded contact header.
* “Export” just opens a print preview; users save as PDF. (No server needed.)

# CORS & fetching jobs

* Try direct fetch in Worker. If blocked, fall back to **paste** or optional serverless proxy (tiny endpoint you can self-host).

# Versioning & audit

* Every LLM generation stores the exact prompt inputs + outputs in `submissions`.
* Users can diff two versions and roll back.

# Milestones

1. **MVP (local)**

   * Shell app (nav + responsive layout)
   * IndexedDB wrapper + Web Worker wire-up
   * Paste JD → simple local match scoring
   * WebLLM integration with a compact default model (on-device)
   * Resume parsing + JD analysis + tailored HTML via local model
   * Submissions view with print CSS
3. **Polish**

   * Experience editor (inline validation)
   * URL fetch + readability extraction
   * Status tracking (applied/interviewed)
   * Data export/import (JSON bundle)
4. **Remote LLMs (optional)**

   * Provider abstraction (`local` vs `remote`)
   * Settings UI for provider + model selection
   * Remote providers: OpenAI/Anthropic/Custom (OpenAI-compatible)
   * Per-operation routing transparency in the UI
5. **Nice-to-haves**

   * Bulk job intake from boards (paste multi-URLs)
   * Basic deduping & “watchlist”
   * Optional lightweight embeddings (WASM) for better local matching

# Success criteria

* User can go from zero to a **clean base profile** in minutes.
* For any JD, one click yields a **match score + tailored resume + cover letter** ready to print to PDF.
* Everything is fast, local, and reviewable—even offline, with no data leaving the device by default.
