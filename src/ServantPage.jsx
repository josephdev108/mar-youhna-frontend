import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import api from './api'
import { matchesMemberSearch } from './arabicSearch'
import CohortSelect from './CohortSelect'
import { YEAR_LABELS, cohortLabel } from './cohorts'

export default function ServantPage({ servants, members, cohorts, reload, showToast, Modal }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const [assigning, setAssigning] = useState(false)
  const [group, setGroup] = useState({ cohort_id: '', cohort_year: '' })
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState(() => new Set())
  const [saving, setSaving] = useState(false)

  const servant = servants.find((s) => String(s.id) === id)

  // One block per cohort and year the servant has members in.
  const blocks = useMemo(() => {
    const map = new Map()
    members.filter((m) => String(m.servant_id) === id).forEach((m) => {
      const key = `${m.cohort_id ?? 0}-${m.cohort_year ?? 0}`
      if (!map.has(key)) map.set(key, { key, title: cohortLabel(cohorts, m) || 'بدون دفعة', members: [] })
      map.get(key).members.push(m)
    })
    return [...map.values()].sort((a, b) => a.key.localeCompare(b.key, 'en', { numeric: true }))
  }, [members, cohorts, id])

  const total = blocks.reduce((sum, b) => sum + b.members.length, 0)

  const candidates = members.filter((m) => String(m.servant_id) !== id
    && (!group.cohort_id || String(m.cohort_id) === group.cohort_id)
    && (!group.cohort_year || String(m.cohort_year) === group.cohort_year)
    && matchesMemberSearch(m, search))
  const allShownSelected = candidates.length > 0 && candidates.every((m) => selected.has(m.id))

  const toggle = (memberId) => setSelected((prev) => {
    const next = new Set(prev)
    if (!next.delete(memberId)) next.add(memberId)
    return next
  })
  const toggleShown = () => setSelected((prev) => {
    const next = new Set(prev)
    candidates.forEach((m) => (allShownSelected ? next.delete(m.id) : next.add(m.id)))
    return next
  })

  const openAssign = () => { setSelected(new Set()); setSearch(''); setAssigning(true) }

  const send = async (action, ids, message) => {
    setSaving(true)
    try {
      await api.post(`/servants/${id}/${action}`, { member_ids: ids })
      await reload()
      setAssigning(false)
      showToast(message)
    } catch (err) {
      showToast(err.response?.data?.message ?? 'حدث خطأ', 'error')
    } finally {
      setSaving(false)
    }
  }

  const back = (
    <button onClick={() => navigate('/servants')} className="text-sm font-bold text-church-800">→ رجوع للخدام</button>
  )

  if (!servant) return <div className="space-y-4 py-10 text-center text-slate-500"><p>الخادم غير موجود</p>{back}</div>

  return (
    <div className="space-y-4 pb-10">
      {back}
      <div className="flex flex-col gap-3 rounded-2xl bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-bold text-slate-800">{servant.name}</h1>
          <p className="text-xs text-slate-500">{servant.phone}</p>
          <p className="mt-1 text-sm text-church-800">مسؤول عن {total} مخدوم</p>
        </div>
        <button onClick={openAssign} className="rounded-xl bg-church-800 px-4 py-2.5 text-sm font-bold text-white hover:bg-church-900">+ إضافة مخدومين</button>
      </div>

      {blocks.length === 0 && <p className="py-10 text-center text-sm text-slate-400">لسه ما اتعينلوش مخدومين</p>}

      <div className="grid gap-4 lg:grid-cols-2">
        {blocks.map((block) => (
          <div key={block.key} className="overflow-hidden rounded-2xl bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <h2 className="text-sm font-bold text-slate-800">{block.title}</h2>
              <span className="rounded-full bg-gold-100 px-2.5 py-0.5 text-xs font-bold text-church-800">{block.members.length}</span>
            </div>
            <ul className="divide-y divide-slate-50">
              {block.members.map((m) => (
                <li key={m.id} className="flex items-center gap-2 px-4 py-2.5">
                  <button onClick={() => navigate(`/members/${m.id}`)} className="min-w-0 flex-1 truncate text-right text-sm font-medium text-slate-800 hover:text-church-800">{m.name}</button>
                  <button disabled={saving} onClick={() => send('unassign', [m.id], 'تم الإلغاء')} className="shrink-0 rounded-lg px-2 py-1 text-xs font-bold text-red-600 hover:bg-red-50">إلغاء</button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      {assigning && (
        <Modal title={`إضافة مخدومين لـ ${servant.name}`} onClose={() => setAssigning(false)} wide>
          <div className="space-y-3">
            <CohortSelect cohorts={cohorts} value={group} onChange={setGroup} emptyLabel="كل الدفعات" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="بحث بالاسم..." className="w-full rounded-xl border border-slate-200 p-2.5 text-sm" />
            <label className="flex items-center gap-2 px-1 text-xs font-bold text-slate-600">
              <input type="checkbox" checked={allShownSelected} onChange={toggleShown} />
              اختيار الكل ({candidates.length})
            </label>
            <div className="max-h-[40vh] divide-y divide-slate-50 overflow-y-auto rounded-xl border border-slate-100">
              {candidates.length === 0 && <p className="py-6 text-center text-sm text-slate-400">لا توجد نتائج</p>}
              {candidates.map((m) => (
                <label key={m.id} className="flex cursor-pointer items-center gap-3 px-3 py-2.5">
                  <input type="checkbox" checked={selected.has(m.id)} onChange={() => toggle(m.id)} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-slate-800">{m.name}</span>
                    <span className="block text-xs text-slate-400">{m.cohort_id ? `${cohorts.find((c) => c.id === m.cohort_id)?.name ?? ''} — ${YEAR_LABELS[m.cohort_year] ?? ''}` : 'بدون دفعة'}</span>
                  </span>
                  {m.servant_name && <span className="shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-xs text-amber-700">مع {m.servant_name}</span>}
                </label>
              ))}
            </div>
            <button
              type="button"
              disabled={saving || selected.size === 0}
              onClick={() => send('assign', [...selected], `تم تعيين ${selected.size} مخدوم ✓`)}
              className="w-full rounded-xl bg-church-800 py-3 text-sm font-bold text-white disabled:opacity-50"
            >
              {saving ? '...' : `تعيين المحددين (${selected.size})`}
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}
