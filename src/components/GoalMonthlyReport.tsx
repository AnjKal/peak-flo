import { format, getDay, startOfMonth, subMonths } from 'date-fns'
import { useEffect, useMemo, useState } from 'react'

import { usePeriodContext } from '../context/PeriodContext'
import { getWellnessMonthlyReport } from '../lib/periodRepository'
import type { WellnessCheckInRecord, WellnessMonthlyReportData } from '../types/wellness'
import { buildWellnessMonthlyReport, type GoalReportDayStatus } from '../utils/wellnessReport'
import { Card, CardContent } from './ui/card'

const dayStyles: Record<GoalReportDayStatus, string> = {
  none: 'border-dashed border-[#E4AEC2] bg-white text-[#A08C94]',
  complete: 'border-[#B9E4C8] bg-[#F0FAF3] text-[#32744A]',
  partial: 'border-[#F2D59B] bg-[#FFF9E9] text-[#8A6423]',
  missed: 'border-[#F0C1D0] bg-[#FFF1F5] text-[#A54464]',
}

function dayDescription(status: GoalReportDayStatus, completed: number, scheduled: number) {
  if (status === 'none') {
    return 'no practices scheduled'
  }
  if (status === 'complete') {
    return `all ${scheduled} ${scheduled === 1 ? 'practice' : 'practices'} completed`
  }
  if (status === 'partial') {
    return `${completed} of ${scheduled} practices completed`
  }
  return `0 of ${scheduled} practices completed`
}

