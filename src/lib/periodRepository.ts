import { compareDateKeys } from '../utils/date'
import type { PeriodEntry } from '../types/period'
import type {
  WellnessCheckIn,
  WellnessCheckInRecord,
  WellnessGoal,
  WellnessGoalsResponse,
  WellnessGoalScheduleSnapshot,
  WellnessMonthlyReportData,
} from '../types/wellness'
import type { ExerciseLog, FoodLog } from '../types/lifestyle'
import { getStoredToken } from '../context/AuthContext'
import {
  getApiBaseUrl as getConfiguredApiBaseUrl,
  isPersistenceConfigured,
} from './awsConfig'

function isStoredPeriodRecord(value: unknown): value is StoredPeriodRecord {
  if (!value || typeof value !== 'object') {
    return false
  }

  const record = value as Partial<StoredPeriodRecord>
  return (
    typeof record.userId === 'string' &&
    typeof record.id === 'string' &&
    typeof record.date === 'string' &&
    (record.intensity === 'light' || record.intensity === 'medium' || record.intensity === 'heavy') &&
    typeof record.createdAt === 'string' &&
    typeof record.updatedAt === 'string'
  )
}

interface StoredPeriodRecord extends PeriodEntry {
  userId: string
  createdAt: string
  updatedAt: string
}

function normalizeWellnessGoal(value: unknown): WellnessGoal | null {
  if (!value || typeof value !== 'object') {
    return null
  }

  const goal = value as { id?: unknown; title?: unknown; days?: unknown; completed?: unknown }
  if (typeof goal.id !== 'string' || typeof goal.title !== 'string') {
    return null
  }

  if (Array.isArray(goal.days)) {
    const days = [...new Set(goal.days.filter((day): day is number => Number.isInteger(day) && day >= 0 && day <= 6))]
    return days.length > 0 ? { id: goal.id, title: goal.title, days } : null
  }

  // Migrate the old goal shape, which had a single all-time `completed` flag.
  if (typeof goal.completed === 'boolean') {
    return { id: goal.id, title: goal.title, days: [0, 1, 2, 3, 4, 5, 6] }
  }

  return null
}

function getPersistenceApiBaseUrl() {
  if (!isPersistenceConfigured) {
    throw new Error('Remote persistence is not configured. Set VITE_PERIOD_API_BASE_URL.')
  }

  return getConfiguredApiBaseUrl()
}

