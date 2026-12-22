import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api from './api'
import { YEAR_LABELS } from './cohorts'

const EMPTY = { name: '', number: '', patron_saint: '', priest_name: '', start_date: '' }
const FIELD = 'w-full rounded-xl border border-slate-200 p-2.5 text-sm focus:border-gold-400 focus:outline-none focus:ring-2 focus:ring-gold-100'

export default function Cohorts({ cohorts, reload, isAdmin, showToast, Modal }) {
  const navigate = useNavigate()
  const [editing, setEditing] = useState(null) // null: closed, {}: new, cohort: edit
  const [form, setForm] = useState(EMPTY)
  const [image, setImage] = useState(null)
  const [saving, setSaving] = useState(false)
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  const open = (cohort) => {
    setForm(cohort.id
      ? {
          name: cohort.name,
          number: cohort.number ?? '',
          patron_saint: cohort.patron_saint ?? '',
          priest_name: cohort.priest_name ?? '',
          start_date: cohort.start_date ?? '',
        }
      : EMPTY)
    setImage(null)
    setEditing(cohort)
  }

  const save = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      const body = new FormData()
      Object.entries(form).forEach(([k, v]) => body.append(k, v))
      if (image) body.append('image', image)
      await api.post(editing.id ? `/cohorts/${editing.id}` : '/cohorts', body)
      await reload()
      setEditing(null)
      showToast('تم حفظ الدفعة ✓')
    } catch (err) {
      const errors = err.response?.data?.errors
      showToast(errors ? Object.values(errors)[0][0] : 'تعذر الحفظ', 'error')
    } finally {
      setSaving(false)
    }
  }

  const remove = async (cohort) => {
    if (!window.confirm(`حذف دفعة "${cohort.name}"؟`)) return
    try {
      await api.delete(`/cohorts/${cohort.id}`)
      await reload()
      showToast('تم حذف الدفعة')
    } catch (err) {
      showToast(err.response?.data?.message ?? 'فشل الحذف', 'error')
    }
  }

  return (
    <div className="space-y-4 pb-10">
      {editing && (
        <Modal title={editing.id ? 'تعديل الدفعة' : 'دفعة جديدة'} onClose={() => setEditing(null)}>
          <form onSubmit={save} className="max-h-[70vh] space-y-3 overflow-y-auto">
            <label className="block text-xs font-medium text-slate-500">
              اسم الدفعة *
              <input className={`${FIELD} mt-1`} value={form.name} onChange={set('name')} required />
            </label>
            <label className="block text-xs font-medium text-slate-500">
              رقم الدفعة *
              <input type="number" min="1" inputMode="numeric" className={`${FIELD} mt-1`} value={form.number} onChange={set('number')} required />
            </label>
            <label className="block text-xs font-medium text-slate-500">
              الأب الكاهن المسؤول
              <input className={`${FIELD} mt-1`} value={form.priest_name} onChange={set('priest_name')} />
            </label>
            <label className="block text-xs font-medium text-slate-500">
              الشفيع
              <input className={`${FIELD} mt-1`} value={form.patron_saint} onChange={set('patron_saint')} />
            </label>
            <label className="block text-xs font-medium text-slate-500">
              تاريخ البداية *
              <input type="date" className={`${FIELD} mt-1`} value={form.start_date} onChange={set('start_date')} required />
            </label>
            <label className="block text-xs font-medium text-slate-500">
              الصورة {editing.image_url && '(اختار صورة لو عايز تغيرها)'}
              <input type="file" accept="image/*" className={`${FIELD} mt-1`} onChange={(e) => setImage(e.target.files?.[0] ?? null)} />
            </label>
            <button type="submit" disabled={saving} className="w-full rounded-xl bg-church-800 py-3 text-sm font-bold text-white disabled:opacity-60">
              {saving ? '...' : 'حفظ'}
            </button>
          </form>
        </Modal>
      )}

      {isAdmin && (
        <div className="flex justify-end">
          <button onClick={() => open({})} className="rounded-xl bg-church-800 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-church-900">
            + دفعة جديدة
          </button>
        </div>
      )}

      {cohorts.length === 0 ? (
        <p className="rounded-2xl bg-white py-16 text-center text-sm text-slate-400 shadow-sm">لا توجد دفعات</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {cohorts.map((c) => (
            <div key={c.id} className="rounded-2xl bg-white p-4 shadow-sm">
              <div className="flex items-center gap-3">
                {c.image_url
                  ? <img src={c.image_url} alt={c.name} className="h-16 w-16 shrink-0 rounded-xl object-cover" />
                  : <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-church-50 text-2xl font-bold text-church-800">{c.name.charAt(0)}</div>}
                <div className="min-w-0 flex-1">
                  <h2 className="truncate font-bold text-slate-800">{c.name}</h2>
                  {c.number && <p className="text-xs font-bold text-church-800">دفعة رقم {c.number}</p>}
                  {c.priest_name && <p className="truncate text-xs text-slate-500">الكاهن المسؤول: {c.priest_name}</p>}
                  {c.patron_saint && <p className="truncate text-xs text-slate-500">الشفيع: {c.patron_saint}</p>}
                  <p className="text-xs text-slate-400">بدأت {c.start_date}</p>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {[1, 2].map((year) => (
                  <button key={year} onClick={() => navigate(`/members?cohort=${c.id}&year=${year}`)} className="rounded-xl bg-slate-50 py-2 text-center hover:bg-gold-50">
                    <span className="block text-xl font-bold text-church-800">{year === 1 ? c.year1_count : c.year2_count}</span>
                    <span className="text-xs text-slate-500">{YEAR_LABELS[year]}</span>
                  </button>
                ))}
              </div>
              {isAdmin && (
                <div className="mt-3 flex justify-end gap-4 text-xs font-bold">
                  <button onClick={() => open(c)} className="text-church-800">تعديل</button>
                  <button onClick={() => remove(c)} className="text-red-500">حذف</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
