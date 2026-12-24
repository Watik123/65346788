import type { VideoDto } from '@znyzhky/shared'
import { useEffect, useState } from 'react'
import { Notice } from '../components/Notice'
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
      <button type="button" onClick={() => void copy()} className="btn btn-soft min-h-12 w-full">
        {state === 'copied' ? 'Підпис скопійовано' : 'Скопіювати підпис'}
      </button>
      {state === 'manual' && <textarea readOnly rows={6} value={text} onFocus={(e) => e.target.select()} aria-label="Підпис до ролика" className="w-full rounded-2xl bg-surface-2 p-4 text-sm" />}
    </>
  )
}

function VideoCard({ video }: { video: VideoDto }) {
  const file = useShareFile(video)
  return (
    <li className="flex flex-col gap-3">
      <video src={video.file} poster={video.poster} controls playsInline preload="none" aria-label={`Ролик: ${video.name}`} className="aspect-[9/16] w-full rounded-3xl bg-black object-contain" />
      <h2 className="mt-1 line-clamp-2 text-lg font-medium leading-snug">{video.name}</h2>
      <p className="mb-1 text-[0.95rem] text-ink-2">
        Відповідь: <span className={video.real ? 'tag text-sm' : 'font-semibold text-bad'}>{video.real ? 'справжня знижка' : 'наїбалово'}</span>
      </p>
      {file && (
        <button type="button" onClick={() => void navigator.share({ files: [file] }).catch(() => {})} className="btn btn-primary min-h-12 w-full">
          Надіслати в застосунок
        </button>
      )}
      <a href={video.file} download={fileName(video)} className={`btn min-h-12 w-full ${file ? 'btn-soft' : 'btn-primary'}`}>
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
      <h1 className="display text-[2.3rem] sm:text-6xl">Ролики на сьогодні</h1>
      <p className="mt-4 text-ink-2 sm:text-lg">Збережи відео, скопіюй підпис і викладай. Завтра тут будуть нові.</p>
      {isError ? (
        <div className="mt-8">
          <Notice
            title="Не вдалося завантажити ролики"
            action={
              <button type="button" onClick={() => void refetch()} className="btn btn-primary">
                Спробувати ще раз
              </button>
            }
          />
        </div>
      ) : !data ? (
        <div className="skeleton mt-8 h-96 rounded-3xl" aria-hidden="true" />
      ) : data.videos.length === 0 ? (
        <div className="mt-8">
          <Notice title="Сьогодні роликів немає">Не вийшло зібрати відео. Наступна спроба після оновлення цін.</Notice>
        </div>
      ) : (
        <ul className="mt-8 grid gap-12 sm:grid-cols-2 sm:gap-8">
          {data.videos.map((v) => (
            <VideoCard key={v.file} video={v} />
          ))}
        </ul>
      )}
    </div>
  )
}
