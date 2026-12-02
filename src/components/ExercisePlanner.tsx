import { format, parseISO } from 'date-fns'
import { useEffect, useState, type FormEvent } from 'react'

import { useLifestyleContext } from '../context/LifestyleContext'
import { formatDateKey } from '../utils/date'
import { Card, CardContent } from './ui/card'

export function ExercisePlanner({ onBack }: { onBack: () => void }) {
  const { exerciseLogs, saveExercise, removeExercise, isRemoteEnabled, isLoading, error } = useLifestyleContext()
  const [date, setDate] = useState(() => formatDateKey(new Date()))
  const [planned, setPlanned] = useState('')
  const [actual, setActual] = useState('')

  useEffect(() => {
    const existing = exerciseLogs.find((log) => log.date === date)
    setPlanned(existing?.planned ?? '')
    setActual(existing?.actual ?? '')
  }, [date, exerciseLogs])

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!date || (!planned.trim() && !actual.trim())) {
      return
    }
    saveExercise({ date, planned: planned.trim(), actual: actual.trim() })
  }

  const clearLog = (logDate: string) => {
    removeExercise(logDate)
    if (logDate === date) {
      setPlanned('')
      setActual('')
    }
  }

  return (
    <main className="min-h-screen bg-background px-4 pb-32 pt-6 text-text sm:px-6 sm:pt-10">
      <div className="mx-auto w-full max-w-[900px] space-y-6">
        <header className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium uppercase tracking-[0.2em] text-[#8A4B66]">Movement</p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight text-accent">Exercise planner</h1>
            <p className="mt-2 text-sm text-[#7A7A7A]">Plan a future workout, then record what you actually did.</p>
          </div>
          <button type="button" onClick={onBack} className="inline-flex h-10 shrink-0 items-center justify-center rounded-full border border-[#E4AEC2] px-4 text-sm font-medium hover:bg-[#FDEDF3]">
            Back to calendar
          </button>
        </header>

        <Card>
          <CardContent className="space-y-5 p-4 sm:p-6">
            {error && <p role="alert" className="rounded-xl border border-[#E4AEC2] bg-[#FFF8FB] p-3 text-sm text-[#8A4B66]">{error}</p>}
            <form className="space-y-4" onSubmit={submit}>
              <label className="block text-sm font-semibold" htmlFor="exercise-date">Date</label>
              <input
                id="exercise-date"
                type="date"
                required
                value={date}
                onChange={(event) => setDate(event.target.value)}
                className="h-11 rounded-xl border border-[#F0D5E0] bg-white px-3 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-[#F8BBD0]"
              />
              <label className="block text-sm font-semibold" htmlFor="exercise-planned">What are you planning to do?</label>
              <textarea
                id="exercise-planned"
                value={planned}
                onChange={(event) => setPlanned(event.target.value)}
                placeholder="e.g. 30-minute walk, yoga, strength training"
                rows={3}
                className="w-full rounded-xl border border-[#F0D5E0] bg-[#FFFBFD] px-3 py-3 text-sm leading-6 outline-none focus:border-accent focus:ring-2 focus:ring-[#F8BBD0]"
              />
              <label className="block text-sm font-semibold" htmlFor="exercise-actual">What did you actually do?</label>
              <textarea
                id="exercise-actual"
                value={actual}
                onChange={(event) => setActual(event.target.value)}
                placeholder="Fill this in on or after the day, especially if plans changed."
                rows={3}
                className="w-full rounded-xl border border-[#F0D5E0] bg-[#FFFBFD] px-3 py-3 text-sm leading-6 outline-none focus:border-accent focus:ring-2 focus:ring-[#F8BBD0]"
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[#7A7A7A]">{isRemoteEnabled ? 'Exercise plans sync to your account.' : 'Exercise plans save on this device.'}</p>
                <button type="submit" disabled={isLoading} className="inline-flex h-10 items-center justify-center rounded-full bg-accent px-5 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50">
                  Save exercise plan
                </button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-4 p-4 sm:p-6">
            <h2 className="text-lg font-semibold">Planned and completed</h2>
            {exerciseLogs.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[#E4AEC2] px-4 py-6 text-center text-sm text-[#7A7A7A]">Your exercise plans will appear here.</p>
            ) : (
              <ul className="space-y-3">
                {exerciseLogs.slice().reverse().map((log) => (
                  <li key={log.date} className="rounded-2xl border border-[#F0D5E0] bg-[#FFFBFD] p-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0 space-y-2">
                        <h3 className="font-semibold text-text">{format(parseISO(log.date), 'EEEE, MMMM d, yyyy')}</h3>
                        <p className="break-words text-sm"><span className="font-medium">Planned:</span> {log.planned || 'Not specified'}</p>
                        <p className="break-words text-sm text-[#6A6A6A]"><span className="font-medium">Actually did:</span> {log.actual || 'Not recorded yet'}</p>
                      </div>
                      <button type="button" onClick={() => { setDate(log.date); setPlanned(log.planned); setActual(log.actual) }} className="rounded-full px-3 py-2 text-xs font-medium text-[#8A4B66] hover:bg-[#FCEAF1]">Edit</button>
                      <button type="button" aria-label={`Delete exercise plan for ${log.date}`} onClick={() => clearLog(log.date)} className="rounded-full px-3 py-2 text-xs font-medium text-[#8A4B66] hover:bg-[#FCEAF1]">Delete</button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  )
}
