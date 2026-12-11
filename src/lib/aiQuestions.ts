export interface GenerateOptions {
  count?: number
  difficulty?: 'easy' | 'medium' | 'hard'
  types?: Array<'mcq' | 'short' | 'essay'>
}

export interface ExamQuestion {
  type: 'mcq' | 'short' | 'essay'
  question: string
  options?: string[]
  answer?: string
  explanation?: string
  marks: number
}

export interface GenerateResult {
  questions: ExamQuestion[]
  source: 'modal-ollama' | 'gemini' | 'local'
  model: string
}

export async function generateExamQuestions(
  ocrText: string,
  options: GenerateOptions = {}
): Promise<GenerateResult> {
  const cleanText = safeString(ocrText)

  try {
    const res = await fetch('/api/generate-questions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: cleanText,
        count: options.count ?? 6,
        difficulty: options.difficulty ?? 'medium',
        types: options.types ?? ['mcq', 'short'],
      }),
    })

    if (res.ok) {
      const data = await res.json()
      if (Array.isArray(data.questions) && data.questions.length > 0) {
        return {
          questions: data.questions,
          source: data.provider === 'modal-ollama' ? 'modal-ollama' : 'gemini',
          model: data.model || 'gemma3:12b',
        }
      }
    }
  } catch (err) {
    console.warn('API generation unavailable, falling back to local Tamil generator:', err)
  }

  const localQuestions = generateLocalTamilQuestions(cleanText, options)
  return {
    questions: localQuestions,
    source: 'local',
    model: 'tamil-nlp-local',
  }
}

export async function translateQuestionsApi(
  questions: ExamQuestion[],
  targetLang: 'en' | 'ta'
): Promise<ExamQuestion[]> {
  const res = await fetch('/api/translate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      items: questions.map((q) => ({
        question: q.question,
        options: q.options,
        answer: q.answer,
        explanation: q.explanation,
      })),
      targetLang,
    }),
  })

  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    throw new Error(data.error || 'Translation failed')
  }

  const data = await res.json()
  if (!Array.isArray(data.items)) {
    throw new Error('Invalid translation response')
  }

  return questions.map((q, idx) => ({
    ...q,
    question: data.items[idx]?.question || q.question,
    options: data.items[idx]?.options || q.options,
    answer: data.items[idx]?.answer || q.answer,
    explanation: data.items[idx]?.explanation || q.explanation,
  }))
}

export async function translateTextApi(
  text: string,
  targetLang: 'en' | 'ta'
): Promise<string> {
  const res = await fetch('/api/translate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, targetLang }),
  })

  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    throw new Error(data.error || 'Translation failed')
  }

  const data = await res.json()
  return data.translatedText || text
}

export async function cleanTamilTextApi(text: string): Promise<string> {
  const res = await fetch('/api/clean-text', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  })

  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    throw new Error(data.error || 'Cleanup failed')
  }

  const data = await res.json()
  return data.cleanedText || text
}

function safeString(value: unknown): string {
  return value ? String(value).replace(/\s+/g, ' ').trim() : ''
}

function safeTruncate(str: string, maxWords = 10): string {
  const words = safeString(str).split(' ').filter(Boolean)
  if (words.length <= maxWords) return words.join(' ')
  return words.slice(0, maxWords).join(' ') + '...'
}

function extractTamilSentences(text: string): string[] {
  if (!text) return []
  return text
    .split(/(?<=[.!?।])\s+|\n+/)
    .map((s) => safeString(s))
    .filter((s) => s.length >= 20 && s.length <= 260)
    .slice(0, 25)
}

interface Fact {
  subject: string
  detail: string
  fullSentence: string
}

