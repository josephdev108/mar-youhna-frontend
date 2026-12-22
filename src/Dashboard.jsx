import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api from './api'
import CohortSelect from './CohortSelect'

const barColor = (rate) => (rate >= 75 ? 'bg-emerald-500' : rate >= 50 ? 'bg-amber-400' : 'bg-red-400')

function Stat({ label, value, tone = 'text-church-800', onClick }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag type={onClick ? 'button' : undefined} onClick={onClick} className="rounded-2xl border border-slate-200 bg-white p-4 text-right shadow-sm">
      <p className="text-xs text-slate-500">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${tone}`}>{value ?? '—'}</p>
    </Tag>
  )
}

function Section({ title, empty, children }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <h2 className="mb-3 text-sm font-bold text-slate-800">{title}</h2>
      {empty ? <p className="text-xs text-slate-400">لا توجد بيانات</p> : <div className="space-y-3">{children}</div>}
    </section>
  )
}

// A labelled attendance bar.
function RateRow({ title, sub, rate, onClick }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag type={onClick ? 'button' : undefined} onClick={onClick} className="block w-full text-right">
      <div className="flex items-baseline justify-between gap-2">
        <span className="min-w-0 truncate text-sm font-medium text-slate-800">{title}</span>
        <span className="shrink-0 text-sm font-bold text-slate-700">{rate}%</span>
      </div>
      <div className="my-1 h-2 overflow-hidden rounded-full bg-slate-100">
        <div className={`h-full rounded-full ${barColor(rate)}`} style={{ width: `${rate}%` }} />
      </div>
      <p className="text-xs text-slate-400">{sub}</p>
    </Tag>
  )
}

export default function Dashboard({ isAdmin, cohorts }) {
  const navigate = useNavigate()
  const [filter, setFilter] = useState({ cohort_id: '', cohort_year: '' })
  const [data, setData] = useState(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let active = true
    const params = Object.fromEntries(Object.entries(filter).filter(([, v]) => v))
    setFailed(false)
    api.get('/dashboard', { params })
      .then((res) => active && setData(res.data))
      .catch(() => active && setFailed(true))
    return () => { active = false }
  }, [filter])

  if (failed) return <p className="py-20 text-center text-slate-500">تعذر تحميل لوحة التحكم</p>
  if (!data) return <p className="py-20 text-center text-slate-500">جاري تحميل لوحة التحكم...</p>

  const { overview, by_group: groups, recent_lectures: lectures, today, servants, most_absent: mostAbsent } = data

  return (
    <div className="space-y-4 pb-12">
      <section className="rounded-2xl border-2 border-gold-400 bg-white p-4 shadow-sm">
        <h2 className="mb-3 text-sm font-bold text-slate-800">حضور محاضرات النهارده</h2>
        {today?.length ? (
          <div className="space-y-3">
            {today.map((l) => (
              <RateRow
                key={l.id}
                title={l.title}
                rate={l.rate}
                sub={`${l.label} · حضر ${l.present} من ${l.members}`}
                onClick={() => navigate(`/attendance?lecture=${l.id}`)}
              />
            ))}
          </div>
        ) : (
          <p className="py-2 text-center text-sm text-slate-400">مفيش محاضرات النهارده</p>
        )}
      </section>

      <CohortSelect cohorts={cohorts} value={filter} onChange={setFilter} emptyLabel="كل الدفعات" />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="المخدومين" value={overview.members} onClick={() => navigate('/members')} />
        <Stat label="نسبة الحضور" value={`${overview.rate}%`} />
        <Stat label="مرات الحضور" value={overview.present} tone="text-emerald-600" />
        <Stat label="مرات الغياب" value={overview.absent} tone="text-red-600" />
        <Stat label="المحاضرات" value={overview.lectures} onClick={() => navigate('/lectures')} />
        {isAdmin && <Stat label="الخدام" value={overview.servants} onClick={() => navigate('/servants')} />}
        {isAdmin && <Stat label="مخدومين من غير خادم" value={overview.unassigned} tone="text-amber-600" />}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="الحضور حسب الدفعة والسنة" empty={!groups.length}>
          {groups.map((g) => (
            <RateRow
              key={`${g.cohort_id}-${g.cohort_year}`}
              title={g.label}
              rate={g.rate}
              sub={`${g.members} مخدوم · ${g.lectures} محاضرة · حضور ${g.present} · غياب ${g.absent}`}
              onClick={g.cohort_id ? () => navigate(`/members?cohort=${g.cohort_id}&year=${g.cohort_year}`) : undefined}
            />
          ))}
        </Section>

        {isAdmin && (
          <Section title="المخدومين مع كل خادم" empty={!servants.length}>
            {servants.map((s) => (
              <RateRow
                key={s.id}
                title={`${s.name} (${s.members} مخدوم)`}
                rate={s.rate}
                sub={s.groups.map((g) => `${g.label}: ${g.count}`).join(' · ') || 'لسه ما اتعينلوش مخدومين'}
                onClick={() => navigate(`/servants/${s.id}`)}
              />
            ))}
          </Section>
        )}

        <Section title="آخر المحاضرات" empty={!lectures.length}>
          {lectures.map((l) => (
            <RateRow
              key={l.id}
              title={l.title}
              rate={l.rate}
              sub={`${l.label} · ${l.date} · حضر ${l.present} من ${l.members} · غاب ${l.absent}`}
              onClick={() => navigate(`/attendance?lecture=${l.id}`)}
            />
          ))}
        </Section>

        <Section title="الأكثر غيابًا" empty={!mostAbsent.length}>
          {mostAbsent.map((m) => (
            <button key={m.id} type="button" onClick={() => navigate(`/members/${m.id}`)} className="flex w-full items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-right">
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-slate-800">{m.name}</span>
                <span className="block text-xs text-slate-400">{m.label} · حضر {m.present_count} من {m.lectures_total}</span>
              </span>
              <span className="shrink-0 rounded-lg bg-red-100 px-2 py-0.5 text-xs font-bold text-red-700">غاب {m.absence_count}</span>
            </button>
          ))}
        </Section>
      </div>
    </div>
  )
}
