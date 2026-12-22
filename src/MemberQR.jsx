import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import api from './api'
import CardReader from './CardReader'

// The code carries the member's random uuid and nothing else.
const toDataUrl = (uuid) => QRCode.toDataURL(uuid, { width: 600, margin: 2, errorCorrectionLevel: 'M' })

function printQr(name, src) {
  document.getElementById('print-area')?.remove()

  const area = document.createElement('div')
  area.id = 'print-area'
  const img = document.createElement('img')
  const label = document.createElement('p')
  label.textContent = name
  img.alt = 'QR'
  img.src = src
  area.append(img, label)
  document.body.append(area)

  window.addEventListener('afterprint', () => area.remove(), { once: true })
  img.decode().catch(() => {}).then(() => window.print())
}

export default function MemberQR({ member, onCardChange, showToast }) {
  const [src, setSrc] = useState('')
  const [hasCard, setHasCard] = useState(!!member.has_card)
  const [linking, setLinking] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setHasCard(!!member.has_card)
    setLinking(false)
  }, [member.id, member.has_card])

  const save = async (request, message) => {
    setBusy(true)
    try {
      const { data } = await request()
      setHasCard(data.has_card)
      setLinking(false)
      showToast(message)
      onCardChange?.()
    } catch (err) {
      showToast(err.response?.data?.message ?? 'حدث خطأ', 'error')
    } finally {
      setBusy(false)
    }
  }

  const link = (card) => !busy && save(() => api.put(`/members/${member.id}/card`, { card }), 'تم ربط الكارت ✓')
  const unlink = () => save(() => api.delete(`/members/${member.id}/card`), 'تم فك ربط الكارت')

  useEffect(() => {
    let active = true
    setSrc('')
    if (member.uuid) toDataUrl(member.uuid).then((url) => active && setSrc(url))
    return () => { active = false }
  }, [member.uuid])

  if (!src) return null

  return (
    <div className="flex flex-col items-center gap-3">
      <img src={src} alt={`QR ${member.name}`} className="h-52 w-52" />
      <div className="flex gap-2">
        <button type="button" onClick={() => printQr(member.name, src)} className="rounded-xl bg-church-800 px-8 py-2.5 text-sm font-bold text-white hover:bg-church-900">
          اطبع
        </button>
        <button type="button" onClick={() => setLinking((v) => !v)} className="rounded-xl bg-gold-500 px-6 py-2.5 text-sm font-bold text-white hover:bg-gold-600">
          {linking ? 'إلغاء' : hasCard ? 'تغيير الكارت' : 'اربط كارت'}
        </button>
      </div>
      {hasCard && !linking && (
        <p className="text-xs text-emerald-700">
          ✓ فيه كارت مربوط ·{' '}
          <button type="button" disabled={busy} onClick={unlink} className="font-bold text-red-600">فك الربط</button>
        </p>
      )}
      {linking && (
        <div className="w-full">
          <CardReader onRead={link} />
        </div>
      )}
    </div>
  )
}