async function apiRequest(path: string, init?: RequestInit) {
  const token = getStoredToken()

  const response = await fetch(`${getPersistenceApiBaseUrl()}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
  })

  if (!response.ok) {
    const responseText = await response.text()
    throw new Error(responseText || 'Remote persistence request failed.')
  }

  if (response.status === 204) {
    return null
  }

  return response.json()
}

export async function listPeriodEntries() {
  const response = await apiRequest('/api/period-entries')
  const items = Array.isArray(response) ? response : []

  return items
    .filter(isStoredPeriodRecord)
    .sort((first, second) => compareDateKeys(first.date, second.date))
    .map(({ id, date, intensity }) => ({ id, date, intensity }))
}

export async function upsertPeriodEntry(entry: PeriodEntry) {
  const response = await apiRequest('/api/period-entries', {
    method: 'PUT',
    body: JSON.stringify(entry),
  })

  if (!isStoredPeriodRecord(response)) {
    throw new Error('Unexpected response from persistence API.')
  }

  return { id: response.id, date: response.date, intensity: response.intensity }
}

export async function deletePeriodEntry(date: string) {
  await apiRequest(`/api/period-entries/${encodeURIComponent(date)}`, {
    method: 'DELETE',
  })
}

export async function listMonthlyNotes(): Promise<Record<string, string>> {
  const response: unknown = await apiRequest('/api/monthly-notes')
  if (!response || typeof response !== 'object' || Array.isArray(response)) {
    return {}
  }

  return Object.entries(response).reduce<Record<string, string>>((notes, [month, note]) => {
    if (/^\d{4}-(0[1-9]|1[0-2])$/.test(month) && typeof note === 'string') {
      notes[month] = note
    }
    return notes
  }, {})
}

export async function upsertMonthlyNote(month: string, note: string) {
  await apiRequest(`/api/monthly-notes/${encodeURIComponent(month)}`, {
    method: 'PUT',
    body: JSON.stringify({ note }),
  })
}

export async function getWellnessGoals(): Promise<WellnessGoalsResponse> {
  const response: unknown = await apiRequest('/api/wellness-goals')
  if (!response || typeof response !== 'object' || Array.isArray(response)) {
    return { initialized: false, schemaVersion: 0, goals: [] }
  }

  const result = response as { initialized?: unknown; schemaVersion?: unknown; goals?: unknown }
  return {
    initialized: result.initialized === true,
    schemaVersion: typeof result.schemaVersion === 'number' ? result.schemaVersion : 1,
    goals: Array.isArray(result.goals)
      ? result.goals.map(normalizeWellnessGoal).filter((goal): goal is WellnessGoal => goal !== null)
      : [],
  }
}

export async function upsertWellnessGoals(goals: WellnessGoal[], effectiveFrom?: string) {
  await apiRequest('/api/wellness-goals', {
    method: 'PUT',
    body: JSON.stringify({ schemaVersion: 2, goals, ...(effectiveFrom ? { effectiveFrom } : {}) }),
  })
}

export async function getWellnessMonthlyReport(month: string): Promise<WellnessMonthlyReportData> {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    throw new Error('Invalid wellness report month.')
  }

  const response: unknown = await apiRequest(`/api/wellness-goals/reports/${encodeURIComponent(month)}`)
  if (!response || typeof response !== 'object' || Array.isArray(response)) {
    throw new Error('Unexpected response from the wellness report API.')
  }

  const result = response as {
    month?: unknown
    goals?: unknown
    goalHistory?: unknown
    checkIns?: unknown
  }
  if (result.month !== month || !Array.isArray(result.goals) || !Array.isArray(result.goalHistory) || !Array.isArray(result.checkIns)) {
    throw new Error('Unexpected response from the wellness report API.')
  }

  const goalHistory = result.goalHistory.reduce<WellnessGoalScheduleSnapshot[]>((snapshots, value) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      return snapshots
    }

    const snapshot = value as { effectiveFrom?: unknown; goals?: unknown }
    if (
      typeof snapshot.effectiveFrom === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(snapshot.effectiveFrom) &&
      Array.isArray(snapshot.goals)
    ) {
      snapshots.push({
        effectiveFrom: snapshot.effectiveFrom,
        goals: snapshot.goals.map(normalizeWellnessGoal).filter((goal): goal is WellnessGoal => goal !== null),
      })
    }
    return snapshots
  }, [])

  const checkIns = result.checkIns.reduce<WellnessCheckInRecord[]>((records, value) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      return records
    }

    const checkIn = value as { date?: unknown; checkedIn?: unknown; completedGoalIds?: unknown }
    if (
      typeof checkIn.date === 'string' &&
      new RegExp(`^${month}-\\d{2}$`).test(checkIn.date) &&
      /^\d{4}-\d{2}-\d{2}$/.test(checkIn.date) &&
      Array.isArray(checkIn.completedGoalIds)
    ) {
      records.push({
        date: checkIn.date,
        checkedIn: checkIn.checkedIn === true,
        completedGoalIds: checkIn.completedGoalIds.filter((id): id is string => typeof id === 'string'),
      })
    }
    return records
  }, [])

  return {
    month,
    goals: result.goals.map(normalizeWellnessGoal).filter((goal): goal is WellnessGoal => goal !== null),
    goalHistory,
    checkIns,
  }
}

export async function getWellnessCheckIn(date: string): Promise<WellnessCheckIn> {
  const response: unknown = await apiRequest(`/api/wellness-goals/check-ins/${encodeURIComponent(date)}`)
  if (!response || typeof response !== 'object' || Array.isArray(response)) {
    return { initialized: false, checkedIn: false, completedGoalIds: [] }
  }

  const result = response as { initialized?: unknown; checkedIn?: unknown; completedGoalIds?: unknown }
  return {
    initialized: result.initialized === true,
    checkedIn: result.checkedIn === true,
    completedGoalIds: Array.isArray(result.completedGoalIds)
      ? result.completedGoalIds.filter((id): id is string => typeof id === 'string')
      : [],
  }
}

export async function upsertWellnessCheckIn(date: string, completedGoalIds: string[]) {
  await apiRequest(`/api/wellness-goals/check-ins/${encodeURIComponent(date)}`, {
    method: 'PUT',
    body: JSON.stringify({ completedGoalIds }),
  })
}

export async function listExerciseLogs(): Promise<ExerciseLog[]> {
  const response: unknown = await apiRequest('/api/exercise-logs')
  return Array.isArray(response)
    ? response.filter(
        (value): value is ExerciseLog =>
          Boolean(value) &&
          typeof value === 'object' &&
          /^\d{4}-\d{2}-\d{2}$/.test((value as ExerciseLog).date) &&
          typeof (value as ExerciseLog).planned === 'string' &&
          typeof (value as ExerciseLog).actual === 'string',
      )
    : []
}

export async function upsertExerciseLog(log: ExerciseLog) {
  await apiRequest(`/api/exercise-logs/${encodeURIComponent(log.date)}`, {
    method: 'PUT',
    body: JSON.stringify({ planned: log.planned, actual: log.actual }),
  })
}

export async function deleteExerciseLog(date: string) {
  await apiRequest(`/api/exercise-logs/${encodeURIComponent(date)}`, { method: 'DELETE' })
}

export async function listFoodLogs(): Promise<FoodLog[]> {
  const response: unknown = await apiRequest('/api/food-log')
  return Array.isArray(response)
    ? response.filter(
        (value): value is FoodLog =>
          Boolean(value) &&
          typeof value === 'object' &&
          /^\d{4}-\d{2}-\d{2}$/.test((value as FoodLog).date) &&
          typeof (value as FoodLog).note === 'string',
      )
    : []
}

export async function upsertFoodLog(log: FoodLog) {
  await apiRequest(`/api/food-log/${encodeURIComponent(log.date)}`, {
    method: 'PUT',
    body: JSON.stringify({ note: log.note }),
  })
}

export async function deleteFoodLog(date: string) {
  await apiRequest(`/api/food-log/${encodeURIComponent(date)}`, { method: 'DELETE' })
}
