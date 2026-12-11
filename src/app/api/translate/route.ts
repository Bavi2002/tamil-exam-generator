import { NextRequest, NextResponse } from 'next/server'
import { extractJsonObject, generateWithBestModel } from '@/lib/llmClient'

export interface TranslateRequest {
  text?: string
  items?: Array<{
    question: string
    options?: string[]
    answer?: string
    explanation?: string
  }>
  targetLang: 'en' | 'ta'
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as TranslateRequest
    const langLabel = body.targetLang === 'en' ? 'English' : 'Tamil (தமிழ்)'

    if (body.items && Array.isArray(body.items) && body.items.length > 0) {
      const prompt = `Translate the following exam questions JSON accurately into ${langLabel}.
Preserve the JSON structure and array length exactly. For MCQ options in English, keep prefixes "A) ", "B) ", "C) ", "D) "; for Tamil, keep "அ) ", "ஆ) ", "இ) ", "ஈ) ". Ensure "answer" matches the translated option verbatim.

Input JSON:
${JSON.stringify({ items: body.items })}

Return ONLY valid JSON:
{ "items": [...] }`

      const result = await generateWithBestModel(prompt, { provider: 'auto' }, true)
      const parsed = JSON.parse(extractJsonObject(result.text))

      return NextResponse.json({
        items: parsed.items,
        provider: result.provider,
        model: result.model,
      })
    }

    const text = (body.text || '').trim()
    if (!text) {
      return NextResponse.json({ error: 'Text is required' }, { status: 400 })
    }

    const prompt = `Translate the following text accurately and naturally into ${langLabel}. Return ONLY valid JSON: { "translatedText": "..." }

Text:
"""
${text.slice(0, 12000)}
"""`

    const result = await generateWithBestModel(prompt, { provider: 'auto' }, true)
    const parsed = JSON.parse(extractJsonObject(result.text))

    return NextResponse.json({
      translatedText: parsed.translatedText || '',
      provider: result.provider,
      model: result.model,
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error'
    return NextResponse.json(
      { error: msg === 'NO_MODEL_CONFIGURED' ? 'NO_MODEL_CONFIGURED' : 'TRANSLATE_FAILED', message: msg },
      { status: msg === 'NO_MODEL_CONFIGURED' ? 503 : 502 }
    )
  }
}
