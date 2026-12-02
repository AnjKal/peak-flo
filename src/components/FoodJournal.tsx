import { format, parseISO } from 'date-fns'
import { useEffect, useState, type FormEvent } from 'react'

import { useLifestyleContext } from '../context/LifestyleContext'
import { formatDateKey } from '../utils/date'
import { Card, CardContent } from './ui/card'

export function FoodJournal({ onBack }: { onBack: () => void }) {
  const { foodLogs, saveFood, removeFood, isRemoteEnabled, isLoading, error } = useLifestyleContext()
  const [date, setDate] = useState(() => formatDateKey(new Date()))
  const [note, setNote] = useState('')

  useEffect(() => {
    setNote(foodLogs.find((log) => log.date === date)?.note ?? '')
  }, [date, foodLogs])

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!date || !note.trim()) {
      return
    }
    saveFood({ date, note: note.trim() })
  }

  const remove = (logDate: string) => {
    removeFood(logDate)
    if (logDate === date) {
      setNote('')
    }
  }

  return (
    <main className="min-h-screen bg-background px-4 pb-32 pt-6 text-text sm:px-6 sm:pt-10">
      <div className="mx-auto w-full max-w-[900px] space-y-6">
        <header className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium uppercase tracking-[0.2em] text-[#8A4B66]">Food reflection</p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight text-accent">Food journal</h1>
            <p className="mt-2 text-sm text-[#7A7A7A]">Make a note on days you felt you ate more sugar or junk food than you wanted.</p>
          </div>
          <button type="button" onClick={onBack} className="inline-flex h-10 shrink-0 items-center justify-center rounded-full border border-[#E4AEC2] px-4 text-sm font-medium hover:bg-[#FDEDF3]">
            Back to calendar
          </button>
        </header>

        <Card>
          <CardContent className="space-y-4 p-4 sm:p-6">
            {error && <p role="alert" className="rounded-xl border border-[#E4AEC2] bg-[#FFF8FB] p-3 text-sm text-[#8A4B66]">{error}</p>}
            <form className="grid gap-4 sm:grid-cols-[180px_minmax(0,1fr)_auto] sm:items-end" onSubmit={submit}>
              <label className="block text-sm font-semibold">
                Date
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(event) => setDate(event.target.value)}
                  className="mt-2 h-11 w-full rounded-xl border border-[#F0D5E0] bg-white px-3 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-[#F8BBD0]"
                />
              </label>
              <label className="block text-sm font-semibold">
                Note
                <input
                  type="text"
                  required
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="e.g. Had more sweets or takeout than planned"
                  className="mt-2 h-11 w-full rounded-xl border border-[#F0D5E0] bg-[#FFFBFD] px-3 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-[#F8BBD0]"
                />
              </label>
              <button type="submit" disabled={isLoading} className="inline-flex h-11 items-center justify-center rounded-full bg-accent px-5 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50">
                Add to journal
              </button>
            </form>
            <p className="text-xs text-[#7A7A7A]">{isRemoteEnabled ? 'Food journal entries sync to your account.' : 'Food journal entries save on this device.'}</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto rounded-2xl">
              <table className="w-full min-w-[620px] border-collapse text-left text-sm">
                <thead className="bg-[#FFF4F8] text-[#6A6A6A]">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">Date</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Day</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Food note</th>
                    <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {foodLogs.length === 0 ? (
                    <tr><td colSpan={4} className="px-4 py-8 text-center text-[#7A7A7A]">Your dated food notes will appear here.</td></tr>
                  ) : foodLogs.slice().reverse().map((log) => (
                    <tr key={log.date} className="border-t border-[#F0D5E0]">
                      <td className="whitespace-nowrap px-4 py-3">{format(parseISO(log.date), 'MMM d, yyyy')}</td>
                      <td className="whitespace-nowrap px-4 py-3">{format(parseISO(log.date), 'EEEE')}</td>
                      <td className="max-w-[420px] break-words px-4 py-3">{log.note}</td>
                      <td className="px-4 py-3 text-right">
                        <button type="button" onClick={() => { setDate(log.date); setNote(log.note) }} className="rounded-full px-3 py-2 text-xs font-medium text-[#8A4B66] hover:bg-[#FCEAF1]">Edit</button>
                        <button type="button" aria-label={`Delete food note for ${log.date}`} onClick={() => remove(log.date)} className="rounded-full px-3 py-2 text-xs font-medium text-[#8A4B66] hover:bg-[#FCEAF1]">Delete</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  )
}