function identifyKeyFacts(sentences: string[]): Fact[] {
  const facts: Fact[] = []
  const patterns = [
    /^(.{3,60}?)\s+(?:என்பது|என்பவை|எனப்படுவது)\s+(.+)$/,
    /^(.{3,60}?)\s+(?:ஆகும்|உள்ளது|இருக்கிறது|செய்கிறது)\.?$/,
    /^(.{3,60}?)\s*[:\-–]\s*(.+)$/,
  ]

  for (const sentence of sentences) {
    let matched = false
    for (const pattern of patterns) {
      const match = sentence.match(pattern)
      if (match && match[1]) {
        const subject = safeString(match[1])
        const detail = safeString(match[2] || sentence)
        if (subject.length >= 3 && detail.length >= 5) {
          facts.push({ subject, detail, fullSentence: sentence })
          matched = true
          break
        }
      }
    }
    if (!matched && sentence.length >= 30) {
      const words = sentence.split(' ')
      const subject = words.slice(0, Math.min(3, words.length)).join(' ')
      facts.push({ subject, detail: sentence, fullSentence: sentence })
    }
  }

  return facts
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

function createMCQ(fact: Fact, allFacts: Fact[]): ExamQuestion {
  const prefixes = ['அ) ', 'ஆ) ', 'இ) ', 'ஈ) ']
  const correctText = safeTruncate(fact.detail, 8)

  const distractorPool = allFacts
    .filter((f) => f.fullSentence !== fact.fullSentence)
    .map((f) => safeTruncate(f.detail, 8))
    .filter((d) => d && d !== correctText)

  const defaultDistractors = [
    'மேற்கண்ட எதுவும் இல்லை',
    'இதற்குத் தொடர்பில்லாத கருத்து',
    'முழுமையற்ற விளக்கம்',
  ]

  const distractors: string[] = []
  for (const d of [...distractorPool, ...defaultDistractors]) {
    if (distractors.length >= 3) break
    if (!distractors.includes(d) && d !== correctText) {
      distractors.push(d)
    }
  }

  const shuffledTexts = shuffleArray([correctText, ...distractors])
  const options = shuffledTexts.map((text, idx) => `${prefixes[idx]}${text}`)
  const correctIndex = shuffledTexts.indexOf(correctText)

  return {
    type: 'mcq',
    question: `${fact.subject} என்பது எதனைக் குறிக்கிறது?`,
    options,
    answer: options[correctIndex],
    explanation: fact.fullSentence,
    marks: 1,
  }
}

function generateLocalTamilQuestions(text: string, options: GenerateOptions): ExamQuestion[] {
  const count = Math.min(Math.max(options.count ?? 6, 3), 15)
  const allowedTypes = options.types?.length ? options.types : ['mcq', 'short']
  const sentences = extractTamilSentences(text)
  const facts = identifyKeyFacts(sentences)
  const questions: ExamQuestion[] = []

  for (let i = 0; i < count && i < facts.length; i++) {
    const fact = facts[i]
    const type = allowedTypes[i % allowedTypes.length]

    if (type === 'mcq') {
      questions.push(createMCQ(fact, facts))
    } else if (type === 'essay') {
      questions.push({
        type: 'essay',
        question: `${fact.subject} குறித்து விரிவாக விளக்குக.`,
        answer: fact.fullSentence,
        marks: 5,
      })
    } else {
      questions.push({
        type: 'short',
        question: `${fact.subject} பற்றி சுருக்கமாக எழுதுக.`,
        answer: fact.fullSentence,
        marks: 2,
      })
    }
  }

  if (questions.length === 0) {
    return [
      {
        type: 'mcq',
        question: 'கொடுக்கப்பட்ட பாடப்பகுதியின் முதன்மைக் கருத்து என்ன?',
        options: [
          'அ) அடிப்படைக் கருத்து மற்றும் வரையறைகள்',
          'ஆ) வரலாற்றுக் குறிப்புகள் மட்டும்',
          'இ) கணிதச் சமன்பாடுகள் மட்டும்',
          'ஈ) மேற்கண்ட எதுவும் இல்லை',
        ],
        answer: 'அ) அடிப்படைக் கருத்து மற்றும் வரையறைகள்',
        explanation: 'பாடப்பகுதியின் மையக் கருத்தை அடிப்படையாகக் கொண்டது.',
        marks: 1,
      },
      {
        type: 'short',
        question: 'இப்பாடப்பகுதியிலிருந்து இரண்டு முக்கிய குறிப்புகளை எழுதுக.',
        answer: 'பாடப்பகுதியில் உள்ள முக்கிய வரையறைகள் மற்றும் பண்புகள்.',
        marks: 2,
      },
    ]
  }

  return questions
}
