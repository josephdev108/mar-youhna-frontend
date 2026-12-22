import { useCallback, useEffect, useRef, useState } from 'react'
import QrScanner from 'qr-scanner'
import api from './api'
import { YEAR_LABELS } from './cohorts'

// The same code held in front of the camera is read many times a second.
const REPEAT_AFTER_MS = 4000

const TONES = {
  recorded: 'border-emerald-300 bg-emerald-50 text-emerald-800',
  already: 'border-amber-300 bg-amber-50 text-amber-800',
  choose: 'border-slate-300 bg-white text-slate-800',
  error: 'border-red-300 bg-red-50 text-red-700',
}

export default function Scanner({ onRecorded }) {
  const frameRef = useRef(null)
  const busy = useRef(false)
  const last = useRef({ code: '', at: 0 })
  const [result, setResult] = useState(null)
  const [cameraError, setCameraError] = useState('')
  const [attempt, setAttempt] = useState(0)

  const send = useCallback(async (code, lectureId) => {
    busy.current = true
    try {
      const { data } = await api.post('/attendance/scan', { code, lecture_id: lectureId })
      setResult({ ...data, code })
      if (data.status === 'recorded') {
        navigator.vibrate?.(120)
        onRecorded?.()
      }
      if (data.status !== 'choose') busy.current = false
    } catch (err) {
      setResult({ status: 'error', message: err.response?.data?.message ?? 'تعذر التسجيل، تأكد من النت', member: err.response?.data?.member })
      // A failed request may be retried by showing the code again.
      if (!err.response) last.current = { code: '', at: 0 }
      busy.current = false
    }
  }, [onRecorded])

  const sendRef = useRef(send)
  sendRef.current = send

  useEffect(() => {
    setCameraError('')
    busy.current = false

    // A video element per run: a scanner being torn down must not reset the
    // stream of the one that replaces it.
    const video = document.createElement('video')
    video.className = 'h-full w-full object-cover'
    video.muted = true
    video.playsInline = true
    frameRef.current.append(video)
    let active = true

    const scanner = new QrScanner(
      video,
      ({ data }) => {
        const now = Date.now()
        if (busy.current || (data === last.current.code && now - last.current.at < REPEAT_AFTER_MS)) {
          if (data === last.current.code) last.current.at = now
          return
        }
        last.current = { code: data, at: now }
        sendRef.current(data)
      },
      { preferredCamera: 'environment', returnDetailedScanResult: true, highlightScanRegion: true, maxScansPerSecond: 8 },
    )

    scanner.start().catch((e) => {
      if (!active) return
      const text = String(e?.name ?? e)
      setCameraError(text.includes('NotAllowed') ? 'اسمح للتطبيق يستخدم الكاميرا من إعدادات المتصفح وجرب تاني' : 'تعذر فتح الكاميرا على الجهاز ده')
    })

    return () => {
      active = false
      scanner.destroy()
      video.parentElement?.querySelectorAll('.scan-region-highlight').forEach((el) => el.remove())
      video.remove()
    }
  }, [attempt])

  const member = result?.member

  return (
    <div className="mx-auto max-w-md space-y-3 pb-10">
      <div ref={frameRef} className="relative aspect-square overflow-hidden rounded-2xl bg-black" />

      {cameraError && (
        <div className="rounded-2xl border border-red-300 bg-red-50 p-4 text-center text-sm text-red-700">
          <p>{cameraError}</p>
          <button type="button" onClick={() => setAttempt((n) => n + 1)} className="mt-3 rounded-xl bg-church-800 px-6 py-2 text-sm font-bold text-white">إعادة المحاولة</button>
        </div>
      )}

      {!result && !cameraError && <p className="text-center text-sm text-slate-500">وجّه الكاميرا على QR المخدوم</p>}

      {result && (
        <div role="status" className={`rounded-2xl border p-4 text-center ${TONES[result.status]}`}>
          {member && (
            <>
              <p className="text-lg font-bold">{member.name}</p>
              {member.cohort && <p className="text-xs opacity-80">{member.cohort} — {YEAR_LABELS[member.cohort_year]}</p>}
            </>
          )}
          {result.status === 'recorded' && <p className="mt-2 text-base font-bold">✓ اتسجل حضوره — {result.lecture.title}</p>}
          {result.status === 'already' && <p className="mt-2 text-base font-bold">متسجل حضور قبل كده — {result.lecture.title}</p>}
          {result.status === 'error' && <p className="mt-2 text-sm font-bold">{result.message}</p>}
          {result.status === 'choose' && (
            <div className="mt-3 space-y-2">
              <p className="text-sm">فيه أكتر من محاضرة النهارده، اختار:</p>
              {result.lectures.map((l) => (
                <button key={l.id} type="button" onClick={() => send(result.code, l.id)} className="block w-full rounded-xl bg-church-800 py-2.5 text-sm font-bold text-white">{l.title}</button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
