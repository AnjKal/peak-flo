import { differenceInCalendarDays, parseISO } from 'date-fns'

import { usePeriodContext } from '../context/PeriodContext'
import { getLatestPeriodEpisode } from '../utils/date'
import { Card, CardContent } from './ui/card'

export function DaysSinceCounter() {
  const { entries } = usePeriodContext()
  const lastEpisode = getLatestPeriodEpisode(entries)
  const today = new Date()
  const daysSinceStart = lastEpisode ? differenceInCalendarDays(today, parseISO(lastEpisode.startDate)) : null
  const daysSinceEnd = lastEpisode ? differenceInCalendarDays(today, parseISO(lastEpisode.endDate)) : null

  return (
    <section className="grid gap-4 sm:grid-cols-2" aria-label="Period timing">
      <Card>
        <CardContent className="text-center">
          <h2 className="text-lg font-semibold text-text">Days since last period started</h2>
          <p className="mt-2 text-3xl font-semibold text-accent">
            {daysSinceStart === null ? '—' : daysSinceStart}
          </p>
          {daysSinceStart === null && <p className="mt-1 text-sm text-[#7A7A7A]">No period recorded yet.</p>}
        </CardContent>
      </Card>
      <Card>
        <CardContent className="text-center">
          <h2 className="text-lg font-semibold text-text">Days since last period ended</h2>
          <p className="mt-2 text-3xl font-semibold text-accent">
            {daysSinceEnd === null ? '—' : daysSinceEnd}
          </p>
          {daysSinceEnd === null && <p className="mt-1 text-sm text-[#7A7A7A]">No period recorded yet.</p>}
          {lastEpisode && <p className="mt-1 text-xs text-[#7A7A7A]">Based on the last recorded bleeding day.</p>}
        </CardContent>
      </Card>
    </section>
  )
}
