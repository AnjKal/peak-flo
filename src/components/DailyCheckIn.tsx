import { format } from 'date-fns'
import { useEffect, useMemo, useState } from 'react'

import { usePeriodContext } from '../context/PeriodContext'
import { Card, CardContent } from './ui/card'

export function DailyCheckIn({ onManageGoals }: { onManageGoals: () => void }) {
  const { goals, todayKey, todayCheckIn, saveTodayCheckIn, isRemoteEnabled, isLoading } = usePeriodContext()
  const [selectedGoalIds, setSelectedGoalIds] = useState<string[]>(todayCheckIn.completedGoalIds)
  const date = new Date(`${todayKey}T12:00:00`)
  const dueGoals = useMemo(
    () => goals.filter((goal) => goal.days.includes(date.getDay())),
    [goals, todayKey],
  )
  const checkInGoalIdsKey = todayCheckIn.completedGoalIds.join('|')

  useEffect(() => {
    setSelectedGoalIds(todayCheckIn.completedGoalIds)
  }, [todayKey, todayCheckIn, checkInGoalIdsKey])

  const toggleGoal = (goalId: string, isComplete: boolean) => {
    setSelectedGoalIds((currentIds) =>
      isComplete ? [...new Set([...currentIds, goalId])] : currentIds.filter((id) => id !== goalId),
    )
  }

  const handleCheckIn = () => {
    saveTodayCheckIn(selectedGoalIds.filter((id) => dueGoals.some((goal) => goal.id === id)))
  }

  return (
    <Card>
      <CardContent className="space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#8A4B66]">Your daily practice</p>
            <h2 className="mt-1 text-xl font-semibold text-text">Check in for {format(date, 'EEEE, MMMM d')}</h2>
            <p className="mt-1 text-sm text-[#7A7A7A]">Mark what you completed, then save today’s check-in.</p>
          </div>
          <button
            type="button"
            onClick={onManageGoals}
            className="inline-flex h-9 items-center justify-center rounded-full border border-[#E4AEC2] px-4 text-sm font-medium text-text transition hover:bg-[#FDEDF3]"
          >
            Manage goals
          </button>
        </div>

        {dueGoals.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[#E4AEC2] bg-[#FFFBFD] px-4 py-5 text-sm text-[#7A7A7A]">
            Nothing is scheduled for today. Add a practice to include it in a future check-in.
          </p>
        ) : (
          <>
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
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[#7A7A7A]">
                {todayCheckIn.checkedIn
                  ? 'You have checked in today. You can update your answers.'
                  : 'Unchecked practices will be saved as not completed today.'}
              </p>
              <button
                type="button"
                disabled={isLoading}
                onClick={handleCheckIn}
                className="inline-flex h-10 items-center justify-center rounded-full bg-accent px-5 text-sm font-medium text-white transition hover:opacity-90 disabled:cursor-wait disabled:opacity-60"
              >
                {todayCheckIn.checkedIn ? 'Update check-in' : 'Save today’s check-in'}
              </button>
            </div>
            <p className="text-xs text-[#8A4B66]">
              {isRemoteEnabled ? 'Check-ins sync to your account.' : 'Check-ins save on this device.'}
            </p>
          </>
        )}
      </CardContent>
    </Card>
  )
}
