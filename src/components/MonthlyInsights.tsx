import { addMonths, format, startOfYear } from 'date-fns'

import { usePeriodContext } from '../context/PeriodContext'
import type { BleedingIntensity } from '../types/period'
import { Card, CardContent } from './ui/card'

const intensityColors: Record<BleedingIntensity, string> = {
  light: '#F8BBD0',
  medium: '#EC407A',
  heavy: '#C2185B',
}

const intensities: BleedingIntensity[] = ['light', 'medium', 'heavy']

function monthKey(date: Date) {
  return format(date, 'yyyy-MM')
}

function getMonthlyCounts(entries: ReturnType<typeof usePeriodContext>['entries'], month: string) {
  return entries.reduce(
    (counts, entry) => {
      if (entry.date.startsWith(month)) {
        counts[entry.intensity] += 1
      }
      return counts
    },
    { light: 0, medium: 0, heavy: 0 } as Record<BleedingIntensity, number>,
  )
}

export function MonthlyInsights() {
  const { entries } = usePeriodContext()
  const year = new Date().getFullYear()
  const months = Array.from({ length: 12 }, (_, index) => addMonths(startOfYear(new Date(year, 0, 1)), index))

  return (
    <Card>
      <CardContent className="space-y-5 p-4 sm:p-6">
        <div>
          <h2 className="text-xl font-semibold text-text">Monthly intensity</h2>
          <p className="mt-1 text-sm text-[#7A7A7A]">Your logged period days, grouped by intensity for {year}.</p>
        </div>
        <div className="flex flex-wrap gap-4 text-xs text-[#6A6A6A]" aria-label="Intensity legend">
          {intensities.map((intensity) => (
            <span key={intensity} className="inline-flex items-center gap-2 capitalize">
              <span className="h-3 w-3 rounded-full" style={{ backgroundColor: intensityColors[intensity] }} />
              {intensity}
            </span>
          ))}
        </div>
        <div className="space-y-3">
          {months.map((date) => {
            const key = monthKey(date)
            const counts = getMonthlyCounts(entries, key)
            const total = intensities.reduce((sum, intensity) => sum + counts[intensity], 0)

            return (
              <div key={key} className="grid gap-2 sm:grid-cols-[92px_minmax(0,1fr)] sm:items-center sm:gap-4">
                <span className="text-sm font-medium text-text">{format(date, 'MMMM')}</span>
                <div
                  className="flex h-6 min-w-0 overflow-hidden rounded-full bg-[#FFF0F5]"
                  aria-label={`${format(date, 'MMMM')} has ${total} logged period days`}
                >
                  {intensities.map((intensity) =>
                    counts[intensity] > 0 ? (
                      <span
                        key={intensity}
                        className="h-full transition-all"
                        style={{
                          width: `${(counts[intensity] / Math.max(total, 1)) * 100}%`,
                          backgroundColor: intensityColors[intensity],
                        }}
                      />
                    ) : null,
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}
