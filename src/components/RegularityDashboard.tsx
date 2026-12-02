import { addMonths, format, startOfYear } from 'date-fns'

import { usePeriodContext } from '../context/PeriodContext'
import { Card, CardContent } from './ui/card'

export function RegularityDashboard({ onBack }: { onBack: () => void }) {
  const { entries } = usePeriodContext()
  const year = new Date().getFullYear()
  const months = Array.from({ length: 12 }, (_, index) => addMonths(startOfYear(new Date(year, 0, 1)), index))
  const counts = months.map((date) => ({
    date,
    count: entries.filter((entry) => entry.date.startsWith(format(date, 'yyyy-MM'))).length,
  }))
  const maxCount = Math.max(...counts.map(({ count }) => count), 1)
  const skippedMonths = counts.filter(({ count }) => count === 0).length

  return (
    <main className="min-h-screen bg-background px-4 pb-32 pt-6 text-text sm:px-6 sm:pt-10">
      <div className="mx-auto w-full max-w-[800px] space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium uppercase tracking-[0.2em] text-[#8A4B66]">Insights</p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight text-accent">Period regularity</h1>
          </div>
          <button
            type="button"
            className="inline-flex h-10 items-center justify-center rounded-full border border-[#E4AEC2] px-4 text-sm font-medium text-text transition hover:bg-[#FDEDF3]"
            onClick={onBack}
          >
            Back to calendar
          </button>
        </div>
        <Card>
          <CardContent className="space-y-6 p-4 sm:p-6">
            <div>
              <h2 className="text-xl font-semibold text-text">{year} overview</h2>
              <p className="mt-1 text-sm text-[#7A7A7A]">
                {skippedMonths === 0 ? 'You logged a period in every month.' : `${skippedMonths} month${skippedMonths === 1 ? '' : 's'} without a logged period.`}
              </p>
            </div>
            <div className="grid grid-cols-6 gap-3 sm:grid-cols-12 sm:gap-4" aria-label={`Period regularity for ${year}`}>
              {counts.map(({ date, count }) => (
                <div key={date.toISOString()} className="flex min-w-0 flex-col items-center gap-2">
                  <div className="flex h-48 w-full items-end rounded-t-xl bg-[#FFF4F8] p-1">
                    <div
                      className={`w-full rounded-t-lg ${count === 0 ? 'border border-dashed border-[#E4AEC2] bg-[#FFF8FB]' : 'bg-accent'}`}
                      style={{ height: `${count === 0 ? 8 : Math.max((count / maxCount) * 100, 10)}%` }}
                      title={count === 0 ? `${format(date, 'MMMM')}: skipped` : `${format(date, 'MMMM')}: ${count} logged day${count === 1 ? '' : 's'}`}
                    />
                  </div>
                  <span className="text-center text-[11px] text-[#6A6A6A]">{format(date, 'MMM')}</span>
                  <span className="text-[11px] font-medium text-[#8A4B66]">{count === 0 ? 'Skipped' : count}</span>
                </div>
              ))}
            </div>
            <div className="flex items-center gap-2 text-xs text-[#7A7A7A]">
              <span className="h-3 w-3 rounded-sm bg-accent" /> Logged period days
              <span className="ml-3 h-3 w-3 rounded-sm border border-dashed border-[#E4AEC2] bg-[#FFF8FB]" /> Skipped month
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  )
}
