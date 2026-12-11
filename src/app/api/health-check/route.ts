import { NextResponse } from 'next/server'

export async function GET() {
  const modalUrl = (process.env.MODAL_OLLAMA_URL || '').trim().replace(/\/+$/, '')
  const hasGemini = Boolean((process.env.GEMINI_API_KEY || '').trim())

  if (!modalUrl) {
    return NextResponse.json({
      ok: hasGemini,
      provider: hasGemini ? 'gemini' : 'local',
      model: hasGemini ? 'gemini-2.5-flash' : 'tamil-nlp-local',
    })
  }

  try {
    const healthUrl = modalUrl.endsWith('/health') ? modalUrl : `${modalUrl}/health`
    const res = await fetch(healthUrl, { method: 'GET', cache: 'no-store' })
    if (res.ok) {
      return NextResponse.json({
        ok: true,
        provider: 'modal-ollama',
        model: process.env.MODAL_OLLAMA_MODEL || 'gemma3:12b',
      })
    }
  } catch {
    // fallback status below
  }

  return NextResponse.json({
    ok: hasGemini,
    provider: hasGemini ? 'gemini' : 'local',
    model: hasGemini ? 'gemini-2.5-flash' : 'tamil-nlp-local',
  })
}
