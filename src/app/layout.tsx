import type { Metadata } from 'next'
import { Noto_Sans_Tamil } from 'next/font/google'
import './globals.css'

const tamilFont = Noto_Sans_Tamil({ 
  subsets: ['tamil'], 
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-tamil'
})

export const metadata: Metadata = {
  title: 'Tamil Exam Generator',
  description: 'AI-powered exam questions from Tamil PDFs for teachers',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <html lang="ta">
      <body className={`${tamilFont.variable} font-tamil`}>
        {children}
      </body>
    </html>
  )
}
