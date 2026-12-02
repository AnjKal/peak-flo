import { useState, type FormEvent } from 'react'
import { Check, Pencil, X } from 'lucide-react'

import { usePeriodContext } from '../context/PeriodContext'
import type { WellnessGoal } from '../types/wellness'
import { Card, CardContent } from './ui/card'

const WEEKDAYS = [
  { value: 0, label: 'Sun' },
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
]

function scheduleLabel(goal: WellnessGoal) {
  if (goal.days.length === 7) {
    return 'Every day'
  }

  return goal.days
    .slice()
    .sort((first, second) => first - second)
    .map((day) => WEEKDAYS.find((weekday) => weekday.value === day)?.label)
    .filter(Boolean)
    .join(', ')
}

export function DailyGoals({ onBack, onViewReport }: { onBack: () => void; onViewReport: () => void }) {
  const { goals, updateGoals, isRemoteEnabled, error } = usePeriodContext()
  const [newGoal, setNewGoal] = useState('')
  const [scheduleMode, setScheduleMode] = useState<'daily' | 'selected-days'>('daily')
  const [selectedDays, setSelectedDays] = useState<number[]>([1, 3, 5])
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editDays, setEditDays] = useState<number[]>([])

  const addGoal = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const title = newGoal.trim()
    if (!title || (scheduleMode === 'selected-days' && selectedDays.length === 0)) {
      return
    }

    const id = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
    const days = scheduleMode === 'daily' ? WEEKDAYS.map((day) => day.value) : selectedDays.slice().sort()
    updateGoals([...goals, { id, title, days }])
    setNewGoal('')
  }

  const toggleSelectedDay = (day: number) => {
    setSelectedDays((currentDays) =>
      currentDays.includes(day) ? currentDays.filter((currentDay) => currentDay !== day) : [...currentDays, day],
    )
  }

  const startEditing = (goal: WellnessGoal) => {
    setEditingGoalId(goal.id)
    setEditTitle(goal.title)
    setEditDays(goal.days)
  }

  const toggleEditDay = (day: number) => {
    setEditDays((currentDays) =>
      currentDays.includes(day) ? currentDays.filter((currentDay) => currentDay !== day) : [...currentDays, day],
    )
  }

  const saveEdit = (goalId: string) => {
    const title = editTitle.trim()
    if (!title || editDays.length === 0) {
      return
    }

    updateGoals(goals.map((goal) => goal.id === goalId ? { ...goal, title, days: editDays.slice().sort() } : goal))
    setEditingGoalId(null)
  }

  const removeGoal = (goalId: string) => {
    updateGoals(goals.filter((goal) => goal.id !== goalId))
    if (editingGoalId === goalId) {
      setEditingGoalId(null)
    }
  }

  return (
    <main className="min-h-screen bg-background px-4 pb-32 pt-6 text-text sm:px-6 sm:pt-10">
      <div className="mx-auto w-full max-w-[800px] space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium uppercase tracking-[0.2em] text-[#8A4B66]">Daily habits</p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight text-accent">My goals</h1>
            <p className="mt-2 text-sm text-[#7A7A7A]">Choose which days each practice should appear in your check-in.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="inline-flex h-10 shrink-0 items-center justify-center rounded-full bg-accent px-4 text-sm font-medium text-white transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
              onClick={onViewReport}
            >
              Previous month report
            </button>
            <button
              type="button"
              className="inline-flex h-10 shrink-0 items-center justify-center rounded-full border border-[#E4AEC2] px-4 text-sm font-medium text-text transition hover:bg-[#FDEDF3]"
              onClick={onBack}
            >
              Back to calendar
            </button>
          </div>
        </div>

        <Card>
          <CardContent className="space-y-6 p-4 sm:p-6">
            {error && (
              <p role="alert" className="rounded-xl border border-[#E4AEC2] bg-[#FFF8FB] p-3 text-sm text-[#8A4B66]">
                {error}
              </p>
            )}
            <form className="space-y-4" onSubmit={addGoal}>
              <label htmlFor="daily-goal-input" className="mb-2 block text-sm font-semibold text-text">
                Add a practice
              </label>
              <div className="flex flex-col gap-3 sm:flex-row">
                <input
                  id="daily-goal-input"
                  type="text"
                  required
                  value={newGoal}
                  onChange={(event) => setNewGoal(event.target.value)}
                  placeholder="e.g. Meditate"
                  className="h-12 min-w-0 flex-1 rounded-xl border border-[#F0D5E0] bg-[#FFFBFD] px-4 text-sm text-text outline-none transition placeholder:text-[#B5A0A9] focus:border-accent focus:ring-2 focus:ring-[#F8BBD0]"
                />
                <button
                  type="submit"
                  disabled={scheduleMode === 'selected-days' && selectedDays.length === 0}
                  className="inline-flex h-12 items-center justify-center rounded-full bg-accent px-6 text-sm font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Add practice
                </button>
              </div>

              <fieldset>
                <legend className="mb-2 text-sm font-medium text-text">Show this practice</legend>
                <div className="flex flex-wrap gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#E4AEC2] px-3 py-2 text-sm">
                    <input
                      type="radio"
                      name="goal-schedule"
                      checked={scheduleMode === 'daily'}
                      onChange={() => setScheduleMode('daily')}
                      className="accent-accent"
                    />
                    Every day
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#E4AEC2] px-3 py-2 text-sm">
                    <input
                      type="radio"
                      name="goal-schedule"
                      checked={scheduleMode === 'selected-days'}
                      onChange={() => setScheduleMode('selected-days')}
                      className="accent-accent"
                    />
                    Choose days
                  </label>
                </div>
                {scheduleMode === 'selected-days' && (
                  <div className="mt-3 flex flex-wrap gap-2" aria-label="Choose practice days">
                    {WEEKDAYS.map((day) => (
                      <label
                        key={day.value}
                        className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-2 text-sm ${selectedDays.includes(day.value) ? 'border-accent bg-[#FCEAF1]' : 'border-[#E4AEC2] bg-white'}`}
                      >
                        <input
                          type="checkbox"
                          checked={selectedDays.includes(day.value)}
                          onChange={() => toggleSelectedDay(day.value)}
                          className="accent-accent"
                        />
                        {day.label}
                      </label>
                    ))}
                  </div>
                )}
              </fieldset>
              <p className="text-xs text-[#7A7A7A]">
                {isRemoteEnabled ? 'Practices and schedules sync to your account.' : 'Practices save on this device.'}
              </p>
            </form>

            <section aria-labelledby="goal-list-heading">
              <div className="mb-3 flex items-center justify-between gap-4">
                <h2 id="goal-list-heading" className="text-lg font-semibold text-text">Your practices</h2>
                <p className="text-sm text-[#7A7A7A]">{goals.length} total</p>
              </div>
              {goals.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-[#E4AEC2] bg-[#FFFBFD] px-4 py-6 text-center text-sm text-[#7A7A7A]">
                  No practices yet. Add one above to see it in your daily check-in.
                </p>
              ) : (
                <ul className="space-y-3">
                  {goals.map((goal) => (
                    <li
                      key={goal.id}
                      className="rounded-2xl border border-[#F0D5E0] bg-[#FFFBFD] px-4 py-3"
                    >
                      {editingGoalId === goal.id ? (
                        <div className="space-y-4">
                          <label className="block text-sm font-semibold text-text" htmlFor={`edit-goal-${goal.id}`}>
                            Practice name
                            <input
                              id={`edit-goal-${goal.id}`}
                              type="text"
                              value={editTitle}
                              onChange={(event) => setEditTitle(event.target.value)}
                              className="mt-2 h-11 w-full rounded-xl border border-[#F0D5E0] bg-white px-3 text-sm font-normal outline-none transition focus:border-accent focus:ring-2 focus:ring-[#F8BBD0]"
                            />
                          </label>
                          <fieldset>
                            <legend className="mb-2 text-sm font-medium text-text">Practice days</legend>
                            <div className="flex flex-wrap gap-2">
                              {WEEKDAYS.map((day) => (
                                <label
                                  key={day.value}
                                  className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-2 text-sm ${editDays.includes(day.value) ? 'border-accent bg-[#FCEAF1]' : 'border-[#E4AEC2] bg-white'}`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={editDays.includes(day.value)}
                                    onChange={() => toggleEditDay(day.value)}
                                    className="accent-accent"
                                  />
                                  {day.label}
                                </label>
                              ))}
                            </div>
                          </fieldset>
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingGoalId(null)}
                              className="inline-flex h-9 items-center gap-1 rounded-full px-3 text-sm font-medium text-[#7A6870] transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                            >
                              <X size={15} aria-hidden="true" />
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={!editTitle.trim() || editDays.length === 0}
                              onClick={() => saveEdit(goal.id)}
                              className="inline-flex h-9 items-center gap-1 rounded-full bg-accent px-4 text-sm font-medium text-white transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              <Check size={15} aria-hidden="true" />
                              Save changes
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-3">
                          <div className="min-w-0 flex-1">
                            <p className="break-words text-sm font-medium text-text">{goal.title}</p>
                            <p className="mt-1 text-xs text-[#8A4B66]">{scheduleLabel(goal)}</p>
                          </div>
                          <button
                            type="button"
                            aria-label={`Edit ${goal.title}`}
                            title="Edit practice"
                            onClick={() => startEditing(goal)}
                            className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full px-3 text-xs font-medium text-[#8A4B66] transition hover:bg-[#FCEAF1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                          >
                            <Pencil size={14} aria-hidden="true" />
                            Edit
                          </button>
                          <button
                            type="button"
                            aria-label={`Remove ${goal.title}`}
                            title="Remove practice"
                            onClick={() => removeGoal(goal.id)}
                            className="inline-flex h-9 shrink-0 items-center justify-center rounded-full px-3 text-xs font-medium text-[#8A4B66] transition hover:bg-[#FCEAF1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                          >
                            Remove
                          </button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </CardContent>
        </Card>
      </div>
    </main>
  )
}
