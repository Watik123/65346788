import { useEffect } from 'react'
import { Link } from 'react-router'

export function NotFoundPage() {
  useEffect(() => {
    document.title = 'Такої сторінки немає · Справжні знижки'
  }, [])
  return (
    <div className="rounded-3xl bg-surface-2 px-6 py-16 text-center sm:py-24">
      <p className="price text-[clamp(4.5rem,24vw,11rem)] text-ink-3" aria-hidden="true">
        404 ₴
      </p>
      <h1 className="display mt-8 text-3xl sm:text-5xl">Такої сторінки немає</h1>
      <p className="mt-4 text-ink-2 sm:text-lg">Перевірте адресу або поверніться до стрічки.</p>
      <Link to="/" className="btn btn-primary mt-8">
        До стрічки знижок
      </Link>
    </div>
  )
}
