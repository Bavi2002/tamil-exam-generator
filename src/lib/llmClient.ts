export type ModelProvider = 'auto' | 'modal-ollama' | 'gemini'

export interface LlmConfig {
  provider?: ModelProvider
  modalUrl?: string
  ollamaModel?: string
  geminiApiKey?: string
}

export interface LlmCallResult {
  text: string
  provider: 'modal-ollama' | 'gemini'
  model: string
}

function normalizeModalBaseUrl(rawUrl?: string): string {
  const trimmed = (rawUrl || '').trim().replace(/\/+$/, '')
  return trimmed
}

export function extractJsonObject(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim()

  const firstBrace = cleaned.indexOf('{')
  const lastBrace = cleaned.lastIndexOf('}')
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return cleaned.slice(firstBrace, lastBrace + 1)
  }
  return cleaned
}

export async function callModalOllama(
  prompt: string,
  config: LlmConfig,
  expectJson = true
): Promise<LlmCallResult> {
  const baseUrl = normalizeModalBaseUrl(config.modalUrl || process.env.MODAL_OLLAMA_URL)
  if (!baseUrl) {
    throw new Error('NO_MODAL_URL')
  }

  const model = (config.ollamaModel || process.env.MODAL_OLLAMA_MODEL || 'gemma3:12b').trim()
  const endpoint = baseUrl.endsWith('/api/generate') || baseUrl.endsWith('/api/chat')
    ? baseUrl
    : `${baseUrl}/api/generate`

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      prompt,
      stream: false,
      temperature: 0.35,
      ...(expectJson ? { format: 'json' } : {}),
    }),
  })

  if (!res.ok) {
    const errText = await res.text()
    throw new Error(`Modal Ollama error (${res.status}): ${errText}`)
  }

  const data = await res.json()
  const text: string =
    data?.response ||
    data?.message?.content ||
    data?.choices?.[0]?.message?.content ||
    ''

  if (!text) {
    throw new Error('Empty response from Modal Ollama')
  }

  return {
    text,
    provider: 'modal-ollama',
    model,
  }
}

export async function callGemini(
  prompt: string,
  config: LlmConfig,
  expectJson = true
): Promise<LlmCallResult> {
  const apiKey = (config.geminiApiKey || process.env.GEMINI_API_KEY || '').trim()
  if (!apiKey) {
    throw new Error('NO_API_KEY')
  }

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.35,
          ...(expectJson ? { responseMimeType: 'application/json' } : {}),
        },
      }),
    }
  )

  if (!res.ok) {
    const errText = await res.text()
    throw new Error(`Gemini API error (${res.status}): ${errText}`)
  }

  const data = await res.json()
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || ''
  if (!text) {
    throw new Error('Empty response from Gemini')
  }

  return {
    text,
    provider: 'gemini',
    model: 'gemini-2.5-flash',
  }
}

export async function generateWithBestModel(
  prompt: string,
  config: LlmConfig,
  expectJson = true
): Promise<LlmCallResult> {
  const provider = config.provider || 'auto'
  const hasModal = Boolean((config.modalUrl || process.env.MODAL_OLLAMA_URL || '').trim())
  const hasGemini = Boolean((config.geminiApiKey || process.env.GEMINI_API_KEY || '').trim())

  if (provider === 'modal-ollama') {
    return callModalOllama(prompt, config, expectJson)
  }
  if (provider === 'gemini') {
    return callGemini(prompt, config, expectJson)
  }

  // 'auto': prefer Modal Ollama if configured, else Gemini
  if (hasModal) {
    try {
      return await callModalOllama(prompt, config, expectJson)
    } catch (err) {
      if (hasGemini) {
        return callGemini(prompt, config, expectJson)
      }
      throw err
    }
  }

  if (hasGemini) {
    return callGemini(prompt, config, expectJson)
  }

  throw new Error('NO_MODEL_CONFIGURED')
}
