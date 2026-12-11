'use client'
import { useCallback, useState, useEffect } from 'react'
import { useDropzone } from 'react-dropzone'

export interface OcrResult {
  text: string
  confidence: number
  pages: number
  method: 'pdf-text' | 'tesseract-ocr' | 'demo'
  fileName?: string
}

interface PdfTextItem {
  str: string
  width?: number
  height?: number
  transform?: number[]
  hasEOL?: boolean
}

const DEMO_TAMIL_TEXT = `கனிமங்கள் என்பது இயற்கையில் காணப்படும் வேதியியல் சேர்மங்களால் ஆன திடப்பொருட்கள் ஆகும்.
அயனிகள் என்பது எலக்ட்ரான்களை இழந்த அல்லது பெற்ற மின்னூட்டம் கொண்ட அணுக்கள் அல்லது மூலக்கூறுகள் ஆகும்.
சூரியனின் ஒளி பூமியை அடைய சுமார் 8 நிமிடங்கள் 20 வினாடிகள் எடுத்துக்கொள்கிறது.
தூய நீர் சாதாரண வளிமண்டல அழுத்தத்தில் 100°C வெப்பநிலையில் கொதிக்கிறது.
வெற்றிடத்தில் ஒளியின் வேகம் வினாடிக்கு 3 × 10^8 மீட்டர் ஆகும்.`

const TAMIL_COMBINING_RE = /^[\u0B82\u0BBE-\u0BCD\u0BD7]/

/**
 * Reconstructs readable lines & words from PDF.js text items using their
 * (x, y) coordinates so Tamil glyphs/clusters within a word are not split by spaces.
 */
function reconstructPdfPageText(items: PdfTextItem[]): string {
  const positioned = items
    .filter((item) => item.str && item.str.length > 0)
    .map((item) => {
      const t = item.transform || [12, 0, 0, 12, 0, 0]
      const fontSize = Math.max(Math.abs(t[0]) || Math.abs(t[3]) || item.height || 12, 6)
      return {
        str: item.str,
        x: t[4] ?? 0,
        y: t[5] ?? 0,
        width: item.width ?? item.str.length * fontSize * 0.5,
        fontSize,
        hasEOL: Boolean(item.hasEOL),
      }
    })

  if (positioned.length === 0) return ''

  // Group into visual lines by Y coordinate
  const lines: Array<{ y: number; fontSize: number; items: typeof positioned }> = []

  for (const item of positioned) {
    const tolerance = item.fontSize * 0.45
    let line = lines.find((l) => Math.abs(l.y - item.y) <= tolerance)
    if (!line) {
      line = { y: item.y, fontSize: item.fontSize, items: [] }
      lines.push(line)
    }
    line.items.push(item)
  }

  // Sort lines top-to-bottom
  lines.sort((a, b) => b.y - a.y)

  const outputLines: string[] = []

  for (const line of lines) {
    // Sort items left-to-right within the line
    line.items.sort((a, b) => a.x - b.x)

    let lineText = ''
    for (let i = 0; i < line.items.length; i++) {
      const curr = line.items[i]
      if (i === 0) {
        lineText += curr.str
        continue
      }

      const prev = line.items[i - 1]
      const prevEnd = prev.x + prev.width
      const gap = curr.x - prevEnd
      const wordGapThreshold = Math.max(prev.fontSize, curr.fontSize) * 0.25

      const currStartsCombining = TAMIL_COMBINING_RE.test(curr.str)
      const prevEndsSpace = /\s$/.test(lineText)
      const currStartsSpace = /^\s/.test(curr.str)

      if (
        !currStartsCombining &&
        !prevEndsSpace &&
        !currStartsSpace &&
        gap > wordGapThreshold
      ) {
        lineText += ' '
      }
      lineText += curr.str
    }

    const cleaned = lineText.replace(/[ \t]{2,}/g, ' ').trim()
    if (cleaned) {
      outputLines.push(cleaned)
    }
  }

  return outputLines.join('\n').normalize('NFC')
}

/**
 * Enhances contrast & removes light background noise on a rendered PDF canvas
 * before passing it to Tesseract OCR.
 */
function preprocessCanvasForOcr(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const data = imgData.data

  for (let i = 0; i < data.length; i += 4) {
    const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]
    // Contrast boost & soft thresholding for cleaner Tamil script edges
    const boosted = gray > 195 ? 255 : gray < 95 ? 0 : Math.min(255, Math.max(0, (gray - 128) * 1.6 + 128))
    data[i] = boosted
    data[i + 1] = boosted
    data[i + 2] = boosted
  }
  ctx.putImageData(imgData, 0, 0)
}

/**
 * Detects if PDF.js text has broken Tamil spacing or missing vowel signs
 * (common in legacy-encoded Tamil PDFs).
 */
function looksLikeBrokenTamilText(text: string): boolean {
  const tokens = text.split(/\s+/).filter(Boolean)
  if (tokens.length < 15) return false
  const singleCharTokens = tokens.filter((t) => [...t].length <= 2).length
  return singleCharTokens / tokens.length > 0.45
}

