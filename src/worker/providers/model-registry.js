// Known-good MLC/WebLLM model IDs suitable for in-browser use.
// These IDs must correspond to models published in the MLC format.
// See: https://github.com/mlc-ai/web-llm and their supported models list.

export const WEBLLM_MODELS = [
  {
    id: 'TinyLlama-1.1B-Chat-v1.0-q4f16_1-MLC',
    label: 'TinyLlama 1.1B Chat (q4f16_1) — fastest, lowest memory',
    sizeHint: '~0.7–1 GB',
    tier: 'tiny'
  },
  {
    id: 'Phi-3-mini-4k-instruct-q4f16_1-MLC',
    label: 'Phi-3 Mini 4K Instruct (q4f16_1) — small, better quality',
    sizeHint: '~1–1.5 GB',
    tier: 'small'
  },
  {
    id: 'Llama-3-8B-Instruct-q4f16_1-MLC',
    label: 'Llama 3 8B Instruct (q4f16_1) — better quality, heavy',
    sizeHint: '~4–6 GB',
    tier: 'large'
  }
];

export function getDefaultModelId() {
  return WEBLLM_MODELS[0].id;
}

