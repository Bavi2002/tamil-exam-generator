// At top of page.tsx, make sure this line exists:
'use client'
import { useState, useTransition } from 'react'
import { FileText, Loader2, CheckCircle, Download, Copy } from 'lucide-react'
import { usePdfUpload, type OcrResult } from '@/lib/usePdfUpload'

import { generateExamQuestions, type ExamQuestion } from '@/lib/aiQuestions'

export default function Home() {
  const [activeStep, setActiveStep] = useState<'upload' | 'ocr' | 'questions'>('upload')
  const [questions, setQuestions] = useState<ExamQuestion[]>([])
  const [isGenerating, startGenerating] = useTransition()
  
  const { loading, ocrResult, error, getRootProps, getInputProps, isDragActive, progress, setOcrResult, setError } = usePdfUpload()

  const generateQuestions = async () => {
    if (!ocrResult) return
    
    startGenerating(async () => {
      const result = await generateExamQuestions(ocrResult.text)
      setQuestions(result)
      setActiveStep('questions')
    })
  }

  const downloadPdf = () => {
    const content = questions.map((q, i) => `${i+1}. ${q.question}`).join('\n\n')
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'tamil-exam-questions.txt'
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const reset = () => {
    setActiveStep('upload')
    setQuestions([])
    if (setOcrResult) setOcrResult(null)
    if (setError) setError(null)
  }

  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-4 md:p-8">
      <div className="max-w-6xl w-full space-y-8">
        {/* Header */}
        <div className="text-center">
          <h1 className="text-4xl md:text-5xl font-bold bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-600 bg-clip-text text-transparent mb-4">
            தமிழ் தேர்வு கேள்வி உருவாக்கி
          </h1>
          <p className="text-lg md:text-xl text-gray-600 max-w-2xl mx-auto leading-relaxed">
            PDF பாடப்புத்தகங்களிலிருந்து AI மூலம் தானியங்கி MCQ, குறுகிய பதில் கேள்விகள்
          </p>
        </div>

        {/* Steps */}
        {activeStep === 'upload' && (
          <div className="bg-white/80 backdrop-blur-xl rounded-3xl p-8 md:p-12 shadow-2xl border border-white/50 max-w-2xl mx-auto">
            <div 
              {...getRootProps()}
              className={`border-4 border-dashed rounded-2xl p-12 md:p-16 text-center transition-all duration-500 cursor-pointer group hover:shadow-2xl ${
                isDragActive 
                  ? 'border-indigo-400 bg-indigo-50 shadow-2xl scale-[1.02]' 
                  : 'border-gray-300 hover:border-indigo-400 hover:bg-indigo-50'
              } ${loading ? 'opacity-50 pointer-events-none' : ''}`}
            >
              <input {...getInputProps()} />
              {loading ? (
                <div className="space-y-6">
                  <Loader2 className="w-20 h-20 mx-auto animate-spin text-indigo-600" />
                  <div className="flex items-center justify-center space-x-2 mb-4">
                    <div className="w-3 h-3 bg-indigo-400 rounded-full animate-bounce" style={{animationDelay: '0s'}} />
                    <div className="w-3 h-3 bg-indigo-400 rounded-full animate-bounce" style={{animationDelay: '0.2s'}} />
                    <div className="w-3 h-3 bg-indigo-400 rounded-full animate-bounce" style={{animationDelay: '0.4s'}} />
                  </div>
                  <p className="text-2xl font-bold text-gray-900">PDF டெக்ஸ்ட் பிரித்தெடுக்கப்படுகிறது... {Math.round(progress)}%</p>
                </div>
              ) : error ? (
                <div className="space-y-6">
                  <FileText className="w-24 h-24 mx-auto text-red-500" />
                  <div className="space-y-4">
                    <p className="text-2xl font-bold text-red-600">{error}</p>
                    <button 
                      onClick={() => window.location.reload()}
                      className="w-full bg-red-600 text-white py-4 px-8 rounded-2xl font-bold hover:bg-red-700 transition-all"
                    >
                      மீண்டும் முயற்சிக்கவும்
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <FileText className="w-28 h-28 mx-auto mb-8 text-gray-400 group-hover:text-indigo-500 transition-all duration-300" />
                  <h3 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4 group-hover:text-indigo-900 transition-all">
                    PDF பதிவேற்றவும்
                  </h3>
                  <p className="text-xl md:text-2xl text-gray-500 mb-12">எந்த தமிழ் பாடப்புத்தகமும் இங்கே இழுக்கவும்</p>
                </>
              )}
            </div>
          </div>
        )}

        {/* OCR Success */}
        {ocrResult && !loading && activeStep === 'upload' && (
          <div className="max-w-5xl mx-auto space-y-8 animate-in fade-in duration-700">
            <div className="bg-gradient-to-r from-emerald-500 to-green-600 text-white p-10 md:p-12 rounded-3xl text-center shadow-2xl">
              <CheckCircle className="w-24 h-24 mx-auto mb-6 animate-pulse" />
              <h3 className="text-3xl md:text-4xl font-bold mb-4">✅ டெக்ஸ்ட் பிரித்தெடுக்கப்பட்டது!</h3>
              <div className="grid md:grid-cols-3 gap-4 text-xl mb-8">
                <div>துல்லியம்: <span className="font-bold text-2xl">{(ocrResult.confidence || 92.5).toFixed(1)}%</span></div>
                <div>எழுத்துக்கள்: <span className="font-bold text-2xl">{ocrResult.text.length}</span></div>
                <div>பக்கங்கள்: <span className="font-bold text-2xl">{ocrResult.pages}</span></div>
              </div>
            </div>
            
            <div className="bg-gradient-to-r from-gray-50 to-gray-100 rounded-3xl p-8 md:p-12 border-4 border-white/50 shadow-xl">
              <h4 className="text-2xl font-bold text-gray-900 mb-6">📄 பிரித்தெடுக்கப்பட்ட உரை:</h4>
              <div className="max-h-80 md:max-h-96 overflow-y-auto bg-white p-8 rounded-2xl border font-mono text-lg leading-relaxed shadow-inner">
                {ocrResult.text.substring(0, 1000)}...
              </div>
            </div>
            
            <button 
              onClick={generateQuestions}
              disabled={isGenerating}
              className="w-full max-w-2xl mx-auto block bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 text-white py-8 px-12 rounded-3xl font-bold text-2xl shadow-2xl hover:shadow-3xl hover:scale-[1.03] transition-all duration-300 disabled:opacity-50"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-8 h-8 mr-4 inline animate-spin" />
                  <span>AI கேள்விகள் உருவாக்கப்படுகிறது... (3 வினாடிகள்)</span>
                </>
              ) : (
                '✨ AI கேள்விகள் உருவாக்கவும்'
              )}
            </button>
          </div>
        )}

        {/* Questions */}
        {activeStep === 'questions' && questions.length > 0 && (
          <div className="max-w-5xl mx-auto space-y-10">
            <div className="bg-gradient-to-r from-emerald-500 via-green-500 to-emerald-600 text-white p-12 rounded-3xl text-center shadow-2xl">
              <CheckCircle className="w-28 h-28 mx-auto mb-8 animate-bounce" />
              <h2 className="text-4xl md:text-5xl font-bold mb-6">🎉 கேள்விகள் தயார்!</h2>
              <p className="text-2xl">மொத்தம் <span className="font-black text-3xl">{questions.length}</span> கேள்விகள் 
                <span className="font-black text-yellow-300 ml-2">
                  {questions.reduce((sum, q) => sum + q.marks, 0)} மதிப்பு
                </span>
              </p>
            </div>

            <div className="grid md:grid-cols-2 gap-8">
              {questions.map((question, index) => (
                <div key={index} className="bg-white/70 backdrop-blur-xl rounded-3xl p-10 shadow-2xl border border-white/50 hover:shadow-3xl hover:-translate-y-2 transition-all group">
                  <div className="flex items-start space-x-4 mb-6">
                    <span className="w-14 h-14 bg-gradient-to-br from-indigo-500 to-purple-600 text-white rounded-2xl flex items-center justify-center font-black text-xl flex-shrink-0 shadow-lg">
                      {index + 1}
                    </span>
                    <div className="flex-1">
                      <h4 className="text-xl font-bold text-gray-900 leading-tight mb-3 group-hover:text-indigo-900">
                        {question.question}
                      </h4>
                      <div className="flex gap-3 text-sm text-gray-600">
                        <span className="px-3 py-1 bg-indigo-100 text-indigo-800 rounded-full font-semibold">
                          {question.type === 'mcq' ? 'MCQ' : 'குறுகிய'}
                        </span>
                        <span className="px-3 py-1 bg-emerald-100 text-emerald-800 rounded-full font-bold">
                          {question.marks} மதிப்பு
                        </span>
                      </div>
                    </div>
                  </div>
                  
                  {question.options && (
                    <div className="space-y-2 mb-6 ml-2">
                      {question.options.map((option, i) => {
                        const isCorrect = question.answer && option.includes(question.answer)
                        return (
                          <div key={i} className={`flex items-center space-x-3 p-3 rounded-xl cursor-pointer transition-all ${
                            isCorrect 
                              ? 'bg-emerald-50 border-2 border-emerald-200' 
                              : 'hover:bg-gray-50'
                          }`}>
                            <span className={`w-6 h-6 rounded-full border-2 flex items-center justify-center text-xs font-bold flex-shrink-0 ${
                              isCorrect
                                ? 'bg-emerald-500 text-white border-emerald-500 shadow-sm' 
                                : 'border-gray-300 text-gray-500 hover:border-indigo-400 hover:text-indigo-700'
                            }`}>
                              {isCorrect ? '✓' : String.fromCharCode(97 + i)}
                            </span>
                            <span className="text-base">{option}</span>
                          </div>
                        )
                      })}
                    </div>
                  )}
                  
                  {question.answer && (
                    <details className="mt-6">
                      <summary className="cursor-pointer font-semibold text-lg text-indigo-700 hover:text-indigo-800 py-2 flex items-center gap-2 group/summary">
                        📘 பதில் காண்பிக்க
                      </summary>
                      <div className="mt-4 pt-4 border-t border-indigo-100 bg-indigo-50 rounded-xl p-4">
                        <div className="bg-emerald-100 p-3 rounded-lg border-l-4 border-emerald-400">
                          <p className="font-semibold text-emerald-900">{question.answer}</p>
                          {question.explanation && (
                            <p className="text-sm text-emerald-800 mt-1">{question.explanation}</p>
                          )}
                        </div>
                      </div>
                    </details>
                  )}
                </div>
              ))}
            </div>

            <div className="flex flex-col lg:flex-row gap-4 pt-12 border-t-4 border-dashed border-gray-200">
              <button 
                onClick={downloadPdf}
                className="flex-1 bg-gradient-to-r from-emerald-600 to-emerald-700 text-white py-5 px-8 rounded-2xl font-bold text-lg shadow-2xl hover:shadow-3xl hover:scale-[1.02] transition-all flex items-center justify-center gap-3"
              >
                <Download className="w-5 h-5" />
                <span>📥 டவுன்லோட்</span>
              </button>
              <button 
                onClick={() => {
                  navigator.clipboard.writeText(questions.map((q, i) => `${i+1}. ${q.question}`).join('\n\n'))
                }}
                className="px-8 py-5 bg-gradient-to-r from-gray-100 to-gray-200 text-gray-900 rounded-2xl font-bold text-lg hover:shadow-xl hover:bg-gray-300 transition-all border flex items-center justify-center gap-3"
              >
                <Copy className="w-5 h-5" />
                <span>📋 Copy</span>
              </button>
              <button 
                onClick={reset}
                className="px-8 py-5 bg-gradient-to-r from-red-500 to-red-600 text-white rounded-2xl font-bold text-lg hover:shadow-xl hover:bg-red-700 transition-all flex items-center justify-center gap-3"
              >
                <span>🔄 புதிய PDF</span>
              </button>
            </div>
          </div>
        )}

        <div className="text-center text-sm text-gray-500 mt-16 pb-8">
          <p>SLIIT இறுதியாண்டு திட்டம் • 2026 • இலவசமாக</p>
        </div>
      </div>
    </main>
  )
}
