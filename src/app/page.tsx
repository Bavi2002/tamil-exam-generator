'use client'

import { useEffect, useState, useTransition } from 'react'
import {
  FileText,
  Loader2,
  CheckCircle2,
  Download,
  Copy,
  Check,
  Sparkles,
  RotateCcw,
  Printer,
  Eye,
  EyeOff,
  SlidersHorizontal,
  BookOpen,
  AlertCircle,
  Languages,
  Pencil,
  Trash2,
  GraduationCap,
  FileCheck2,
} from 'lucide-react'
import { usePdfUpload } from '@/lib/usePdfUpload'
import {
  generateExamQuestions,
  translateQuestionsApi,
  translateTextApi,
  cleanTamilTextApi,
  type ExamQuestion,
} from '@/lib/aiQuestions'
import { TRANSLATIONS, type UiLang } from '@/lib/i18n'

export default function Home() {
  const [uiLang, setUiLang] = useState<UiLang>('ta')
  const t = TRANSLATIONS[uiLang]

  const [activeStep, setActiveStep] = useState<'upload' | 'review' | 'questions'>('upload')
  const [questions, setQuestions] = useState<ExamQuestion[]>([])
  const [modelUsed, setModelUsed] = useState<string>('')
  const [generationSource, setGenerationSource] = useState<'modal-ollama' | 'gemini' | 'local' | ''>('')
  const [isGenerating, startGenerating] = useTransition()
  const [isTranslating, setIsTranslating] = useState(false)
  const [isCleaning, setIsCleaning] = useState(false)
  const [paperLang, setPaperLang] = useState<'ta' | 'en'>('ta')

  // Exam configuration
  const [questionCount, setQuestionCount] = useState<number>(6)
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium')
  const [selectedTypes, setSelectedTypes] = useState<Array<'mcq' | 'short' | 'essay'>>([
    'mcq',
    'short',
  ])

  // Printable Exam Header Metadata
  const [institution, setInstitution] = useState('')
  const [examTitle, setExamTitle] = useState('')
  const [examDuration, setExamDuration] = useState('')

  // Paper / Quiz / Editor state
  const [viewMode, setViewMode] = useState<'paper' | 'quiz'>('paper')
  const [showAnswers, setShowAnswers] = useState(true)
  const [copied, setCopied] = useState(false)
  const [editableText, setEditableText] = useState('')
  const [editingIndex, setEditingIndex] = useState<number | null>(null)
  const [editDraft, setEditDraft] = useState<ExamQuestion | null>(null)

  // Quiz state
  const [quizAnswers, setQuizAnswers] = useState<Record<number, string>>({})
  const [quizSubmitted, setQuizSubmitted] = useState(false)

  const {
    loading,
    ocrResult,
    progress,
    statusMessage,
    error,
    canRescanOcr,
    getRootProps,
    getInputProps,
    isDragActive,
    setOcrResult,
    setError,
    loadDemoText,
    rescanWithOcr,
  } = usePdfUpload()

  useEffect(() => {
    try {
      const savedLang = localStorage.getItem('tamil-exam-ui-lang')
      if (savedLang === 'en' || savedLang === 'ta') setUiLang(savedLang)
    } catch {
      // ignore storage errors
    }
  }, [])

  const toggleUiLang = () => {
    const next: UiLang = uiLang === 'ta' ? 'en' : 'ta'
    setUiLang(next)
    try {
      localStorage.setItem('tamil-exam-ui-lang', next)
    } catch {
      // ignore
    }
  }

  const currentStep =
    activeStep === 'questions' && questions.length > 0
      ? 'questions'
      : ocrResult && !loading
        ? 'review'
        : 'upload'

  const activeText = editableText || ocrResult?.text || ''

  const toggleType = (type: 'mcq' | 'short' | 'essay') => {
    setSelectedTypes((prev) => {
      if (prev.includes(type)) {
        return prev.length > 1 ? prev.filter((tItem) => tItem !== type) : prev
      }
      return [...prev, type]
    })
  }

  const handleOpenManualText = () => {
    setError(null)
    setOcrResult({
      text: '',
      confidence: 100,
      pages: 1,
      method: 'demo',
      fileName: 'manual-input.txt',
    })
    setEditableText('')
  }

  const handleGenerate = () => {
    if (activeText.trim().length < 20) return

    startGenerating(async () => {
      const result = await generateExamQuestions(activeText, {
        count: questionCount,
        difficulty,
        types: selectedTypes,
      })
      setQuestions(result.questions)
      setModelUsed(result.model)
      setGenerationSource(result.source)
      setPaperLang('ta')
      setViewMode('paper')
      setQuizAnswers({})
      setQuizSubmitted(false)
      setActiveStep('questions')
    })
  }

  const handleCleanText = async () => {
    if (!activeText.trim() || isCleaning) return
    setIsCleaning(true)
    try {
      const cleaned = await cleanTamilTextApi(activeText)
      setEditableText(cleaned)
    } catch {
      alert(
        uiLang === 'ta'
          ? 'தற்போது AI உரை சரிசெய்யும் சேவை கிடைக்கவில்லை.'
          : 'AI text cleanup service is currently unavailable.'
      )
    } finally {
      setIsCleaning(false)
    }
  }

  const handleTranslateSourceText = async (targetLang: 'en' | 'ta') => {
    if (!activeText.trim() || isTranslating) return
    setIsTranslating(true)
    try {
      const translated = await translateTextApi(activeText, targetLang)
      setEditableText(translated)
    } catch {
      alert(
        uiLang === 'ta'
          ? 'தற்போது மொழிபெயர்ப்பு சேவை கிடைக்கவில்லை. சிறிது நேரத்தில் முயற்சிக்கவும்.'
          : 'Translation service is currently unavailable. Please try again shortly.'
      )
    } finally {
      setIsTranslating(false)
    }
  }

  const handleTranslatePaper = async () => {
    if (!questions.length || isTranslating) return
    const targetLang = paperLang === 'ta' ? 'en' : 'ta'
    setIsTranslating(true)
    try {
      const translated = await translateQuestionsApi(questions, targetLang)
      setQuestions(translated)
      setPaperLang(targetLang)
    } catch {
      alert(
        uiLang === 'ta'
          ? 'தற்போது மொழிபெயர்ப்பு சேவை கிடைக்கவில்லை. சிறிது நேரத்தில் முயற்சிக்கவும்.'
          : 'Translation service is currently unavailable. Please try again shortly.'
      )
    } finally {
      setIsTranslating(false)
    }
  }

  const formatQuestionsForExport = (includeAnswers: boolean) => {
    const titleLine = examTitle || (paperLang === 'ta' ? 'தமிழ் தேர்வு வினாத்தாள்' : 'Tamil Exam Paper')
    const metaParts = [institution, examDuration ? `Time: ${examDuration}` : ''].filter(Boolean).join(' | ')
    const header = `${titleLine}\n${metaParts ? metaParts + '\n' : ''}${t.totalMarks}: ${questions.reduce((s, q) => s + q.marks, 0)}\n${'='.repeat(50)}\n\n`

    const body = questions
      .map((q, i) => {
        const typeLabel =
          q.type === 'mcq' ? 'MCQ' : q.type === 'essay' ? t.typeEssay : t.typeShort
        let block = `${i + 1}. ${q.question} [${typeLabel} - ${q.marks}]`
        if (q.options?.length) {
          block += '\n' + q.options.map((opt) => `   ${opt}`).join('\n')
        }
        if (includeAnswers && q.answer) {
          block += `\n   ✔ ${t.answerLabel}: ${q.answer}`
          if (q.explanation) {
            block += `\n   ℹ ${t.explanationLabel}: ${q.explanation}`
          }
        }
        return block
      })
      .join('\n\n')

    return header + body
  }

  const downloadFile = (ext: 'txt' | 'json') => {
    const content =
      ext === 'json'
        ? JSON.stringify({ examTitle, institution, examDuration, questions }, null, 2)
        : formatQuestionsForExport(showAnswers)
    const mime = ext === 'json' ? 'application/json;charset=utf-8' : 'text/plain;charset=utf-8'
    const blob = new Blob([content], { type: mime })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `tamil-exam-paper.${ext}`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const copyAll = async () => {
    await navigator.clipboard.writeText(formatQuestionsForExport(showAnswers))
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const resetAll = () => {
    setActiveStep('upload')
    setQuestions([])
    setEditableText('')
    setModelUsed('')
    setGenerationSource('')
    setOcrResult(null)
    setError(null)
    setEditingIndex(null)
    setQuizAnswers({})
    setQuizSubmitted(false)
  }

  const startEdit = (idx: number) => {
    setEditingIndex(idx)
    setEditDraft({
      ...questions[idx],
      options: questions[idx].options ? [...questions[idx].options] : undefined,
    })
  }

  const saveEdit = () => {
    if (editingIndex === null || !editDraft) return
    setQuestions((prev) => prev.map((q, i) => (i === editingIndex ? editDraft : q)))
    setEditingIndex(null)
    setEditDraft(null)
  }

  const deleteQuestion = (idx: number) => {
    setQuestions((prev) => prev.filter((_, i) => i !== idx))
  }

  const totalMarks = questions.reduce((sum, q) => sum + q.marks, 0)
  const mcqQuestions = questions.filter((q) => q.type === 'mcq')
  const quizScore = mcqQuestions.reduce((score, q) => {
    const qIdx = questions.indexOf(q)
    return quizAnswers[qIdx] === q.answer ? score + q.marks : score
  }, 0)
  const quizMaxMcqMarks = mcqQuestions.reduce((s, q) => s + q.marks, 0)

  return (
    <main className="min-h-screen overflow-x-hidden bg-[#050505] bg-grid-mono text-white selection:bg-white selection:text-black">
      {/* Top Monochrome Navbar */}
      <nav className="sticky top-0 z-30 border-b border-white/10 bg-[#050505]/90 backdrop-blur-xl no-print">
        <div className="max-w-6xl mx-auto px-3.5 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-white text-black flex items-center justify-center font-black text-sm sm:text-base tracking-tighter flex-shrink-0">
              அ
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-bold tracking-tight text-white leading-none truncate">
                {t.brand}
              </p>
              <p className="text-[10px] sm:text-[11px] text-zinc-400 mt-0.5 truncate">
                {t.brandSub}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={toggleUiLang}
              className="inline-flex items-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg border border-white/15 bg-white text-black hover:bg-zinc-200 text-xs font-semibold transition-colors min-h-[36px]"
              title="Switch Language / மொழி மாற்று"
            >
              <Languages className="w-3.5 h-3.5" />
              <span>{uiLang === 'ta' ? 'English' : 'தமிழ்'}</span>
            </button>
          </div>
        </div>
      </nav>

      <div className="max-w-6xl mx-auto px-3.5 sm:px-6 py-6 sm:py-12 space-y-6 sm:space-y-10">
        {/* Hero */}
        <header className="text-center space-y-3 sm:space-y-4 no-print">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-white/15 bg-white/[0.04] text-zinc-300 text-[10px] sm:text-xs font-medium tracking-wide max-w-full">
            <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse flex-shrink-0" />
            <span className="truncate">{t.badge}</span>
          </div>
          <h1 className="text-2xl sm:text-5xl font-extrabold tracking-tight text-white leading-tight">
            {t.heroTitle}
          </h1>
          <p className="text-xs sm:text-base text-zinc-400 max-w-2xl mx-auto leading-relaxed px-2">
            {t.heroDesc}
          </p>
        </header>

        {/* Responsive Stepper */}
        <div className="flex items-center justify-center no-print">
          <ol className="grid grid-cols-3 w-full max-w-2xl gap-1.5 sm:gap-2 p-1.5 rounded-2xl border border-white/10 bg-[#0d0d0d]">
            {[
              { id: 'upload', label: t.stepUpload },
              { id: 'review', label: t.stepReview },
              { id: 'questions', label: t.stepQuestions },
            ].map((step, idx) => {
              const isActive = currentStep === step.id
              const isDone =
                (currentStep === 'review' && idx === 0) ||
                (currentStep === 'questions' && idx < 2)
              return (
                <li
                  key={step.id}
                  className={`flex items-center justify-center gap-1.5 px-2 sm:px-4 py-2 rounded-xl text-[11px] sm:text-xs font-semibold tracking-wide text-center transition-all ${
                    isActive
                      ? 'bg-white text-black shadow-sm'
                      : isDone
                        ? 'bg-white/10 text-white'
                        : 'text-zinc-500'
                  }`}
                >
                  {isDone && <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0 hidden sm:inline" />}
                  <span className="truncate">{step.label}</span>
                </li>
              )
            })}
          </ol>
        </div>

        {/* STEP 1: Upload */}
        {currentStep === 'upload' && (
          <section className="max-w-2xl mx-auto space-y-4 no-print">
            <div className="bg-[#0c0c0c] rounded-3xl p-6 sm:p-10 border border-white/10 shadow-2xl">
              <div
                {...getRootProps()}
                className={`border border-dashed rounded-2xl p-8 sm:p-14 text-center transition-all cursor-pointer ${
                  isDragActive
                    ? 'border-white bg-white/[0.06]'
                    : 'border-white/20 hover:border-white/50 hover:bg-white/[0.02]'
                } ${loading ? 'opacity-60 pointer-events-none' : ''}`}
              >
                <input {...getInputProps()} />
                {loading ? (
                  <div className="space-y-4">
                    <Loader2 className="w-12 h-12 mx-auto animate-spin text-white" />
                    <div className="space-y-1">
                      <p className="text-base font-semibold text-white">
                        {statusMessage || 'Processing PDF...'}
                      </p>
                      <p className="text-xs font-mono text-zinc-400">{Math.round(progress)}%</p>
                    </div>
                    <div className="w-full max-w-xs mx-auto bg-white/10 rounded-full h-1.5 overflow-hidden">
                      <div
                        className="bg-white h-full transition-all duration-300"
                        style={{ width: `${Math.min(progress, 100)}%` }}
                      />
                    </div>
                  </div>
                ) : error ? (
                  <div className="space-y-4">
                    <AlertCircle className="w-12 h-12 mx-auto text-white" />
                    <p className="text-sm font-medium text-zinc-200">{error}</p>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        setError(null)
                      }}
                      className="inline-flex items-center gap-2 bg-white text-black px-5 py-2.5 rounded-xl text-xs font-bold hover:bg-zinc-200 transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      {t.retry}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="w-14 h-14 mx-auto rounded-2xl border border-white/15 bg-white/[0.04] text-white flex items-center justify-center">
                      <FileText className="w-7 h-7" />
                    </div>
                    <div className="space-y-1.5">
                      <h2 className="text-lg sm:text-xl font-bold text-white">{t.dropTitle}</h2>
                      <p className="text-xs sm:text-sm text-zinc-400">{t.dropSub}</p>
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-5 pt-5 border-t border-white/10 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <span className="text-xs text-zinc-400 text-center sm:text-left">{t.orPasteText}</span>
                <div className="grid grid-cols-2 sm:flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleOpenManualText}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-semibold text-white transition-colors"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>{t.pasteBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={loadDemoText}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-2 rounded-xl bg-white text-black hover:bg-zinc-200 text-xs font-semibold transition-colors"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>{t.loadDemo}</span>
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* STEP 2: Review & Configure */}
        {currentStep === 'review' && ocrResult && (
          <section className="space-y-4 sm:space-y-6 no-print">
            <div className="grid grid-cols-3 gap-2 sm:gap-4">
              <div className="bg-[#0c0c0c] rounded-2xl p-3 sm:p-4 border border-white/10 flex items-center gap-2 sm:gap-3">
                <CheckCircle2 className="w-5 h-5 sm:w-6 sm:h-6 text-white flex-shrink-0 hidden sm:block" />
                <div className="min-w-0">
                  <p className="text-[10px] sm:text-[11px] uppercase tracking-wider text-zinc-500 truncate">
                    {t.methodLabel}
                  </p>
                  <p className="text-xs sm:text-sm font-bold text-white truncate">
                    {ocrResult.method === 'tesseract-ocr'
                      ? t.methodOcr
                      : ocrResult.method === 'demo'
                        ? t.methodDemo
                        : t.methodPdf}
                  </p>
                </div>
              </div>
              <div className="bg-[#0c0c0c] rounded-2xl p-3 sm:p-4 border border-white/10 min-w-0">
                <p className="text-[10px] sm:text-[11px] uppercase tracking-wider text-zinc-500 truncate">
                  {t.accuracy} / {t.pages}
                </p>
                <p className="text-xs sm:text-sm font-bold text-white mt-0.5 truncate">
                  {ocrResult.confidence.toFixed(1)}% • {ocrResult.pages}
                </p>
              </div>
              <div className="bg-[#0c0c0c] rounded-2xl p-3 sm:p-4 border border-white/10 min-w-0">
                <p className="text-[10px] sm:text-[11px] uppercase tracking-wider text-zinc-500 truncate">
                  {t.characters}
                </p>
                <p className="text-xs sm:text-sm font-bold text-white mt-0.5 truncate">
                  {activeText.length.toLocaleString()}
                </p>
              </div>
            </div>

            <div className="grid lg:grid-cols-3 gap-5 sm:gap-6">
              {/* Editable Source Text */}
              <div className="lg:col-span-2 bg-[#0c0c0c] rounded-3xl p-4 sm:p-6 border border-white/10 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <h2 className="text-sm sm:text-base font-bold text-white">{t.extractedTextTitle}</h2>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isCleaning || !activeText.trim()}
                      onClick={handleCleanText}
                      className="inline-flex items-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg bg-white text-black hover:bg-zinc-200 text-xs font-semibold disabled:opacity-40"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      {isCleaning ? t.cleaningText : t.cleanTextBtn}
                    </button>
                    {canRescanOcr && (
                      <button
                        type="button"
                        disabled={loading}
                        onClick={rescanWithOcr}
                        className="inline-flex items-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium text-zinc-200 disabled:opacity-40"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        {t.rescanOcrBtn}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isTranslating || !activeText.trim()}
                      onClick={() => handleTranslateSourceText(uiLang === 'ta' ? 'en' : 'ta')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium text-zinc-200 disabled:opacity-40"
                    >
                      <Languages className="w-3.5 h-3.5" />
                      {isTranslating
                        ? t.translating
                        : uiLang === 'ta'
                          ? t.translateTextEn
                          : t.translateTextTa}
                    </button>
                    <button
                      type="button"
                      onClick={resetAll}
                      className="inline-flex items-center gap-1 px-3 py-2 sm:py-1.5 rounded-lg border border-white/10 text-xs font-medium text-zinc-400 hover:text-white"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      {t.changePdf}
                    </button>
                  </div>
                </div>
                <textarea
                  value={editableText || ocrResult.text}
                  onChange={(e) => setEditableText(e.target.value)}
                  rows={9}
                  className="w-full rounded-2xl border border-white/10 bg-[#050505] p-3.5 sm:p-4 text-sm text-zinc-100 leading-relaxed focus:outline-none focus:border-white/40 placeholder:text-zinc-600 sm:min-h-[300px]"
                  placeholder="தமிழ் பாடப்பகுதியை இங்கே ஒட்டவும்..."
                />
              </div>

              {/* Exam Settings */}
              <div className="bg-[#0c0c0c] rounded-3xl p-6 border border-white/10 space-y-5">
                <div className="flex items-center gap-2 font-bold text-white text-base">
                  <SlidersHorizontal className="w-4 h-4" />
                  <h2>{t.examSettings}</h2>
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between text-xs text-zinc-400">
                    <span>{t.questionCount}</span>
                    <span className="font-mono font-bold text-white">{questionCount}</span>
                  </div>
                  <input
                    type="range"
                    min={3}
                    max={15}
                    value={questionCount}
                    onChange={(e) => setQuestionCount(Number(e.target.value))}
                    className="w-full accent-white"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-xs text-zinc-400 block">{t.difficulty}</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'easy', label: t.diffEasy },
                      { id: 'medium', label: t.diffMedium },
                      { id: 'hard', label: t.diffHard },
                    ].map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setDifficulty(d.id as 'easy' | 'medium' | 'hard')}
                        className={`py-2 px-2 rounded-xl text-xs font-semibold border transition-all ${
                          difficulty === d.id
                            ? 'bg-white text-black border-white'
                            : 'bg-white/[0.03] text-zinc-400 border-white/10 hover:text-white'
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs text-zinc-400 block">{t.questionTypes}</label>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { id: 'mcq', label: t.typeMcq },
                      { id: 'short', label: t.typeShort },
                      { id: 'essay', label: t.typeEssay },
                    ].map((typeItem) => {
                      const active = selectedTypes.includes(typeItem.id as 'mcq' | 'short' | 'essay')
                      return (
                        <button
                          key={typeItem.id}
                          type="button"
                          onClick={() => toggleType(typeItem.id as 'mcq' | 'short' | 'essay')}
                          className={`py-1.5 px-3 rounded-xl text-xs font-semibold border transition-all ${
                            active
                              ? 'bg-white text-black border-white'
                              : 'bg-white/[0.03] text-zinc-400 border-white/10 hover:text-white'
                          }`}
                        >
                          {typeItem.label}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Printable Header Fields */}
                <div className="pt-3 border-t border-white/10 space-y-2.5">
                  <label className="text-xs text-zinc-400 block">{t.examMetaTitle}</label>
                  <input
                    type="text"
                    value={institution}
                    onChange={(e) => setInstitution(e.target.value)}
                    placeholder={t.institutionPlaceholder}
                    className="w-full rounded-xl border border-white/10 bg-[#050505] px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-white/40"
                  />
                  <input
                    type="text"
                    value={examTitle}
                    onChange={(e) => setExamTitle(e.target.value)}
                    placeholder={t.examTitlePlaceholder}
                    className="w-full rounded-xl border border-white/10 bg-[#050505] px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-white/40"
                  />
                  <input
                    type="text"
                    value={examDuration}
                    onChange={(e) => setExamDuration(e.target.value)}
                    placeholder={t.durationPlaceholder}
                    className="w-full rounded-xl border border-white/10 bg-[#050505] px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-white/40"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleGenerate}
                  disabled={isGenerating || activeText.trim().length < 20}
                  className="w-full bg-white text-black py-3.5 px-6 rounded-2xl font-bold text-sm hover:bg-zinc-200 transition-all disabled:opacity-40 flex items-center justify-center gap-2"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{t.generatingBtn}</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>{t.generateBtn}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </section>
        )}

        {/* STEP 3: Generated Exam Paper & Quiz Mode */}
        {currentStep === 'questions' && questions.length > 0 && (
          <section className="space-y-6">
            {/* Print-Only Formal Exam Header */}
            <div className="hidden print-only border-b-2 border-black pb-4 mb-6 text-black">
              {institution && (
                <p className="text-sm font-semibold text-center uppercase tracking-wider">
                  {institution}
                </p>
              )}
              <h2 className="text-2xl font-bold text-center mt-1">
                {examTitle || (paperLang === 'ta' ? 'தமிழ் தேர்வு வினாத்தாள்' : 'Tamil Examination Paper')}
              </h2>
              <div className="flex justify-between text-xs mt-3 font-medium">
                <span>
                  {examDuration ? `${examDuration} • ` : ''}
                  {questions.length} {t.questionsReady}
                </span>
                <span>
                  {t.totalMarks}: {totalMarks}
                </span>
              </div>
            </div>

            {/* Control Toolbar */}
            <div className="bg-[#0c0c0c] rounded-3xl p-4 sm:p-5 border border-white/10 flex flex-col gap-4 no-print">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-white text-black">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {questions.length} {t.questionsReady}
                  </span>
                  <span className="px-3 py-1 rounded-full text-xs font-semibold border border-white/15 text-zinc-200">
                    {t.totalMarks}: {totalMarks}
                  </span>
                  {modelUsed && (
                    <span className="px-3 py-1 rounded-full text-xs font-mono border border-white/10 text-zinc-400">
                      {generationSource === 'modal-ollama'
                        ? `Modal • ${modelUsed}`
                        : generationSource === 'gemini'
                          ? 'Gemini 2.5 Flash'
                          : 'Local Tamil NLP'}
                    </span>
                  )}
                </div>

                {/* Mode Toggle: Paper vs Interactive Quiz */}
                <div className="grid grid-cols-2 w-full sm:w-auto rounded-xl border border-white/15 p-0.5 bg-[#050505]">
                  <button
                    type="button"
                    onClick={() => setViewMode('paper')}
                    className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      viewMode === 'paper' ? 'bg-white text-black' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    <FileCheck2 className="w-3.5 h-3.5" />
                    {t.modePaper}
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('quiz')}
                    className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      viewMode === 'quiz' ? 'bg-white text-black' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    <GraduationCap className="w-3.5 h-3.5" />
                    {t.modeQuiz}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 pt-3 border-t border-white/10">
                {viewMode === 'paper' && (
                  <button
                    type="button"
                    onClick={() => setShowAnswers((v) => !v)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 sm:py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-semibold text-zinc-200"
                  >
                    {showAnswers ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    <span>{showAnswers ? t.hideAnswers : t.showAnswers}</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={isTranslating}
                  onClick={handleTranslatePaper}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 sm:py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-semibold text-zinc-200 disabled:opacity-40"
                >
                  <Languages className="w-3.5 h-3.5" />
                  <span>
                    {isTranslating
                      ? t.translating
                      : paperLang === 'ta'
                        ? t.translatePaperEn
                        : t.translatePaperTa}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={copyAll}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 sm:py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-semibold text-zinc-200"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? t.copied : t.copy}</span>
                </button>

                <button
                  type="button"
                  onClick={() => downloadFile('txt')}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 sm:py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-semibold text-zinc-200"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>TXT</span>
                </button>

                <button
                  type="button"
                  onClick={() => downloadFile('json')}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 sm:py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-semibold text-zinc-200"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>JSON</span>
                </button>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-2 rounded-xl bg-white text-black hover:bg-zinc-200 text-xs font-bold"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{t.printPdf}</span>
                </button>

                <button
                  type="button"
                  onClick={resetAll}
                  className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 sm:py-2 rounded-xl border border-white/10 text-xs font-semibold text-zinc-400 hover:text-white"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t.newExam}</span>
                </button>
              </div>
            </div>

            {/* Quiz Score Banner */}
            {viewMode === 'quiz' && quizSubmitted && (
              <div className="bg-[#0c0c0c] border border-white/25 rounded-3xl p-6 flex flex-col sm:flex-row items-center justify-between gap-4 no-print">
                <div>
                  <p className="text-xs uppercase tracking-widest text-zinc-400">{t.quizScore}</p>
                  <p className="text-3xl font-black text-white mt-1">
                    {quizScore} / {quizMaxMcqMarks}{' '}
                    <span className="text-base font-medium text-zinc-400">
                      ({quizMaxMcqMarks ? Math.round((quizScore / quizMaxMcqMarks) * 100) : 0}%)
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setQuizAnswers({})
                    setQuizSubmitted(false)
                  }}
                  className="px-5 py-2.5 rounded-xl bg-white text-black text-xs font-bold hover:bg-zinc-200"
                >
                  {t.resetQuiz}
                </button>
              </div>
            )}

            {/* Questions Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
              {questions.map((q, index) => {
                const isEditing = editingIndex === index && editDraft

                return (
                  <article
                    key={index}
                    className="bg-[#0c0c0c] rounded-3xl p-4 sm:p-6 border border-white/10 space-y-4 print-card break-words"
                  >
                    {isEditing ? (
                      <div className="space-y-3 no-print">
                        <textarea
                          value={editDraft.question}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, question: e.target.value })
                          }
                          rows={2}
                          className="w-full rounded-xl border border-white/20 bg-[#050505] p-3 text-sm text-white"
                        />
                        {editDraft.options?.map((opt, oIdx) => (
                          <input
                            key={oIdx}
                            type="text"
                            value={opt}
                            onChange={(e) => {
                              const nextOpts = [...(editDraft.options || [])]
                              nextOpts[oIdx] = e.target.value
                              setEditDraft({ ...editDraft, options: nextOpts })
                            }}
                            className="w-full rounded-xl border border-white/15 bg-[#050505] px-3 py-2 text-xs text-white"
                          />
                        ))}
                        <input
                          type="text"
                          value={editDraft.answer || ''}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, answer: e.target.value })
                          }
                          placeholder={t.answerLabel}
                          className="w-full rounded-xl border border-white/15 bg-[#050505] px-3 py-2 text-xs text-white"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingIndex(null)}
                            className="px-3 py-1.5 rounded-lg border border-white/15 text-xs text-zinc-400"
                          >
                            {t.close}
                          </button>
                          <button
                            type="button"
                            onClick={saveEdit}
                            className="px-3 py-1.5 rounded-lg bg-white text-black text-xs font-bold"
                          >
                            {t.saveEdit}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3">
                            <span className="w-8 h-8 rounded-lg bg-white text-black flex items-center justify-center font-bold text-xs flex-shrink-0">
                              {String(index + 1).padStart(2, '0')}
                            </span>
                            <div className="space-y-2">
                              <h3 className="text-base font-bold text-white leading-snug">
                                {q.question}
                              </h3>
                              <div className="flex items-center gap-2 text-[11px]">
                                <span className="px-2 py-0.5 rounded-md border border-white/15 text-zinc-300 font-medium">
                                  {q.type === 'mcq'
                                    ? t.typeMcq
                                    : q.type === 'essay'
                                      ? t.typeEssay
                                      : t.typeShort}
                                </span>
                                <span className="px-2 py-0.5 rounded-md bg-white/10 text-white font-semibold">
                                  {q.marks} {q.marks === 1 ? t.markLabel : t.marksLabel}
                                </span>
                              </div>
                            </div>
                          </div>

                          {viewMode === 'paper' && (
                            <div className="flex items-center gap-1 no-print">
                              <button
                                type="button"
                                onClick={() => startEdit(index)}
                                title={t.editQuestion}
                                className="p-1.5 rounded-lg text-zinc-500 hover:text-white hover:bg-white/10"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteQuestion(index)}
                                title={t.deleteQuestion}
                                className="p-1.5 rounded-lg text-zinc-500 hover:text-white hover:bg-white/10"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>

                        {q.options && q.options.length > 0 && (
                          <div className="space-y-2">
                            {q.options.map((option, i) => {
                              const isSelected = quizAnswers[index] === option
                              const isCorrectOpt = q.answer === option
                              const showPaperCorrect = viewMode === 'paper' && showAnswers && isCorrectOpt

                              let optionClass =
                                'border-white/10 bg-[#070707] text-zinc-300 hover:border-white/30'
                              if (showPaperCorrect) {
                                optionClass = 'border-white bg-white text-black font-semibold'
                              } else if (viewMode === 'quiz') {
                                if (quizSubmitted) {
                                  if (isCorrectOpt) {
                                    optionClass = 'border-white bg-white text-black font-semibold'
                                  } else if (isSelected && !isCorrectOpt) {
                                    optionClass =
                                      'border-zinc-500 bg-zinc-900 text-zinc-400 line-through'
                                  }
                                } else if (isSelected) {
                                  optionClass = 'border-white bg-white/15 text-white font-semibold'
                                }
                              }

                              return (
                                <button
                                  key={i}
                                  type="button"
                                  disabled={viewMode === 'paper' || quizSubmitted}
                                  onClick={() =>
                                    setQuizAnswers((prev) => ({ ...prev, [index]: option }))
                                  }
                                  className={`w-full text-left flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-sm transition-all ${optionClass}`}
                                >
                                  <span>{option}</span>
                                  {viewMode === 'quiz' && quizSubmitted && isCorrectOpt && (
                                    <Check className="w-4 h-4 flex-shrink-0" />
                                  )}
                                </button>
                              )
                            })}
                          </div>
                        )}

                        {viewMode === 'quiz' && q.type !== 'mcq' && (
                          <textarea
                            rows={2}
                            disabled={quizSubmitted}
                            value={quizAnswers[index] || ''}
                            onChange={(e) =>
                              setQuizAnswers((prev) => ({ ...prev, [index]: e.target.value }))
                            }
                            placeholder={t.shortAnswerPlaceholder}
                            className="w-full rounded-xl border border-white/10 bg-[#050505] p-3 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-white/40"
                          />
                        )}

                        {((viewMode === 'paper' && showAnswers) ||
                          (viewMode === 'quiz' && quizSubmitted)) &&
                          q.answer && (
                            <div className="rounded-2xl border border-white/15 bg-white/[0.03] p-3.5 text-xs space-y-1">
                              <p className="font-semibold text-white">
                                ✔ {t.answerLabel}: {q.answer}
                              </p>
                              {q.explanation && (
                                <p className="text-zinc-400 leading-relaxed">
                                  {t.explanationLabel}: {q.explanation}
                                </p>
                              )}
                            </div>
                          )}
                      </>
                    )}
                  </article>
                )
              })}
            </div>

            {viewMode === 'quiz' && !quizSubmitted && (
              <div className="flex justify-center pt-2 no-print">
                <button
                  type="button"
                  onClick={() => setQuizSubmitted(true)}
                  className="w-full sm:w-auto px-8 py-4 sm:py-3.5 rounded-2xl bg-white text-black font-bold text-sm hover:bg-zinc-200 transition-colors"
                >
                  {t.submitQuiz}
                </button>
              </div>
            )}
          </section>
        )}

        <footer className="text-center text-xs text-zinc-600 pt-8 pb-4 no-print">
          <p>{t.footerText}</p>
        </footer>
      </div>
    </main>
  )
}
