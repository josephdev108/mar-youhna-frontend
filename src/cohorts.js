export const YEAR_LABELS = { 1: 'سنة أولى', 2: 'سنة تانية' }

export function cohortLabel(cohorts, item) {
  const cohort = cohorts.find((c) => c.id === item?.cohort_id)
  if (!cohort) return ''
  return `${cohort.name} — ${YEAR_LABELS[item.cohort_year] ?? ''}`
}
