import { createLocalStubProvider } from './local-stub.js';
import { createLocalWebLLMProvider } from './local-webllm.js';
import { createRemoteOpenAIProvider } from './remote-openai.js';

export function getProvider(settings){
  const id = settings?.llmProvider || 'local:web-llm';
  if (id === 'local:web-llm') return createLocalWebLLMProvider();
  if (id === 'remote:openai') return createRemoteOpenAIProvider();
  return createLocalStubProvider();
}
