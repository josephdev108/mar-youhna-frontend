import { useEffect, useState } from 'react'
import api from './api'

const formatDate = (iso) => new Date(iso).toLocaleString('ar-EG', {
  timeZone: 'Africa/Cairo', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit',
})

export default function MemberNotes({ memberId, showToast }) {
  const [notes, setNotes] = useState([])
  const [body, setBody] = useState('')
  const [saving, setSaving] = useState(false)
  const [confirmId, setConfirmId] = useState(null)

  useEffect(() => {
    let active = true
    setNotes([])
    setBody('')
    api.get(`/members/${memberId}/notes`)
      .then((res) => active && setNotes(res.data.data))
      .catch(() => active && showToast('تعذر تحميل الملاحظات', 'error'))
    return () => { active = false }
  }, [memberId, showToast])

  const add = async (e) => {
    e.preventDefault()
    if (!body.trim()) return
    setSaving(true)
    try {
      const { data } = await api.post(`/members/${memberId}/notes`, { body })
      setNotes((prev) => [data.data, ...prev])
      setBody('')
      showToast('تم حفظ الملاحظة ✓')
    } catch (err) {
      showToast(err.response?.data?.message ?? 'حدث خطأ', 'error')
    } finally {
      setSaving(false)
    }
  }

  const remove = async (noteId) => {
    try {
      await api.delete(`/members/${memberId}/notes/${noteId}`)
      setNotes((prev) => prev.filter((n) => n.id !== noteId))
      showToast('تم حذف الملاحظة')
    } catch (err) {
      showToast(err.response?.data?.message ?? 'فشل الحذف', 'error')
    }
  }

  return (
    <div className="rounded-2xl bg-white p-5 shadow-sm">
      <h2 className="mb-3 font-bold text-slate-800">ملاحظات</h2>
      <form onSubmit={add} className="space-y-2">
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={3}
          maxLength={5000}
          placeholder="اكتب ملاحظة عن المخدوم..."
          className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:border-gold-400 focus:outline-none focus:ring-2 focus:ring-gold-100"
        />
        <button type="submit" disabled={saving || !body.trim()} className="w-full rounded-xl bg-church-800 py-2.5 text-sm font-bold text-white disabled:opacity-50">
          {saving ? '...' : 'إضافة ملاحظة'}
        </button>
      </form>

      <ul className="mt-4 space-y-2">
        {notes.length === 0 && <li className="py-3 text-center text-sm text-slate-400">لا توجد ملاحظات</li>}
        {notes.map((note) => (
          <li key={note.id} className="rounded-xl bg-slate-50 px-4 py-3">
            <p className="whitespace-pre-wrap break-words text-sm text-slate-800">{note.body}</p>
            <div className="mt-2 flex items-center justify-between gap-2 text-xs text-slate-400">
              <span>{note.author_name} · {formatDate(note.created_at)}</span>
              {note.can_delete && (confirmId === note.id
                ? <button type="button" onClick={() => remove(note.id)} className="font-bold text-red-600">تأكيد الحذف</button>
                : <button type="button" onClick={() => setConfirmId(note.id)} className="text-red-500">حذف</button>)}
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
