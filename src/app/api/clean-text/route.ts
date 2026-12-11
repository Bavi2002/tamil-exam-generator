import { NextRequest, NextResponse } from 'next/server'
import { extractJsonObject, generateWithBestModel } from '@/lib/llmClient'

/**
 * Cleans noisy OCR / broken-encoding Tamil text using the configured
 * Modal.com Ollama or Gemini model while preserving factual content.
 */
export async function POST(req: NextRequest) {
  try {
    const { text } = (await req.json()) as { text?: string }
    const raw = (text || '').trim()

    if (!raw || raw.length < 10) {
      return NextResponse.json({ error: 'Text is too short' }, { status: 400 })
    }

    const prompt = `You are a Tamil proofreader and OCR post-processor.
Clean and restore the following extracted Tamil text:
1. Remove OCR noise, stray symbols (|, %, &, #, random Latin characters like "hil", "iY", "PR AGE"), and broken page numbers.
2. Fix broken Tamil word spacing (e.g. "த மி ழ்" -> "தமிழ்") and restore missing Tamil vowel signs (e.g. "கு ற ப் பு" -> "குறிப்பு", "அறமுகம்" -> "அறிமுகம்", "க.மு." -> "கி.மு.").
3. Preserve the original facts, sentences, and structure accurately—do NOT summarize or invent new information.

Return ONLY valid JSON:
{ "cleanedText": "..." }

Raw Extracted Text:
"""
${raw.slice(0, 12000)}
"""`

    const result = await generateWithBestModel(prompt, { provider: 'auto' }, true)
    const parsed = JSON.parse(extractJsonObject(result.text))

    return NextResponse.json({
      cleanedText: parsed.cleanedText || raw,
      provider: result.provider,
      model: result.model,
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error'
    return NextResponse.json(
      { error: msg === 'NO_MODEL_CONFIGURED' ? 'NO_MODEL_CONFIGURED' : 'CLEAN_FAILED', message: msg },
      { status: msg === 'NO_MODEL_CONFIGURED' ? 503 : 502 }
    )
  }
}
