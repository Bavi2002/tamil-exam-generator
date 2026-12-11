import { NextRequest, NextResponse } from 'next/server'
import { extractJsonObject, generateWithBestModel } from '@/lib/llmClient'

export interface GenerateRequest {
  text: string
  count?: number
  difficulty?: 'easy' | 'medium' | 'hard'
  types?: Array<'mcq' | 'short' | 'essay'>
}

const DIFFICULTY_LABELS: Record<string, string> = {
  easy: 'எளிய (Easy / Recall)',
  medium: 'நடுத்தர (Medium / Conceptual Understanding)',
  hard: 'கடினமான (Hard / Application & Analysis)',
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as GenerateRequest
    const text = (body.text || '').trim()

    if (!text || text.length < 20) {
      return NextResponse.json(
        { error: 'Insufficient Tamil text provided (minimum 20 characters).' },
        { status: 400 }
      )
    }

    const count = Math.min(Math.max(body.count || 6, 3), 15)
    const difficulty = DIFFICULTY_LABELS[body.difficulty || 'medium'] || DIFFICULTY_LABELS.medium
    const types = body.types?.length ? body.types : ['mcq', 'short']

    const prompt = `You are an expert Tamil academic exam paper setter.
Analyze the following Tamil study material and generate exactly ${count} high-quality exam questions in natural, grammatically accurate Tamil.

Requirements:
- Difficulty: ${difficulty}
- Allowed question types: ${types.join(', ')}
- For "mcq":
  - Provide 4 distinct, plausible options prefixed with "அ) ", "ஆ) ", "இ) ", "ஈ) ".
  - "answer" MUST match one of the 4 options verbatim.
  - "marks": 1
  - Include a brief Tamil "explanation".
- For "short":
  - "marks": 2 or 3
  - Provide a concise Tamil model "answer".
- For "essay":
  - "marks": 5
  - Provide key points for the "answer" in Tamil.
- Base every question strictly on the source text.

Return ONLY valid JSON:
{
  "questions": [
    {
      "type": "mcq" | "short" | "essay",
      "question": "string",
      "options": ["அ) ...", "ஆ) ...", "இ) ...", "ஈ) ..."],
      "answer": "string",
      "explanation": "string",
      "marks": number
    }
  ]
}

Source Text:
"""
${text.slice(0, 12000)}
"""`

    const result = await generateWithBestModel(prompt, { provider: 'auto' }, true)

    const parsed = JSON.parse(extractJsonObject(result.text))
    if (!Array.isArray(parsed?.questions) || parsed.questions.length === 0) {
      return NextResponse.json({ error: 'INVALID_FORMAT' }, { status: 502 })
    }

    return NextResponse.json({
      questions: parsed.questions,
      provider: result.provider,
      model: result.model,
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error'
    if (msg === 'NO_MODEL_CONFIGURED' || msg === 'NO_API_KEY' || msg === 'NO_MODAL_URL') {
      return NextResponse.json({ error: msg }, { status: 503 })
    }
    console.error('Question generation error:', err)
    return NextResponse.json({ error: 'GENERATION_FAILED', message: msg }, { status: 502 })
  }
}
