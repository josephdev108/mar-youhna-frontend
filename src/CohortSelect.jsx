import { YEAR_LABELS } from './cohorts'

const FIELD = 'w-full rounded-xl border border-slate-200 bg-white p-2.5 text-sm focus:border-gold-400 focus:outline-none focus:ring-2 focus:ring-gold-100'

// Two selects, cohort then year. `value` is { cohort_id, cohort_year } as strings.
export default function CohortSelect({ cohorts, value, onChange, required = false, emptyLabel = '— اختار الدفعة —' }) {
  const set = (key) => (e) => onChange({ ...value, [key]: e.target.value })

  return (
    <div className="grid grid-cols-2 gap-2">
      <select aria-label="الدفعة" className={FIELD} value={value.cohort_id} onChange={set('cohort_id')} required={required}>
        <option value="">{emptyLabel}</option>
        {cohorts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      <select aria-label="السنة" className={FIELD} value={value.cohort_year} onChange={set('cohort_year')} required={required}>
        <option value="">— السنة —</option>
        {Object.entries(YEAR_LABELS).map(([year, label]) => <option key={year} value={year}>{label}</option>)}
      </select>
    </div>
  )
}
