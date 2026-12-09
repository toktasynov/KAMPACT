import type { Initiative } from '../../types'
import { phase } from '../../initiativeWorkflow.ts'
import { isBudget } from '../../format.ts'
export function campusAnalytics(items: Initiative[]) {
  const categories: Record<string, number> = Object.create(null),
    phases: Record<string, number> = Object.create(null)
  let budgetCents = 0,
    budgetCount = 0
  const elapsed: number[] = []
  for (const i of items) {
    if (i.published) categories[i.category] = (categories[i.category] || 0) + 1
    const stage = phase(i)
    phases[stage] = (phases[stage] || 0) + 1
    if (
      i.pilot &&
      ['pilot', 'decision', 'implemented', 'scaled', 'declined'].includes(i.status) &&
      i.history.some((e) => e.status === 'pilot') &&
      typeof i.pilot.budget === 'string' &&
      isBudget(i.pilot.budget)
    ) {
      budgetCents += Math.round(Number(i.pilot.budget.replace(/[\s₸]/gu, '').replace(',', '.')) * 100)
      budgetCount++
    }
    const start = i.history.findIndex(
      (e) => e.stage === 'Передано на рассмотрение' || e.stage === 'Досрочное рассмотрение',
    )
    if (start < 0) continue
    const end = i.history.slice(start + 1).find((e) => e.stage === 'Согласование' || e.status === 'declined')
    if (end) {
      const duration = Date.parse(end.at) - Date.parse(i.history[start].at)
      if (Number.isFinite(duration) && duration >= 0) elapsed.push(duration / 86400000)
    }
  }
  return {
    categories,
    phases,
    budget: budgetCents / 100,
    budgetCount,
    published: items.filter((i) => i.published).length,
    implemented: items.filter((i) => i.status === 'implemented' || i.status === 'scaled').length,
    samples: elapsed.length,
    days: elapsed.length ? elapsed.reduce((a, b) => a + b, 0) / elapsed.length : null,
  }
}
