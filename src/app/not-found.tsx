import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="min-h-screen bg-[#050505] text-white flex flex-col items-center justify-center p-6 text-center space-y-4">
      <p className="text-xs uppercase tracking-[0.25em] text-zinc-500">404</p>
      <h1 className="text-3xl font-bold tracking-tight">Page Not Found</h1>
      <Link
        href="/"
        className="px-5 py-2.5 rounded-xl bg-white text-black text-sm font-semibold hover:bg-zinc-200 transition-colors"
      >
        Back to Studio
      </Link>
    </main>
  )
}
