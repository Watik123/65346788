import type { VideoDto } from '@znyzhky/shared'
import { useEffect, useState } from 'react'
import { useVideos } from '../lib/queries'

const fileName = (v: VideoDto) => v.file.split('/').pop() as string

/** Телефон може віддати відео одразу в TikTok чи Instagram. Файл готуємо наперед: меню відкривається лише одразу після дотику */
function useShareFile(v: VideoDto): File | null {
  const [file, setFile] = useState<File | null>(null)
  useEffect(() => {
    if (typeof navigator.canShare !== 'function' || !matchMedia('(pointer: coarse)').matches) return
    let alive = true
    fetch(v.file)
      .then(async (res) => {
        if (!res.ok) return
        const f = new File([await res.blob()], fileName(v), { type: 'video/mp4' })
        if (alive && navigator.canShare({ files: [f] })) setFile(f)
      })
      // Не вийшло: лишається звичайне завантаження
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [v])
  return file
}

function CopyCaption({ text }: { text: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'manual'>('idle')
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setState('copied')
      setTimeout(() => setState('idle'), 2000)
    } catch {
      setState('manual')
    }
  }
  return (
    <>
      <button type="button" onClick={() => void copy()} className="min-h-12 w-full rounded-2xl border border-line bg-surface px-4 font-semibold hover:border-ink-3">
        {state === 'copied' ? 'Підпис скопійовано' : 'Скопіювати підпис'}
      </button>
      {state === 'manual' && <textarea readOnly rows={6} value={text} onFocus={(e) => e.target.select()} aria-label="Підпис до ролика" className="w-full rounded-xl border border-line bg-surface p-3 text-sm" />}
    </>
  )
}

function VideoCard({ video }: { video: VideoDto }) {
  const file = useShareFile(video)
  return (
    <li className="flex flex-col gap-3">
      <video src={video.file} poster={video.poster} controls playsInline preload="none" aria-label={`Ролик: ${video.name}`} className="aspect-[9/16] w-full rounded-3xl border border-line bg-black object-contain" />
      <h2 className="line-clamp-2 font-semibold leading-snug">{video.name}</h2>
      <p className="text-sm text-ink-2">
        Відповідь: <span className={`font-semibold ${video.real ? 'text-accent' : 'text-bad'}`}>{video.real ? 'справжня знижка' : 'наїбалово'}</span>
      </p>
      {file && (
        <button type="button" onClick={() => void navigator.share({ files: [file] }).catch(() => {})} className="min-h-12 w-full rounded-2xl bg-accent px-4 font-bold text-accent-ink">
          Надіслати в застосунок
        </button>
      )}
      <a href={video.file} download={fileName(video)} className={`grid min-h-12 w-full place-items-center rounded-2xl px-4 font-bold ${file ? 'border border-line bg-surface font-semibold hover:border-ink-3' : 'bg-accent text-accent-ink'}`}>
        Завантажити ({(video.bytes / 1024 / 1024).toFixed(1).replace('.', ',')} МБ)
      </a>
      <CopyCaption text={video.caption} />
    </li>
  )
}

/** Готові ролики на сьогодні. Сторінка для того, хто їх викладає, тож у меню її немає */
export function VideoPage() {
  const { data, isError, refetch } = useVideos()
  useEffect(() => {
    document.title = 'Ролики на сьогодні · Справжні знижки'
  }, [])
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Ролики на сьогодні</h1>
      <p className="mt-1 text-sm text-ink-2">Збережи відео, скопіюй підпис і викладай. Завтра тут будуть нові.</p>
      {isError ? (
        <div className="mt-6 rounded-2xl border border-line bg-surface p-8 text-center">
          <p className="font-semibold">Не вдалося завантажити ролики</p>
          <button type="button" onClick={() => void refetch()} className="mt-4 min-h-11 rounded-full bg-ink px-5 text-sm font-semibold text-canvas">
            Спробувати ще раз
          </button>
        </div>
      ) : !data ? (
        <div className="skeleton mt-6 h-96 rounded-3xl" aria-hidden="true" />
      ) : data.videos.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-line bg-surface p-8 text-center">
          <p className="font-semibold">Сьогодні роликів немає</p>
          <p className="mt-1 text-sm text-ink-2">Не вийшло зібрати відео. Наступна спроба після оновлення цін.</p>
        </div>
      ) : (
        <ul className="mt-6 grid gap-10 sm:grid-cols-2 sm:gap-6">
          {data.videos.map((v) => (
            <VideoCard key={v.file} video={v} />
          ))}
        </ul>
      )}
    </div>
  )
}
