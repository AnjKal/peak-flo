import type {
  WellnessCheckInRecord,
  WellnessGoal,
  WellnessGoalScheduleSnapshot,
} from '../types/wellness'

export type GoalReportDayStatus = 'none' | 'complete' | 'partial' | 'missed'

export interface GoalReportDay {
  date: string
  day: number
  scheduledCount: number
  completedCount: number
  missedCount: number
  status: GoalReportDayStatus
}

export interface GoalReportProgress {
  id: string
  title: string
  scheduledCount: number
  completedCount: number
  missedCount: number
  completionRate: number
}

export interface WellnessMonthlyReport {
  month: string
  days: GoalReportDay[]
  goals: GoalReportProgress[]
  scheduledCount: number
  completedCount: number
  missedCount: number
  checkInDays: number
  perfectDays: number
  bestStreak: number
  completionRate: number
  scheduleEstimated: boolean
}

export function buildWellnessMonthlyReport(
  month: string,
  currentGoals: WellnessGoal[],
  goalHistory: WellnessGoalScheduleSnapshot[],
  checkIns: WellnessCheckInRecord[],
): WellnessMonthlyReport {
  const monthMatch = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(month)
  if (!monthMatch) {
    throw new Error('Invalid wellness report month.')
  }

  const year = Number(monthMatch[1])
  const monthNumber = Number(monthMatch[2])
  const daysInMonth = new Date(year, monthNumber, 0).getDate()
  const orderedHistory = goalHistory
    .filter((snapshot) => snapshot.effectiveFrom <= `${month}-31`)
    .slice()
    .sort((first, second) => first.effectiveFrom.localeCompare(second.effectiveFrom))
  const hasStartingSnapshot = orderedHistory.some((snapshot) => snapshot.effectiveFrom <= `${month}-01`)
  const scheduleEstimated = !hasStartingSnapshot
  const checkInsByDate = new Map(
    checkIns
      .filter((checkIn) => checkIn.checkedIn && checkIn.date.startsWith(`${month}-`))
      .map((checkIn) => [checkIn.date, new Set(checkIn.completedGoalIds)]),
  )
  const goalProgress = new Map<string, GoalReportProgress>()
  const days: GoalReportDay[] = []
  let historyIndex = 0
  let activeGoals = currentGoals
  let scheduledCount = 0
  let completedCount = 0
  let checkInDays = 0
  let perfectDays = 0
  let currentStreak = 0
  let bestStreak = 0

  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = new Date(year, monthNumber - 1, day, 12)
    const dateKey = `${month}-${String(day).padStart(2, '0')}`

    while (
      historyIndex < orderedHistory.length &&
      orderedHistory[historyIndex].effectiveFrom <= dateKey
    ) {
      activeGoals = orderedHistory[historyIndex].goals
      historyIndex += 1
    }

    const completedIds = checkInsByDate.get(dateKey) ?? new Set<string>()
    const uniqueGoals = new Map(activeGoals.map((goal) => [goal.id, goal]))
    let dayScheduled = 0
    let dayCompleted = 0

    for (const goal of uniqueGoals.values()) {
      const progress = goalProgress.get(goal.id) ?? {
        id: goal.id,
        title: goal.title,
        scheduledCount: 0,
        completedCount: 0,
        missedCount: 0,
        completionRate: 0,
      }
      progress.title = goal.title

      if (goal.days.includes(date.getDay())) {
        const isCompleted = completedIds.has(goal.id)
        progress.scheduledCount += 1
        progress.completedCount += Number(isCompleted)
        progress.missedCount += Number(!isCompleted)
        dayScheduled += 1
        dayCompleted += Number(isCompleted)
      }

      goalProgress.set(goal.id, progress)
    }

    const dayMissed = dayScheduled - dayCompleted
    const status: GoalReportDayStatus =
      dayScheduled === 0 ? 'none' : dayMissed === 0 ? 'complete' : dayCompleted > 0 ? 'partial' : 'missed'

    days.push({
      date: dateKey,
      day,
      scheduledCount: dayScheduled,
      completedCount: dayCompleted,
      missedCount: dayMissed,
      status,
    })

    scheduledCount += dayScheduled
    completedCount += dayCompleted
    if (checkInsByDate.has(dateKey)) {
      checkInDays += 1
    }

    if (dayScheduled > 0 && dayMissed === 0) {
      perfectDays += 1
      currentStreak += 1
      bestStreak = Math.max(bestStreak, currentStreak)
    } else if (dayScheduled > 0) {
      currentStreak = 0
    }
  }

  const missedCount = scheduledCount - completedCount
  const goals = [...goalProgress.values()]
    .filter((goal) => goal.scheduledCount > 0)
    .map((goal) => ({
      ...goal,
      completionRate: Math.round((goal.completedCount / goal.scheduledCount) * 100),
    }))
    .sort((first, second) => second.completionRate - first.completionRate || first.title.localeCompare(second.title))

  return {
    month,
    days,
    goals,
    scheduledCount,
    completedCount,
    missedCount,
    checkInDays,
    perfectDays,
    bestStreak,
    completionRate: scheduledCount > 0 ? Math.round((completedCount / scheduledCount) * 100) : 0,
    scheduleEstimated,
  }
}
