import { useEffect, useRef, useState } from 'react'

const hasWebNfc = () => typeof window !== 'undefined' && 'NDEFReader' in window

/**
 * Waits for an NFC card and hands its serial number to onRead. Two sources:
 * the phone's own NFC (Chrome on Android only), and an external USB / Bluetooth
 * reader, which "types" the number and presses Enter. Nothing is written to cards.
 */
export default function CardReader({ onRead }) {
  const inputRef = useRef(null)
  const onReadRef = useRef(onRead)
  onReadRef.current = onRead
  const [value, setValue] = useState('')
  const [nfc, setNfc] = useState(hasWebNfc() ? 'starting' : 'unsupported')
  const [problem, setProblem] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!hasWebNfc()) return undefined
    const controller = new AbortController()
    const reader = new window.NDEFReader()
    setNfc('starting')
    setProblem('')
    reader.onreading = ({ serialNumber }) => {
      setProblem('')
      if (serialNumber) onReadRef.current(serialNumber)
      else setProblem('الكارت ده مالوش رقم يتقرا')
    }
    reader.onreadingerror = () => setProblem('الكارت ما اتقراش، قرّبه تاني أو جرب كارت NTAG')
    reader.scan({ signal: controller.signal })
      .then(() => !controller.signal.aborted && setNfc('ready'))
      .catch(() => !controller.signal.aborted && setNfc('failed'))
    return () => controller.abort()
  }, [attempt])

  // inputMode="none" keeps the on-screen keyboard away; a hardware reader still types.
  useEffect(() => { inputRef.current?.focus() }, [])

  const submit = (e) => {
    e.preventDefault()
    if (value.trim()) onReadRef.current(value.trim())
    setValue('')
  }

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 text-center">
      {nfc === 'ready' && <p className="text-sm font-bold text-emerald-700">NFC شغال — قرّب الكارت من ضهر الموبايل</p>}
      {nfc === 'starting' && <p className="text-sm text-slate-500">بيشغل NFC...</p>}
      {nfc === 'failed' && (
        <div className="space-y-2">
          <p className="text-sm text-red-600">تعذر تشغيل NFC. اتأكد إنه مفتوح في الموبايل وإنك سمحت للتطبيق.</p>
          <button type="button" onClick={() => setAttempt((n) => n + 1)} className="rounded-xl bg-church-800 px-5 py-2 text-sm font-bold text-white">شغّل NFC</button>
        </div>
      )}
      {nfc === 'unsupported' && <p className="text-sm text-amber-700">الجهاز أو المتصفح ده ما بيقراش NFC من الموقع. استخدم قارئ كروت خارجي، أو موبايل أندرويد بـ Chrome.</p>}
      {problem && <p className="text-sm text-red-600">{problem}</p>}

      <form onSubmit={submit}>
        <input
          ref={inputRef}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          inputMode="none"
          autoComplete="off"
          aria-label="قارئ الكروت الخارجي"
          placeholder="قارئ خارجي: دوس هنا ومرّر الكارت"
          className="w-full rounded-xl border border-dashed border-slate-300 p-3 text-center text-sm focus:border-gold-400 focus:outline-none focus:ring-2 focus:ring-gold-100"
        />
      </form>
    </div>
  )
}
