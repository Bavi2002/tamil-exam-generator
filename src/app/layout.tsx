import type { Metadata } from 'next'
import { Inter, Noto_Sans_Tamil } from 'next/font/google'
import './globals.css'

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  display: 'swap',
  variable: '--font-inter',
})

const tamilFont = Noto_Sans_Tamil({
  subsets: ['tamil'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-tamil',
})

export const metadata: Metadata = {
  title: 'Tamil Exam Studio — AI Question Paper Generator',
  description:
    'Professional monochrome studio for generating Tamil & bilingual exam papers from PDFs using Modal Ollama (Gemma 3 / Qwen) and Gemini.',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <html lang="ta" className="dark">
      <body className={`${inter.variable} ${tamilFont.variable} bg-[#050505] text-white antialiased`}>
        {children}
      </body>
    </html>
  )
}
