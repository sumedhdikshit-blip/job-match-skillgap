// The AI model runs here, away from the page, so the screen never freezes
import { env, pipeline } from '@huggingface/transformers'

env.allowLocalModels = false
let model = null

function load() {
  model ||= pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2', {
    dtype: 'q8', // the small version of the model, about 23 MB
    progress_callback: (p) => {
      if (p.status === 'progress' && p.file.endsWith('.onnx')) self.postMessage({ progress: Math.round(p.progress) })
    },
  }).catch((error) => {
    model = null // allow another try
    throw error
  })
  return model
}

self.onmessage = async ({ data: { id, sentences } }) => {
  try {
    const embed = await load()
    const output = await embed(sentences, { pooling: 'mean', normalize: true })
    self.postMessage({ id, vectors: output.tolist() })
  } catch (error) {
    self.postMessage({ id, error: String(error) })
  }
}
