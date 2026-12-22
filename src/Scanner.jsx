import { useCallback, useEffect, useRef, useState } from 'react'
import QrScanner from 'qr-scanner'
import api from './api'
import CardReader from './CardReader'
import { YEAR_LABELS } from './cohorts'

// The same code held in front of the camera is read many times a second.
const REPEAT_AFTER_MS = 4000
// Long enough to notice that a new code was read, even when the server is quick.
const MIN_LOADING_MS = 700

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
  const [loading, setLoading] = useState(false)
  const [cameraError, setCameraError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [mode, setMode] = useState(() => (localStorage.getItem('scanMode') === 'card' ? 'card' : 'qr'))

  const changeMode = (next) => {
    localStorage.setItem('scanMode', next)
    last.current = { code: '', at: 0 }
    setResult(null)
    setMode(next)
  }

  // `read` is what was scanned: { code } from a QR, or { card } from an NFC card.
  const send = useCallback(async (read, lectureId) => {
    busy.current = true
    // Clear the previous name so two scans in a row can't be mistaken for one.
    setResult(null)
    setLoading(true)
    const shown = new Promise((resolve) => setTimeout(resolve, MIN_LOADING_MS))
    try {
      const { data } = await api.post('/attendance/scan', { ...read, lecture_id: lectureId }).finally(() => shown)
      setResult({ ...data, read })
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
    } finally {
      setLoading(false)
    }
  }, [onRecorded])

  const sendRef = useRef(send)
  sendRef.current = send

  const onValue = useCallback((kind, value) => {
    const now = Date.now()
    const same = value === last.current.code
    if (busy.current || (same && now - last.current.at < REPEAT_AFTER_MS)) {
      if (same) last.current.at = now
      return
    }
    last.current = { code: value, at: now }
    sendRef.current({ [kind]: value })
  }, [])

  useEffect(() => {
    setCameraError('')
    busy.current = false
    if (mode !== 'qr') return undefined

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
      ({ data }) => onValue('code', data),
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
  }, [attempt, mode, onValue])

  const member = result?.member

  return (
    <div className="mx-auto max-w-md space-y-3 pb-10">
      <div className="grid grid-cols-2 gap-1 rounded-2xl bg-slate-200 p-1">
        {[['qr', 'QR'], ['card', 'كارت NFC']].map(([key, label]) => (
          <button key={key} type="button" aria-pressed={mode === key} onClick={() => changeMode(key)} className={`rounded-xl py-2.5 text-sm font-bold ${mode === key ? 'bg-white text-church-800 shadow' : 'text-slate-500'}`}>{label}</button>
        ))}
      </div>

      {mode === 'card' && <CardReader onRead={(card) => onValue('card', card)} />}

      <div className={mode === 'qr' ? 'relative' : 'hidden'}>
        <div ref={frameRef} className="relative aspect-square overflow-hidden rounded-2xl bg-black" />
        {loading && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-2xl bg-black/70 text-white">
            <div className="h-14 w-14 animate-spin rounded-full border-4 border-white/30 border-t-white" />
            <p className="text-sm font-bold">بيقرأ...</p>
          </div>
        )}
      </div>

      {mode === 'qr' && cameraError && (
        <div className="rounded-2xl border border-red-300 bg-red-50 p-4 text-center text-sm text-red-700">
          <p>{cameraError}</p>
          <button type="button" onClick={() => setAttempt((n) => n + 1)} className="mt-3 rounded-xl bg-church-800 px-6 py-2 text-sm font-bold text-white">إعادة المحاولة</button>
        </div>
      )}

      {mode === 'qr' && !result && !loading && !cameraError && <p className="text-center text-sm text-slate-500">وجّه الكاميرا على QR المخدوم</p>}

      {loading && (
        <div role="status" className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-4 text-sm font-bold text-slate-600">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-church-800" />
          جاري التسجيل...
        </div>
      )}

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
                <button key={l.id} type="button" onClick={() => send(result.read, l.id)} className="block w-full rounded-xl bg-church-800 py-2.5 text-sm font-bold text-white">{l.title}</button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
