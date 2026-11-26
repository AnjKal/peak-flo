import { format, startOfMonth } from 'date-fns'
import { useMemo, useState } from 'react'
import type { DayButtonProps } from 'react-day-picker'
import { DayPicker } from 'react-day-picker'
import 'react-day-picker/style.css'

import { usePeriodContext } from '../context/PeriodContext'
import type { BleedingIntensity } from '../types/period'
import { formatDateKey } from '../utils/date'
import { BleedingSelector } from './BleedingSelector'
import { Card, CardContent } from './ui/card'

const starColorByIntensity: Record<BleedingIntensity, string> = {
  light: '#F8BBD0',
  medium: '#EC407A',
  heavy: '#C2185B',
}

export function PeriodCalendar({ month, onMonthChange }: { month: Date; onMonthChange: (month: Date) => void }) {
  const { entries, monthlyNotes, updateMonthlyNote, syncMonthlyNote, isRemoteEnabled, error, upsertEntry, removeEntry } =
    usePeriodContext()
  const [selectedDate, setSelectedDate] = useState<Date | null>(null)
  const [isSelectorOpen, setIsSelectorOpen] = useState(false)

  const visibleMonth = month

  const entryByDate = useMemo(() => new Map(entries.map((entry) => [entry.date, entry])), [entries])

  const openSelector = (date: Date) => {
    onMonthChange(startOfMonth(date))
    setSelectedDate(date)
    setIsSelectorOpen(true)
  }

  const selectedDateKey = selectedDate ? formatDateKey(selectedDate) : null
  const selectedEntry = selectedDateKey ? entryByDate.get(selectedDateKey) : undefined
  const visibleMonthKey = format(visibleMonth, 'yyyy-MM')
  const noteLabel = `Notes for ${format(visibleMonth, 'MMMM yyyy')}`

  const CustomDayButton = (props: DayButtonProps) => {
    const dayKey = formatDateKey(props.day.date)
    const entry = entryByDate.get(dayKey)

    return (
      <button
        {...props}
        className={`h-11 w-11 rounded-xl p-0 font-medium text-text transition hover:bg-[#FCE4EC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 ${props.className ?? ''}`}
        aria-label={entry ? `${dayKey} period intensity ${entry.intensity}` : `${dayKey} no period marker`}
        onDoubleClick={(event) => {
          props.onDoubleClick?.(event)
          openSelector(props.day.date)
        }}
      >
        <span className="flex items-center justify-center gap-1">
          <span>{props.day.date.getDate()}</span>
          {entry && (
            <span aria-hidden="true" style={{ color: starColorByIntensity[entry.intensity] }}>
              ★
            </span>
          )}
        </span>
      </button>
    )
  }

  return (
    <>
      <Card>
        <CardContent className="p-4 sm:p-6">
          <div className="grid gap-6 md:grid-cols-[minmax(0,1.2fr)_minmax(220px,0.8fr)] md:items-start">
            <div className="min-w-0">
              <DayPicker
                mode="single"
                month={visibleMonth}
                onMonthChange={onMonthChange}
                captionLayout="label"
                showOutsideDays
                onDayClick={(day) => openSelector(day)}
                className="mx-auto w-full"
                classNames={{
                  months: 'relative flex w-full flex-col items-center',
                  month: 'space-y-4 w-full',
                  nav: 'absolute inset-x-0 top-0 z-10 flex h-8 items-center justify-between',
                  month_caption: 'relative flex items-center justify-center py-1.5 text-lg font-semibold text-text',
                  month_grid: 'w-full border-collapse',
                  weekdays: 'grid grid-cols-7',
                  week: 'mt-2 grid grid-cols-7',
                  weekday: 'h-10 text-center text-sm font-medium text-[#7A7A7A]',
                  day: 'flex h-12 items-center justify-center p-0',
                  outside: 'text-[#BCBCBC]',
                  selected: 'bg-transparent',
                  today: 'rounded-xl border border-accent',
                }}
                components={{
                  DayButton: CustomDayButton,
                }}
              />
            </div>

            <aside className="rounded-2xl border border-[#F0D5E0] bg-[#FFFBFD] p-4 sm:p-5">
              <div className="mb-4">
                <h2 className="text-lg font-semibold text-text">{noteLabel}</h2>
                <p className="mt-1 text-sm text-[#7A7A7A]">
                  Keep notes for this month alongside your calendar.
                </p>
              </div>
              <label className="block">
                <span className="sr-only">{noteLabel}</span>
                <textarea
                  value={monthlyNotes[visibleMonthKey] ?? ''}
                  onChange={(event) => updateMonthlyNote(visibleMonthKey, event.target.value)}
                  onBlur={(event) => syncMonthlyNote(visibleMonthKey, event.currentTarget.value)}
                  placeholder="Write anything you want to remember..."
                  rows={10}
                  className="w-full resize-y rounded-xl border border-[#F0D5E0] bg-white px-3 py-3 text-sm leading-6 text-text outline-none transition placeholder:text-[#B5A0A9] focus:border-accent focus:ring-2 focus:ring-[#F8BBD0]"
                />
              </label>
              <p className="mt-2 text-xs text-[#8A4B66]">
                {isRemoteEnabled ? 'Notes sync to your account when you finish editing.' : 'Notes save on this device.'}
              </p>
              {error && <p role="alert" className="mt-2 text-xs text-[#9C254D]">{error}</p>}
            </aside>
          </div>
        </CardContent>
      </Card>

      <BleedingSelector
        open={isSelectorOpen}
        date={selectedDateKey}
        currentIntensity={selectedEntry?.intensity}
        onOpenChange={setIsSelectorOpen}
        onSelect={(intensity) => {
          if (!selectedDate) {
            return
          }

          upsertEntry(selectedDate, intensity)
          setIsSelectorOpen(false)
        }}
        onRemove={() => {
          if (!selectedDate) {
            return
          }

          removeEntry(selectedDate)
          setIsSelectorOpen(false)
        }}
      />
    </>
  )
}


