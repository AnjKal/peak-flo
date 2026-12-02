import { useEffect, useState } from 'react'

import { useAuthContext } from '../context/AuthContext'
import { isPersistenceConfigured } from '../lib/awsConfig'
import {
  deletePeriodEntry,
  getWellnessCheckIn,
  getWellnessGoals,
  listMonthlyNotes,
  listPeriodEntries,
  upsertMonthlyNote,
  upsertPeriodEntry,
  upsertWellnessCheckIn,
  upsertWellnessGoals,
} from '../lib/periodRepository'
import { compareDateKeys, formatDateKey } from '../utils/date'
import type { BleedingIntensity, PeriodEntry } from '../types/period'
import type { WellnessCheckIn, WellnessGoal, WellnessGoalScheduleSnapshot } from '../types/wellness'

const PERIOD_STORAGE_KEY = 'period_entries'
const MONTHLY_NOTES_STORAGE_KEY = 'period_monthly_notes'
const GOALS_STORAGE_KEY = 'peakflo_daily_goals'
const CHECK_INS_STORAGE_KEY = 'peakflo_wellness_check_ins'
const GOAL_HISTORY_STORAGE_KEY = 'peakflo_goal_schedule_history'
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6]
const PREDEFINED_GOALS: WellnessGoal[] = [
  { id: 'preset-meditate-daily', title: 'Meditate daily', days: EVERY_DAY },
  { id: 'preset-daily-check-in', title: 'Daily check-in', days: EVERY_DAY },
  { id: 'preset-weekly-check-in', title: 'Weekly check-in', days: [0] },
]
const EMPTY_CHECK_IN: WellnessCheckIn = { initialized: false, checkedIn: false, completedGoalIds: [] }

function isPeriodEntry(value: unknown): value is PeriodEntry {
  if (!value || typeof value !== 'object') {
    return false
  }

  const entry = value as Partial<PeriodEntry>
  return (
    typeof entry.id === 'string' &&
    typeof entry.date === 'string' &&
    (entry.intensity === 'light' || entry.intensity === 'medium' || entry.intensity === 'heavy')
  )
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

  if (typeof goal.completed === 'boolean') {
    return { id: goal.id, title: goal.title, days: EVERY_DAY }
  }

  return null
}

function addPredefinedGoals(goals: WellnessGoal[]) {
  const existingIds = new Set(goals.map((goal) => goal.id))
  return [...PREDEFINED_GOALS.filter((goal) => !existingIds.has(goal.id)), ...goals]
}

function loadPeriodEntries(): PeriodEntry[] {
  if (typeof window === 'undefined') {
    return []
  }

  const rawValue = window.localStorage.getItem(PERIOD_STORAGE_KEY)
  if (!rawValue) {
    return []
  }

  try {
    const parsed = JSON.parse(rawValue)
    if (!Array.isArray(parsed)) {
      return []
    }

    return parsed.filter(isPeriodEntry).sort((first, second) => compareDateKeys(first.date, second.date))
  } catch {
    return []
  }
}

function persistLocalEntries(nextEntries: PeriodEntry[]) {
  if (typeof window === 'undefined') {
    return
  }

  window.localStorage.setItem(PERIOD_STORAGE_KEY, JSON.stringify(nextEntries))
}

function loadMonthlyNotes(): Record<string, string> {
  if (typeof window === 'undefined') {
    return {}
  }

  const rawValue = window.localStorage.getItem(MONTHLY_NOTES_STORAGE_KEY)
  if (!rawValue) {
    return {}
  }

  try {
    const parsed = JSON.parse(rawValue)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {}
    }

    return Object.entries(parsed).reduce<Record<string, string>>((notes, [month, note]) => {
      if (/^\d{4}-(0[1-9]|1[0-2])$/.test(month) && typeof note === 'string') {
        notes[month] = note
      }
      return notes
    }, {})
  } catch {
    return {}
  }
}

function persistMonthlyNotes(notes: Record<string, string>) {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(MONTHLY_NOTES_STORAGE_KEY, JSON.stringify(notes))
  }
}

interface LocalWellnessGoalCache {
  schemaVersion: number
  goals: WellnessGoal[]
}