export function GoalMonthlyReport({ onBack }: { onBack: () => void }) {
  const { goals, goalHistory, checkIns, isRemoteEnabled, isLoading } = usePeriodContext()
  const monthDate = subMonths(startOfMonth(new Date()), 1)
  const month = format(monthDate, 'yyyy-MM')
  const [remoteReport, setRemoteReport] = useState<WellnessMonthlyReportData | null>(null)
  const [remoteError, setRemoteError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true

    if (!isRemoteEnabled) {
      setRemoteReport(null)
      setRemoteError(null)
      return () => {
        active = false
      }
    }

    setRemoteReport(null)
    setRemoteError(null)
    void getWellnessMonthlyReport(month)
      .then((report) => {
        if (active) {
          setRemoteReport(report)
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setRemoteError(error instanceof Error ? error.message : 'Unable to load the previous month report.')
        }
      })

    return () => {
      active = false
    }
  }, [isRemoteEnabled, month, reloadKey])

  const localCheckIns = useMemo<WellnessCheckInRecord[]>(
    () =>
      Object.entries(checkIns).map(([date, checkIn]) => ({
        date,
        checkedIn: checkIn.checkedIn,
        completedGoalIds: checkIn.completedGoalIds,
      })),
    [checkIns],
  )
  const report = useMemo(
    () =>
      buildWellnessMonthlyReport(
        month,
        remoteReport?.goals ?? goals,
        remoteReport?.goalHistory ?? goalHistory,
        remoteReport?.checkIns ?? localCheckIns,
      ),
    [month, remoteReport, goals, goalHistory, localCheckIns],
  )
  const firstWeekday = getDay(startOfMonth(monthDate))

  return (
    <main className="min-h-screen bg-background px-4 pb-32 pt-6 text-text sm:px-6 sm:pt-10">
      <div className="mx-auto w-full max-w-[800px] space-y-6">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-medium uppercase tracking-[0.2em] text-[#8A4B66]">Monthly reflection</p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight text-accent">
              {format(monthDate, 'MMMM yyyy')} goals report
            </h1>
            <p className="mt-2 text-sm text-[#7A7A7A]">A kind, honest look at the practices you made time for.</p>
          </div>
          <button
            type="button"
            className="inline-flex h-10 shrink-0 items-center justify-center rounded-full border border-[#E4AEC2] px-4 text-sm font-medium text-text transition hover:bg-[#FDEDF3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            onClick={onBack}
          >
            Back to goals
          </button>
        </header>

        {remoteError && (
          <section role="alert" className="rounded-2xl border border-[#E4AEC2] bg-[#FFF8FB] p-4 text-sm text-[#8A4B66]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p>{remoteError} Showing saved data from this device where available.</p>
              <button
                type="button"
                className="rounded-full border border-[#E4AEC2] px-3 py-1.5 font-medium transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                onClick={() => setReloadKey((key) => key + 1)}
              >
                Try again
              </button>
            </div>
          </section>
        )}

        {(isLoading || (isRemoteEnabled && !remoteReport && !remoteError)) ? (
          <Card>
            <CardContent className="p-6 text-sm text-[#7A7A7A]" role="status">Gathering your month...</CardContent>
          </Card>
        ) : report.scheduledCount === 0 ? (
          <Card>
            <CardContent className="space-y-2 p-6 text-center">
              <p className="text-lg font-semibold text-text">No scheduled practices to report yet</p>
              <p className="text-sm text-[#7A7A7A]">
                Once your goals are scheduled, this space will show what you completed and what you want to revisit.
              </p>
            </CardContent>
          </Card>
        ) : (
          <>
            <Card>
              <CardContent className="grid gap-6 bg-gradient-to-br from-[#FCEAF1] via-white to-[#FFF4F8] p-5 sm:grid-cols-[1fr_auto] sm:items-center sm:p-7">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8A4B66]">Your follow-through</p>
                  <h2 className="mt-2 text-2xl font-semibold text-text">
                    {report.completionRate >= 80
                      ? 'Look at the care you showed yourself.'
                      : report.completionRate >= 50
                        ? 'You kept showing up, one practice at a time.'
                        : 'Every check-in is a fresh place to begin.'}
                  </h2>
                  <p className="mt-2 text-sm leading-6 text-[#6A5960]">
                    You completed {report.completedCount} of {report.scheduledCount} scheduled practices.
                    {' '}{report.missedCount} {report.missedCount === 1 ? 'was' : 'were'} missed.
                  </p>
                  <div
                    className="mt-4 h-2.5 overflow-hidden rounded-full bg-[#F8E3EB]"
                    role="progressbar"
                    aria-label="Monthly goal completion rate"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={report.completionRate}
                  >
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#EC407A] to-[#D81B60] transition-[width]"
                      style={{ width: `${report.completionRate}%` }}
                    />
                  </div>
                </div>
                <div className="flex items-center justify-center sm:pl-4">
                  <div className="flex h-32 w-32 flex-col items-center justify-center rounded-full border-[10px] border-[#F8DDE8] bg-white shadow-sm">
                    <span className="text-4xl font-semibold tracking-tight text-accent">{report.completionRate}%</span>
                    <span className="mt-1 text-xs font-medium text-[#7A7A7A]">completed</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <section className="grid grid-cols-2 gap-3 sm:grid-cols-5" aria-label="Monthly goal summary">
              <Card><CardContent className="p-4">
                <p className="text-xs font-medium text-[#7A7A7A]">Fulfilled</p>
                <p className="mt-1 text-2xl font-semibold text-[#32744A]">{report.completedCount}</p>
                <p className="text-xs text-[#7A7A7A]">goal practices</p>
              </CardContent></Card>
              <Card><CardContent className="p-4">
                <p className="text-xs font-medium text-[#7A7A7A]">Missed</p>
                <p className="mt-1 text-2xl font-semibold text-[#A54464]">{report.missedCount}</p>
                <p className="text-xs text-[#7A7A7A]">planned practices</p>
              </CardContent></Card>
              <Card><CardContent className="p-4">
                <p className="text-xs font-medium text-[#7A7A7A]">Check-in days</p>
                <p className="mt-1 text-2xl font-semibold text-accent">{report.checkInDays}</p>
                <p className="text-xs text-[#7A7A7A]">days recorded</p>
              </CardContent></Card>
              <Card><CardContent className="p-4">
                <p className="text-xs font-medium text-[#7A7A7A]">Perfect days</p>
                <p className="mt-1 text-2xl font-semibold text-[#32744A]">{report.perfectDays}</p>
                <p className="text-xs text-[#7A7A7A]">all planned goals done</p>
              </CardContent></Card>
              <Card><CardContent className="p-4">
                <p className="text-xs font-medium text-[#7A7A7A]">Best streak</p>
                <p className="mt-1 text-2xl font-semibold text-accent">{report.bestStreak}</p>
                <p className="text-xs text-[#7A7A7A]">scheduled days in a row</p>
              </CardContent></Card>
            </section>

            <Card>
              <CardContent className="space-y-4 p-4 sm:p-6">
                <div>
                  <h2 className="text-lg font-semibold text-text">Your month at a glance</h2>
                  <p className="mt-1 text-sm text-[#7A7A7A]">Each day reflects the practices scheduled for that day.</p>
                </div>
                <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                  {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((weekday) => (
                    <span key={weekday} className="pb-1 text-center text-[10px] font-medium text-[#7A7A7A] sm:text-xs">
                      {weekday}
                    </span>
                  ))}
                  {Array.from({ length: firstWeekday }, (_, index) => (
                    <span key={`empty-${index}`} aria-hidden="true" />
                  ))}
                  {report.days.map((day) => (
                    <div
                      key={day.date}
                      title={`${format(new Date(`${day.date}T12:00:00`), 'MMMM d')}: ${dayDescription(day.status, day.completedCount, day.scheduledCount)}`}
                      aria-label={`${format(new Date(`${day.date}T12:00:00`), 'MMMM d')}: ${dayDescription(day.status, day.completedCount, day.scheduledCount)}`}
                      className={`flex aspect-square min-w-0 flex-col items-center justify-center rounded-xl border text-[10px] sm:text-xs ${dayStyles[day.status]}`}
                    >
                      <span className="font-semibold">{day.day}</span>
                      {day.scheduledCount > 0 && (
                        <span className="mt-0.5 tabular-nums">{day.completedCount}/{day.scheduledCount}</span>
                      )}
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-[#6A6A6A]" aria-label="Calendar legend">
                  <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm border border-[#B9E4C8] bg-[#F0FAF3]" />All done</span>
                  <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm border border-[#F2D59B] bg-[#FFF9E9]" />Some done</span>
                  <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm border border-[#F0C1D0] bg-[#FFF1F5]" />None done</span>
                  <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm border border-dashed border-[#E4AEC2] bg-white" />No goals due</span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="space-y-4 p-4 sm:p-6">
                <div>
                  <h2 className="text-lg font-semibold text-text">Practice breakdown</h2>
                  <p className="mt-1 text-sm text-[#7A7A7A]">See which habits felt easiest to keep and which may need a gentler plan.</p>
                </div>
                <ul className="space-y-4">
                  {report.goals.map((goal) => (
                    <li key={goal.id} className="space-y-2">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                        <span className="min-w-0 break-words text-sm font-medium text-text">{goal.title}</span>
                        <span className="text-xs tabular-nums text-[#7A7A7A]">
                          {goal.completedCount}/{goal.scheduledCount} · {goal.completionRate}%
                        </span>
                      </div>
                      <div
                        className="h-2 overflow-hidden rounded-full bg-[#FCEAF1]"
                        role="progressbar"
                        aria-label={`${goal.title} completion rate`}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={goal.completionRate}
                      >
                        <div
                          className="h-full rounded-full bg-accent"
                          style={{ width: `${goal.completionRate}%` }}
                        />
                      </div>
                      <p className="text-xs text-[#7A7A7A]">{goal.missedCount} missed</p>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="space-y-2 p-4 sm:p-5">
                <h2 className="font-semibold text-text">A note on the numbers</h2>
                <p className="text-sm leading-6 text-[#7A7A7A]">
                  A scheduled practice without a completed check-in is counted as missed. Your best streak counts consecutive scheduled practice days when every planned goal was completed.
                  {report.scheduleEstimated && ' Some earlier goal schedules were not archived, so those dates are estimated using your current goal setup.'}
                </p>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </main>
  )
}
