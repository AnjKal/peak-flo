import { format } from 'date-fns'
import { useEffect, useMemo, useState } from 'react'

import { usePeriodContext } from '../context/PeriodContext'
import { Card, CardContent } from './ui/card'

export function DailyCheckIn({ onManageGoals }: { onManageGoals: () => void }) {
  const { goals, todayKey, todayCheckIn, saveTodayCheckIn, isRemoteEnabled } = usePeriodContext()
  const [selectedGoalIds, setSelectedGoalIds] = useState<string[]>(todayCheckIn.completedGoalIds)
  const date = new Date(`${todayKey}T12:00:00`)
  const weekday = date.getDay()
  const dueGoals = useMemo(
    () => goals.filter((goal) => goal.days.includes(weekday)),
    [goals, weekday],
  )
  const completedCount = dueGoals.filter((goal) => selectedGoalIds.includes(goal.id)).length
  const progress = dueGoals.length === 0 ? 0 : Math.round((completedCount / dueGoals.length) * 100)
  const checkInGoalIdsKey = todayCheckIn.completedGoalIds.join('|')

  useEffect(() => {
    setSelectedGoalIds(todayCheckIn.completedGoalIds)
  }, [todayKey, todayCheckIn, checkInGoalIdsKey])

  const toggleGoal = (goalId: string, isComplete: boolean) => {
    const nextIds = isComplete
      ? [...new Set([...selectedGoalIds, goalId])]
      : selectedGoalIds.filter((id) => id !== goalId)
    setSelectedGoalIds(nextIds)
    saveTodayCheckIn(nextIds.filter((id) => dueGoals.some((goal) => goal.id === id)))
  }

  const toggleAllGoals = () => {
    const allComplete = completedCount === dueGoals.length
    const nextIds = allComplete ? [] : dueGoals.map((goal) => goal.id)
    setSelectedGoalIds(nextIds)
    saveTodayCheckIn(nextIds)
  }

  return (
    <Card>
      <CardContent className="space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#8A4B66]">Your daily practice</p>
            <h2 className="mt-1 break-words text-xl font-semibold text-text">Check in for {format(date, 'EEEE, MMMM d')}</h2>
            <p className="mt-1 text-sm text-[#7A7A7A]">Mark each practice; your check-in saves automatically.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {dueGoals.length > 0 && (
              <button
                type="button"
                onClick={toggleAllGoals}
                className="inline-flex h-9 items-center justify-center rounded-full bg-[#FCEAF1] px-4 text-sm font-medium text-accent transition hover:bg-[#F8DDE8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                {completedCount === dueGoals.length ? 'Undo all' : 'Mark all done'}
              </button>
            )}
            <button
              type="button"
              onClick={onManageGoals}
              className="inline-flex h-9 items-center justify-center rounded-full border border-[#E4AEC2] px-4 text-sm font-medium text-text transition hover:bg-[#FDEDF3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              Manage goals
            </button>
          </div>
        </div>

        {dueGoals.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[#E4AEC2] bg-[#FFFBFD] px-4 py-5 text-sm text-[#7A7A7A]">
            Nothing is scheduled for today. Add a practice to include it in a future check-in.
          </p>
        ) : (
          <>
            <div className="space-y-2 rounded-2xl bg-[#FFF4F8] px-4 py-3">
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="font-semibold text-text">
                  {completedCount === dueGoals.length ? 'Lovely work — you did it!' : 'Your progress today'}
                </span>
                <span className="tabular-nums text-[#8A4B66]">{completedCount} of {dueGoals.length}</span>
              </div>
              <div
                className="h-2 overflow-hidden rounded-full bg-white"
                role="progressbar"
                aria-label="Today's practice progress"
                aria-valuemin={0}
                aria-valuemax={dueGoals.length}
                aria-valuenow={completedCount}
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#EC407A] to-[#D81B60] transition-[width] duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="sr-only" aria-live="polite">
                {completedCount} of {dueGoals.length} practices completed today.
              </p>
            </div>
            <ul className="space-y-2">
              {dueGoals.map((goal) => (
                <li key={goal.id}>
                  <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-[#F0D5E0] bg-[#FFFBFD] px-4 py-3">
                    <input
                      type="checkbox"
                      checked={selectedGoalIds.includes(goal.id)}
                      onChange={(event) => toggleGoal(goal.id, event.target.checked)}
                      className="h-5 w-5 shrink-0 accent-accent"
                    />
                    <span className="min-w-0 flex-1 break-words text-sm font-medium text-text">{goal.title}</span>
                    <span className="text-xs text-[#8A4B66]">{selectedGoalIds.includes(goal.id) ? 'Done' : 'Not yet'}</span>
                  </label>
                </li>
              ))}
            </ul>
            <p className="text-xs text-[#7A7A7A]">
              {todayCheckIn.checkedIn
                ? 'Your check-in is saved. Changes sync automatically.'
                : 'Your check-in saves automatically when you mark a practice.'}
            </p>
            <p className="text-xs text-[#8A4B66]">
              {isRemoteEnabled ? 'Check-ins sync to your account.' : 'Check-ins save on this device.'}
            </p>
          </>
        )}
      </CardContent>
    </Card>
  )
}