function loadWellnessGoalCache(): LocalWellnessGoalCache {
  if (typeof window === 'undefined') {
    return { schemaVersion: 2, goals: PREDEFINED_GOALS }
  }

  const rawValue = window.localStorage.getItem(GOALS_STORAGE_KEY)
  if (!rawValue) {
    return { schemaVersion: 2, goals: PREDEFINED_GOALS }
  }

  try {
    const parsed: unknown = JSON.parse(rawValue)
    if (Array.isArray(parsed)) {
      return {
        schemaVersion: 1,
        goals: parsed.map(normalizeWellnessGoal).filter((goal): goal is WellnessGoal => goal !== null),
      }
    }

    if (parsed && typeof parsed === 'object') {
      const cache = parsed as { schemaVersion?: unknown; goals?: unknown }
      if (Array.isArray(cache.goals)) {
        return {
          schemaVersion: cache.schemaVersion === 2 ? 2 : 1,
          goals: cache.goals.map(normalizeWellnessGoal).filter((goal): goal is WellnessGoal => goal !== null),
        }
      }
    }

    return { schemaVersion: 1, goals: [] }
  } catch {
    return { schemaVersion: 1, goals: [] }
  }
}

function persistWellnessGoals(goals: WellnessGoal[]) {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(GOALS_STORAGE_KEY, JSON.stringify({ schemaVersion: 2, goals }))
  }
}

function loadGoalScheduleHistory(): WellnessGoalScheduleSnapshot[] {
  if (typeof window === 'undefined') {
    return []
  }

  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(GOAL_HISTORY_STORAGE_KEY) ?? '[]')
    if (!Array.isArray(parsed)) {
      return []
    }

    return parsed
      .filter((value): value is { effectiveFrom: string; goals: unknown[] } => {
        if (!value || typeof value !== 'object') {
          return false
        }

        const snapshot = value as { effectiveFrom?: unknown; goals?: unknown }
        return (
          typeof snapshot.effectiveFrom === 'string' &&
          /^\d{4}-\d{2}-\d{2}$/.test(snapshot.effectiveFrom) &&
          Array.isArray(snapshot.goals)
        )
      })
      .map((snapshot) => ({
        effectiveFrom: snapshot.effectiveFrom,
        goals: snapshot.goals.map(normalizeWellnessGoal).filter((goal): goal is WellnessGoal => goal !== null),
      }))
      .sort((first, second) => first.effectiveFrom.localeCompare(second.effectiveFrom))
  } catch {
    return []
  }
}

function persistGoalScheduleHistory(history: WellnessGoalScheduleSnapshot[]) {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(GOAL_HISTORY_STORAGE_KEY, JSON.stringify(history))
  }
}

function loadWellnessCheckIns(): Record<string, WellnessCheckIn> {
  if (typeof window === 'undefined') {
    return {}
  }

  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(CHECK_INS_STORAGE_KEY) ?? '{}')
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {}
    }

    return Object.entries(parsed).reduce<Record<string, WellnessCheckIn>>((checkIns, [date, value]) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !value || typeof value !== 'object') {
        return checkIns
      }

      const checkIn = value as { checkedIn?: unknown; completedGoalIds?: unknown }
      if (checkIn.checkedIn === true && Array.isArray(checkIn.completedGoalIds)) {
        checkIns[date] = {
          initialized: true,
          checkedIn: true,
          completedGoalIds: checkIn.completedGoalIds.filter((id): id is string => typeof id === 'string'),
        }
      }
      return checkIns
    }, {})
  } catch {
    return {}
  }
}

function persistWellnessCheckIns(checkIns: Record<string, WellnessCheckIn>) {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(CHECK_INS_STORAGE_KEY, JSON.stringify(checkIns))
  }
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error) {
    return error.message
  }

  return 'Unable to sync period data right now.'
}

