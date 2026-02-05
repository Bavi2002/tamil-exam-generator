// src/lib/aiQuestions.ts - NULL-SAFE VERSION
export interface ExamQuestion {
  type: 'mcq' | 'short' | 'essay'
  question: string
  options?: string[]
  answer?: string
  explanation?: string
  marks: number
}

export async function generateExamQuestions(ocrText: string): Promise<ExamQuestion[]> {
  console.log('📄 Processing:', ocrText.substring(0, 100))
  
  return new Promise((resolve) => {
    setTimeout(() => {
      const questions = generateUniversalQuestions(ocrText || '')
      console.log('✅ Generated:', questions.length, 'questions')
      resolve(questions)
    }, 2500)
  })
}

function generateUniversalQuestions(text: string): ExamQuestion[] {
  const sentences = extractTamilSentences(safeString(text))
  const keyFacts = identifyKeyFacts(sentences)
  const questions = createQuestionsFromFacts(keyFacts, sentences)
  return questions.slice(0, 8)
}

// ✅ SAFE HELPER - Prevents all undefined errors
function safeString(value: any): string {
  return value ? String(value).trim() : ''
}

function safeSlice(str: string, start: number, end?: number): string {
  return str ? str.slice(start, end) : ''
}

function extractTamilSentences(text: string): string[] {
  if (!text) return []
  
  return text
    .split(/[\n।?!।ஃப்\s]{2,}/)
    .map(s => safeString(s))
    .filter(s => s.length > 20 && s.length < 200)
    .slice(0, 15)
}

function identifyKeyFacts(sentences: string[]): string[] {
  const facts: string[] = []
  
  sentences.forEach((sentence) => {
    const fact = extractFactFromSentence(sentence)
    if (fact && fact.length > 10) {
      facts.push(fact)
    }
  })
  
  return facts.slice(0, 6)
}

function extractFactFromSentence(sentence: string): string | null {
  if (!sentence || sentence.length < 10) return null
  
  const patterns = [
    /(.*?)\s+(?:என்பது|என்று|என்ன|எது)\s+(.*)/i,
    /(.*?)\s+(?:இன்|இன்)\s+(.*?)\s+(?:ஆகும்|இருக்கும்|உள்ளது)/i,
    /(\d+(?:\.\d+)?)\s+(.*?)(?:எண்|மதிப்பு|வேகம்)/i,
    /(.*?)\s+(?:செய்ய|செய்யப்பட|உருவாக்க|மாற்ற)\s+(.*)/i
  ]
  
  for (const pattern of patterns) {
    const match = sentence.match(pattern)
    if (match && match[1] && match[2]) {
      return `${safeString(match[1])} - ${safeString(match[2])}`
    }
  }
  
  const actionWords = ['உள்ளது', 'ஆகும்', 'செய்ய', 'உருவாக்க', 'மாற்ற']
  for (const action of actionWords) {
    if (sentence.includes(action)) {
      return safeSlice(sentence, 0, 100)
    }
  }
  
  return safeSlice(sentence, 0, 80) || null
}

function createQuestionsFromFacts(facts: string[], sentences: string[]): ExamQuestion[] {
  const questions: ExamQuestion[] = []
  
  facts.forEach((fact, index) => {
    if (index >= 6 || !fact) return
    
    const parts = fact.split(' - ')
    const subject = safeString(parts[0])
    const detail = safeString(parts[1] || parts[0])
    
    if (index % 5 < 3) {
      const mcq = createMCQ(subject, detail, sentences)
      questions.push(mcq)
    } else {
      questions.push({
        type: 'short' as const,
        question: `${subject || 'இது'} பற்றி 2 வாக்கியங்கள் எழுதுக.`,
        answer: `${safeSlice(fact, 0, 80)}...`,
        marks: 2
      })
    }
  })
  
  // Always add fallback questions if too few generated
  if (questions.length < 3) {
    questions.push(...fallbackQuestions())
  }
  
  return questions
}

function createMCQ(subject: string, detail: string, sentences: string[]): ExamQuestion {
  const baseOptions = ['அ) ', 'ஆ) ', 'இ) ', 'ஈ) ']
  
  // Safe wrong answers generation
  const wrongAnswers = sentences
    .filter(s => s && s !== detail && s.includes(subject))
    .map(s => safeSlice(s, 0, 25))
    .slice(0, 3)
  
  const options = [
    `${baseOptions[0]}${safeSlice(detail, 0, 25)}`,
    ...wrongAnswers.slice(0, 3).map((wrong, i) => `${baseOptions[i + 1]}${wrong}`)
  ].slice(0, 4)
  
  return {
    type: 'mcq' as const,
    question: `${subject || 'இது'} என்றால் என்ன?`,
    options: options.length ? options : ['அ) விவரம்', 'ஆ) வரையறை', 'இ) பண்பு', 'ஈ) உதாரணம்'],
    answer: options[0] || 'அ) விவரம்',
    explanation: detail,
    marks: 1
  }
}

function fallbackQuestions(): ExamQuestion[] {
  return [
    {
      type: 'mcq' as const,
      question: 'இந்த பாடம்/அத்தியாயம் பற்றி முக்கிய கருத்து என்ன?',
      options: ['அ) அடிப்படைக் கருத்து', 'ஆ) வரையறைகள்', 'இ) பண்புகள்', 'ஈ) உதாரணங்கள்'],
      answer: 'அ) அடிப்படைக் கருத்து',
      explanation: 'பாடத்தின் முதன்மை கருத்து அல்லது வரையறை',
      marks: 1
    },
    {
      type: 'short' as const,
      question: 'இந்த அத்தியாயத்தின் முக்கிய புள்ளி 2 எண்ணிடவும்.',
      answer: '1. முக்கிய வரையறை 2. முக்கிய பண்பு',
      marks: 2
    }
  ]
}
