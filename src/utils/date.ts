import { compareAsc, differenceInCalendarDays, format, parseISO } from 'date-fns'

import type { PeriodEntry } from '../types/period'

export const DATE_KEY_FORMAT = 'yyyy-MM-dd'

export function formatDateKey(date: Date): string {
  return format(date, DATE_KEY_FORMAT)
}

export function compareDateKeys(firstDate: string, secondDate: string): number {
  return compareAsc(parseISO(firstDate), parseISO(secondDate))
}

export function getLatestPeriodEpisode(entries: PeriodEntry[]): { startDate: string; endDate: string } | null {
  if (entries.length === 0) {
    return null
  }

  const sortedEntries = entries.slice().sort((first, second) => compareDateKeys(first.date, second.date))
  const endDate = sortedEntries[sortedEntries.length - 1].date
  let startDate = endDate

  for (let index = sortedEntries.length - 1; index > 0; index -= 1) {
    const currentDate = sortedEntries[index].date
    const previousDate = sortedEntries[index - 1].date
    if (differenceInCalendarDays(parseISO(currentDate), parseISO(previousDate)) !== 1) {
      break
    }
    startDate = previousDate
  }

  return { startDate, endDate }
}

export function getMostRecentPeriodStart(entries: PeriodEntry[]): PeriodEntry | null {
  const episode = getLatestPeriodEpisode(entries)
  return episode ? entries.find((entry) => entry.date === episode.startDate) ?? null : null
}

export function getDaysSinceMostRecentStart(entries: PeriodEntry[], today: Date = new Date()): number | null {
  const episode = getLatestPeriodEpisode(entries)
  if (!episode) {
    return null
  }

  return differenceInCalendarDays(today, parseISO(episode.startDate))
}