export function usePeriodStorage() {
  const { isAuthenticated, isLoading: isAuthLoading } = useAuthContext()
  const [entries, setEntries] = useState<PeriodEntry[]>(() => loadPeriodEntries())
  const [monthlyNotes, setMonthlyNotes] = useState<Record<string, string>>(() => loadMonthlyNotes())
  const [goals, setGoals] = useState<WellnessGoal[]>(() => loadWellnessGoalCache().goals)
  const [goalHistory, setGoalHistory] = useState<WellnessGoalScheduleSnapshot[]>(() => loadGoalScheduleHistory())
  const [checkIns, setCheckIns] = useState<Record<string, WellnessCheckIn>>(() => loadWellnessCheckIns())
  const [todayKey, setTodayKey] = useState(() => formatDateKey(new Date()))
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const isRemoteEnabled = isAuthenticated && isPersistenceConfigured

  useEffect(() => {
    const interval = window.setInterval(() => {
      const currentDateKey = formatDateKey(new Date())
      setTodayKey((previousDateKey) => (previousDateKey === currentDateKey ? previousDateKey : currentDateKey))
    }, 60_000)

    return () => window.clearInterval(interval)
  }, [])

  useEffect(() => {
    let isActive = true

    const loadData = async () => {
      setIsLoading(true)
      setError(null)

      if (!isRemoteEnabled) {
        if (isActive) {
          const localGoalCache = loadWellnessGoalCache()
          const localGoals = localGoalCache.schemaVersion < 2 ? addPredefinedGoals(localGoalCache.goals) : localGoalCache.goals
          setEntries(loadPeriodEntries())
          setMonthlyNotes(loadMonthlyNotes())
          setGoals(localGoals)
          setCheckIns(loadWellnessCheckIns())
          if (localGoalCache.schemaVersion < 2) {
            persistWellnessGoals(localGoals)
          }
          setIsLoading(false)
        }
        return
      }

      try {
        const remoteEntries = await listPeriodEntries()
        if (isActive) {
          setEntries(remoteEntries)
          persistLocalEntries(remoteEntries)
        }
      } catch (loadError) {
        if (isActive) {
          setError(getErrorMessage(loadError))
          setEntries(loadPeriodEntries())
        }
      }

      try {
        const localNotes = loadMonthlyNotes()
        const remoteNotes = await listMonthlyNotes()
        const notesToMigrate = Object.entries(localNotes).filter(
          ([month, note]) => note.trim().length > 0 && !Object.prototype.hasOwnProperty.call(remoteNotes, month),
        )
        await Promise.all(notesToMigrate.map(([month, note]) => upsertMonthlyNote(month, note)))

        const nextNotes = { ...localNotes, ...remoteNotes }
        if (isActive) {
          setMonthlyNotes(nextNotes)
          persistMonthlyNotes(nextNotes)
        }
      } catch (notesError) {
        if (isActive) {
          setError(getErrorMessage(notesError))
          setMonthlyNotes(loadMonthlyNotes())
        }
      }

      try {
        const localGoalCache = loadWellnessGoalCache()
        const remoteGoals = await getWellnessGoals()
        let nextGoals: WellnessGoal[]
        if (remoteGoals.initialized && remoteGoals.schemaVersion >= 2) {
          nextGoals = remoteGoals.goals
        } else {
          const sourceGoals = remoteGoals.initialized ? remoteGoals.goals : localGoalCache.goals
          const sourceVersion = remoteGoals.initialized ? remoteGoals.schemaVersion : localGoalCache.schemaVersion
          nextGoals = sourceVersion < 2 ? addPredefinedGoals(sourceGoals) : sourceGoals
          await upsertWellnessGoals(nextGoals)
        }

        if (isActive) {
          setGoals(nextGoals)
          persistWellnessGoals(nextGoals)
        }
      } catch (goalsError) {
        if (isActive) {
          setError(getErrorMessage(goalsError))
          setGoals(loadWellnessGoalCache().goals)
        }
      }

      try {
        const remoteCheckIn = await getWellnessCheckIn(todayKey)
        if (isActive) {
          const localCheckIns = loadWellnessCheckIns()
          const localCheckIn = localCheckIns[todayKey]
          const nextCheckIn = remoteCheckIn.initialized ? remoteCheckIn : localCheckIn ?? remoteCheckIn
          if (!remoteCheckIn.initialized && localCheckIn?.checkedIn) {
            await upsertWellnessCheckIn(todayKey, localCheckIn.completedGoalIds)
          }
          const nextCheckIns = { ...localCheckIns, [todayKey]: nextCheckIn }
          setCheckIns(nextCheckIns)
          persistWellnessCheckIns(nextCheckIns)
        }
      } catch (checkInError) {
        if (isActive) {
          setError(getErrorMessage(checkInError))
          setCheckIns(loadWellnessCheckIns())
        }
      } finally {
        if (isActive) {
          setIsLoading(false)
        }
      }
    }

    void loadData()

    return () => {
      isActive = false
    }
  }, [isRemoteEnabled, isAuthLoading, todayKey])

  const upsertEntry = (date: Date, intensity: BleedingIntensity) => {
    const dateKey = formatDateKey(date)
    const existingEntry = entries.find((entry) => entry.date === dateKey)

    const nextEntry = existingEntry
      ? {
          ...existingEntry,
          intensity,
        }
      : {
          id: globalThis.crypto?.randomUUID?.() ?? `${dateKey}-${intensity}`,
          date: dateKey,
          intensity,
        }

    const nextEntries = existingEntry
      ? entries.map((entry) =>
          entry.date === dateKey
            ? nextEntry
            : entry,
        )
      : [...entries, nextEntry]

    const sortedEntries = nextEntries.sort((first, second) => compareDateKeys(first.date, second.date))
    setEntries(sortedEntries)
    persistLocalEntries(sortedEntries)

    if (isRemoteEnabled) {
      void upsertPeriodEntry(nextEntry).catch((syncError) => {
        setError(getErrorMessage(syncError))
      })
    }
  }

  const removeEntry = (date: Date) => {
    const dateKey = formatDateKey(date)
    const nextEntries = entries.filter((entry) => entry.date !== dateKey)

    setEntries(nextEntries)
    persistLocalEntries(nextEntries)

    if (isRemoteEnabled) {
      void deletePeriodEntry(dateKey).catch((syncError) => {
        setError(getErrorMessage(syncError))
      })
    }
  }

  const updateMonthlyNote = (month: string, note: string) => {
    const nextNotes = { ...monthlyNotes }
    if (note.trim()) {
      nextNotes[month] = note
    } else {
      delete nextNotes[month]
    }

    setMonthlyNotes(nextNotes)
    persistMonthlyNotes(nextNotes)
  }

  const syncMonthlyNote = (month: string, note: string) => {
    if (isRemoteEnabled) {
      void upsertMonthlyNote(month, note).catch((syncError) => {
        setError(getErrorMessage(syncError))
      })
    }
  }

  const updateGoals = (nextGoals: WellnessGoal[]) => {
    setGoals(nextGoals)
    persistWellnessGoals(nextGoals)
    const effectiveFrom = formatDateKey(new Date())
    const nextHistory = [
      ...goalHistory.filter((snapshot) => snapshot.effectiveFrom !== effectiveFrom),
      { effectiveFrom, goals: nextGoals },
    ].sort((first, second) => first.effectiveFrom.localeCompare(second.effectiveFrom))
    setGoalHistory(nextHistory)
    persistGoalScheduleHistory(nextHistory)

    if (isRemoteEnabled) {
      void upsertWellnessGoals(nextGoals, effectiveFrom).catch((syncError) => {
        setError(getErrorMessage(syncError))
      })
    }
  }

  const saveTodayCheckIn = (completedGoalIds: string[]) => {
    const nextCheckIn = { initialized: true, checkedIn: true, completedGoalIds: [...new Set(completedGoalIds)] }
    const nextCheckIns = { ...checkIns, [todayKey]: nextCheckIn }
    setCheckIns(nextCheckIns)
    persistWellnessCheckIns(nextCheckIns)

    if (isRemoteEnabled) {
      void upsertWellnessCheckIn(todayKey, nextCheckIn.completedGoalIds).catch((syncError) => {
        setError(getErrorMessage(syncError))
      })
    }
  }

  return {
    entries,
    monthlyNotes,
    goals,
    goalHistory,
    checkIns,
    todayKey,
    todayCheckIn: checkIns[todayKey] ?? EMPTY_CHECK_IN,
    isLoading: isLoading || isAuthLoading,
    error,
    isRemoteEnabled,
    upsertEntry,
    removeEntry,
    updateMonthlyNote,
    syncMonthlyNote,
    updateGoals,
    saveTodayCheckIn,
  }
}

