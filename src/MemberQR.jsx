import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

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

export default function MemberQR({ member }) {
  const [src, setSrc] = useState('')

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
      <button type="button" onClick={() => printQr(member.name, src)} className="rounded-xl bg-church-800 px-8 py-2.5 text-sm font-bold text-white hover:bg-church-900">
        اطبع
      </button>
    </div>
  )
}