export function usePdfUpload() {
  const [loading, setLoading] = useState(false)
  const [ocrResult, setOcrResult] = useState<OcrResult | null>(null)
  const [progress, setProgress] = useState(0)
  const [statusMessage, setStatusMessage] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [lastFile, setLastFile] = useState<File | null>(null)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [pdfjs, setPdfjs] = useState<any>(null)

  useEffect(() => {
    import('pdfjs-dist/webpack')
      .then((module) => {
        setPdfjs(module)
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ;(module as any).GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${(module as any).version}/build/pdf.worker.min.js`
      })
      .catch(() => {
        console.warn('PDF.js failed to load - demo mode available')
      })
  }, [])

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const runTesseractOcr = async (pdf: any, totalPages: number, fileName: string): Promise<OcrResult> => {
    setStatusMessage('ஸ்கேன் செய்யப்பட்ட PDF — தமிழ் OCR இயக்கப்படுகிறது...')
    const { createWorker } = await import('tesseract.js')
    const worker = await createWorker('tam+eng')

    let ocrText = ''
    let totalConf = 0
    const pagesToScan = Math.min(totalPages, 10)

    try {
      for (let i = 1; i <= pagesToScan; i++) {
        setProgress(Math.round((i / pagesToScan) * 80) + 15)
        const page = await pdf.getPage(i)
        const viewport = page.getViewport({ scale: 2.2 })
        const canvas = document.createElement('canvas')
        canvas.width = viewport.width
        canvas.height = viewport.height
        const ctx = canvas.getContext('2d')
        if (ctx) {
          await page.render({ canvasContext: ctx, viewport }).promise
          preprocessCanvasForOcr(canvas)
          const { data } = await worker.recognize(canvas)
          ocrText += data.text.normalize('NFC') + '\n\n'
          totalConf += data.confidence || 85
        }
      }
    } finally {
      await worker.terminate()
    }

    return {
      text: ocrText.trim().slice(0, 15000),
      confidence: Math.round((totalConf / pagesToScan) * 10) / 10,
      pages: totalPages,
      method: 'tesseract-ocr',
      fileName,
    }
  }

  const extractTextFromPDF = useCallback(
    async (file: File, forceOcr = false): Promise<OcrResult> => {
      if (!pdfjs) {
        setStatusMessage('மாதிரி தமிழ் உரை ஏற்றப்படுகிறது...')
        return new Promise((resolve) => {
          setTimeout(() => {
            resolve({
              text: DEMO_TAMIL_TEXT,
              confidence: 95.0,
              pages: 1,
              method: 'demo',
              fileName: file.name,
            })
          }, 800)
        })
      }

      const arrayBuffer = await file.arrayBuffer()
      const typedArray = new Uint8Array(arrayBuffer)
      const pdf = await pdfjs.getDocument(typedArray).promise
      const totalPages = pdf.numPages

      if (forceOcr) {
        return runTesseractOcr(pdf, totalPages, file.name)
      }

      let fullText = ''
      setStatusMessage('PDF பக்கங்களிலிருந்து தமிழ் உரை பிரித்தெடுக்கப்படுகிறது...')

      for (let i = 1; i <= totalPages; i++) {
        setProgress(Math.round((i / totalPages) * 70) + 10)
        const page = await pdf.getPage(i)
        const textContent = await page.getTextContent()
        const pageText = reconstructPdfPageText(textContent.items as PdfTextItem[])
        fullText += pageText + '\n\n'
      }

      const cleaned = fullText.trim()
      if (cleaned.length < 30 || looksLikeBrokenTamilText(cleaned)) {
        return runTesseractOcr(pdf, totalPages, file.name)
      }

      setProgress(98)
      return {
        text: cleaned.slice(0, 15000),
        confidence: 96.5,
        pages: totalPages,
        method: 'pdf-text',
        fileName: file.name,
      }
    },
    [pdfjs]
  )

  const processFile = useCallback(
    async (file: File, forceOcr = false) => {
      setLoading(true)
      setError(null)
      if (!forceOcr) setOcrResult(null)
      setProgress(5)

      try {
        const result = await extractTextFromPDF(file, forceOcr)
        if (!result.text) {
          throw new Error('PDF கோப்பிலிருந்து உரை எதுவும் பிரித்தெடுக்க முடியவில்லை.')
        }
        setOcrResult(result)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'PDF பதிவேற்றத்தில் பிழை ஏற்பட்டது.')
      } finally {
        setLoading(false)
        setStatusMessage('')
      }
    },
    [extractTextFromPDF]
  )

  const onDrop = useCallback(
    async (acceptedFiles: File[]) => {
      const file = acceptedFiles[0]
      if (!file) return
      if (!file.name.toLowerCase().endsWith('.pdf')) {
        setError('PDF கோப்பு (.pdf) மட்டுமே பதிவேற்றவும்.')
        return
      }
      setLastFile(file)
      await processFile(file, false)
    },
    [processFile]
  )

  const rescanWithOcr = useCallback(async () => {
    if (!lastFile) return
    await processFile(lastFile, true)
  }, [lastFile, processFile])

  const loadDemoText = useCallback(() => {
    setError(null)
    setLastFile(null)
    setOcrResult({
      text: DEMO_TAMIL_TEXT,
      confidence: 100,
      pages: 1,
      method: 'demo',
      fileName: 'tamil-science-demo.pdf',
    })
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/pdf': ['.pdf'] },
    maxFiles: 1,
    disabled: loading,
  })

  return {
    loading,
    ocrResult,
    progress,
    statusMessage,
    error,
    canRescanOcr: Boolean(lastFile),
    getRootProps,
    getInputProps,
    isDragActive,
    setOcrResult,
    setError,
    loadDemoText,
    rescanWithOcr,
  }
}
