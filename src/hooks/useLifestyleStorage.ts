import { useEffect, useState } from 'react'

import { useAuthContext } from '../context/AuthContext'
import { isPersistenceConfigured } from '../lib/awsConfig'
import {
  deleteExerciseLog,
  deleteFoodLog,
  listExerciseLogs,
  listFoodLogs,
  upsertExerciseLog,
  upsertFoodLog,
} from '../lib/periodRepository'
import type { ExerciseLog, FoodLog } from '../types/lifestyle'

const EXERCISE_LOGS_KEY = 'peakflo_exercise_logs'
const FOOD_LOGS_KEY = 'peakflo_food_logs'

function isExerciseLog(value: unknown): value is ExerciseLog {
  return Boolean(value) && typeof value === 'object' &&
    typeof (value as ExerciseLog).date === 'string' &&
    typeof (value as ExerciseLog).planned === 'string' &&
    typeof (value as ExerciseLog).actual === 'string'
}

function isFoodLog(value: unknown): value is FoodLog {
  return Boolean(value) && typeof value === 'object' &&
    typeof (value as FoodLog).date === 'string' &&
    typeof (value as FoodLog).note === 'string'
}

function loadLogs<T>(key: string, isValid: (value: unknown) => value is T): T[] {
  if (typeof window === 'undefined') {
    return []
  }

  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(key) ?? '[]')
    return Array.isArray(parsed) ? parsed.filter(isValid) : []
  } catch {
    return []
  }
}

function saveLogs<T>(key: string, logs: T[]) {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(key, JSON.stringify(logs))
  }
}

function messageFor(error: unknown) {
  return error instanceof Error ? error.message : 'Unable to sync your activity logs.'
}

export function useLifestyleStorage() {
  const { isAuthenticated, isLoading: isAuthLoading } = useAuthContext()
  const [exerciseLogs, setExerciseLogs] = useState<ExerciseLog[]>(() => loadLogs(EXERCISE_LOGS_KEY, isExerciseLog))
  const [foodLogs, setFoodLogs] = useState<FoodLog[]>(() => loadLogs(FOOD_LOGS_KEY, isFoodLog))
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const isRemoteEnabled = isAuthenticated && isPersistenceConfigured

  useEffect(() => {
    let active = true

    const load = async () => {
      setIsLoading(true)
      setError(null)

      if (!isRemoteEnabled) {
        if (active) {
          setExerciseLogs(loadLogs(EXERCISE_LOGS_KEY, isExerciseLog))
          setFoodLogs(loadLogs(FOOD_LOGS_KEY, isFoodLog))
          setIsLoading(false)
        }
        return
      }

      try {
        const [remoteExerciseLogs, remoteFoodLogs] = await Promise.all([listExerciseLogs(), listFoodLogs()])
        if (active) {
          setExerciseLogs(remoteExerciseLogs)
          setFoodLogs(remoteFoodLogs)
          saveLogs(EXERCISE_LOGS_KEY, remoteExerciseLogs)
          saveLogs(FOOD_LOGS_KEY, remoteFoodLogs)
        }
      } catch (loadError) {
        if (active) {
          setError(messageFor(loadError))
          setExerciseLogs(loadLogs(EXERCISE_LOGS_KEY, isExerciseLog))
          setFoodLogs(loadLogs(FOOD_LOGS_KEY, isFoodLog))
        }
      } finally {
        if (active) {
          setIsLoading(false)
        }
      }
    }

    void load()
    return () => {
      active = false
    }
  }, [isRemoteEnabled, isAuthLoading])

  const saveExercise = (log: ExerciseLog) => {
    const next = [...exerciseLogs.filter((item) => item.date !== log.date), log].sort((a, b) => a.date.localeCompare(b.date))
    setExerciseLogs(next)
    saveLogs(EXERCISE_LOGS_KEY, next)
    if (isRemoteEnabled) {
      void upsertExerciseLog(log).catch((saveError) => setError(messageFor(saveError)))
    }
  }

  const removeExercise = (date: string) => {
    const next = exerciseLogs.filter((item) => item.date !== date)
    setExerciseLogs(next)
    saveLogs(EXERCISE_LOGS_KEY, next)
    if (isRemoteEnabled) {
      void deleteExerciseLog(date).catch((saveError) => setError(messageFor(saveError)))
    }
  }

  const saveFood = (log: FoodLog) => {
    const next = [...foodLogs.filter((item) => item.date !== log.date), log].sort((a, b) => a.date.localeCompare(b.date))
    setFoodLogs(next)
    saveLogs(FOOD_LOGS_KEY, next)
    if (isRemoteEnabled) {
      void upsertFoodLog(log).catch((saveError) => setError(messageFor(saveError)))
    }
  }

  const removeFood = (date: string) => {
    const next = foodLogs.filter((item) => item.date !== date)
    setFoodLogs(next)
    saveLogs(FOOD_LOGS_KEY, next)
    if (isRemoteEnabled) {
      void deleteFoodLog(date).catch((saveError) => setError(messageFor(saveError)))
    }
  }

  return { exerciseLogs, foodLogs, isLoading: isLoading || isAuthLoading, isRemoteEnabled, error, saveExercise, removeExercise, saveFood, removeFood }
}
