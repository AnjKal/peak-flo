import { format, getDaysInMonth } from 'date-fns'

import { usePeriodContext } from '../context/PeriodContext'
import type { BleedingIntensity } from '../types/period'
import { Card, CardContent } from './ui/card'

const intensityColors: Record<BleedingIntensity, string> = {
  light: '#F8BBD0',
  medium: '#EC407A',
  heavy: '#C2185B',
}

const intensityLevel: Record<BleedingIntensity, number> = { light: 1, medium: 2, heavy: 3 }
const intensities: BleedingIntensity[] = ['light', 'medium', 'heavy']
const chartWidth = 720
const chartHeight = 250
const plot = { left: 44, right: 12, top: 18, bottom: 42 }

export function MonthlyInsights({ month }: { month: Date }) {
  const { entries } = usePeriodContext()
  const monthKey = format(month, 'yyyy-MM')
  const dayCount = getDaysInMonth(month)
  const monthEntries = entries.filter((entry) => entry.date.startsWith(monthKey))
  const intensityByDay = new Map(monthEntries.map((entry) => [Number(entry.date.slice(-2)), entry.intensity]))
  const plotWidth = chartWidth - plot.left - plot.right
  const plotHeight = chartHeight - plot.top - plot.bottom
  const baseline = plot.top + plotHeight
  const points = Array.from({ length: dayCount }, (_, index) => {
    const day = index + 1
    const intensity = intensityByDay.get(day)
    const level = intensity ? intensityLevel[intensity] : 0
    return {
      day,
      intensity,
      x: plot.left + (dayCount === 1 ? 0 : (index / (dayCount - 1)) * plotWidth),
      y: plot.top + ((3 - level) / 3) * plotHeight,
    }
  })

  const linePath = points.reduce((path, point, index) => {
    if (index === 0) {
      return `M ${point.x} ${point.y}`
    }
    const previous = points[index - 1]
    const controlX = (previous.x + point.x) / 2
    const controlY = (previous.y + point.y) / 2
    return `${path} Q ${controlX} ${controlY} ${point.x} ${point.y}`
  }, '')
  const areaPath = `${linePath} L ${points[points.length - 1].x} ${baseline} L ${points[0].x} ${baseline} Z`
  const xLabels = [...new Set([1, 5, 10, 15, 20, 25, dayCount])].filter((day) => day <= dayCount)
  const loggedDays = monthEntries.length

  return (
    <Card>
      <CardContent className="space-y-4 p-4 sm:p-6">
        <div>
          <h2 className="text-xl font-semibold text-text">Monthly intensity · {format(month, 'MMMM yyyy')}</h2>
          <p className="mt-1 text-sm text-[#7A7A7A]">
            {loggedDays} logged period day{loggedDays === 1 ? '' : 's'} in the month shown on the calendar.
          </p>
        </div>
        <div className="flex flex-wrap gap-4 text-xs text-[#6A6A6A]" aria-label="Intensity legend">
          {intensities.map((intensity) => (
            <span key={intensity} className="inline-flex items-center gap-2 capitalize">
              <span className="h-3 w-3 rounded-full" style={{ backgroundColor: intensityColors[intensity] }} />
              {intensity}
            </span>
          ))}
        </div>
        <div className="w-full overflow-x-auto">
          <svg
            role="img"
            aria-label={`${format(month, 'MMMM yyyy')} bleeding intensity curve with ${loggedDays} logged days`}
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            className="h-auto min-w-[560px] w-full"
          >
            {[0, 1, 2, 3].map((level) => {
              const y = plot.top + ((3 - level) / 3) * plotHeight
              return (
                <g key={level}>
                  <line x1={plot.left} x2={chartWidth - plot.right} y1={y} y2={y} stroke="#F0D5E0" strokeDasharray={level === 0 ? undefined : '4 5'} />
                  <text x={plot.left - 8} y={y + 4} textAnchor="end" fontSize="10" fill="#8A4B66">
                    {['None', 'Light', 'Medium', 'Heavy'][level]}
                  </text>
                </g>
              )
            })}
            {loggedDays > 0 && <path d={areaPath} fill="#F8BBD0" fillOpacity="0.25" />}
            <path d={linePath} fill="none" stroke="#C2185B" strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" />
            {points.filter((point) => point.intensity).map((point) => (
              <circle key={point.day} cx={point.x} cy={point.y} r="4" fill={intensityColors[point.intensity!]} stroke="white" strokeWidth="2">
                <title>{`${format(month, 'MMMM')} ${point.day}: ${point.intensity} intensity`}</title>
              </circle>
            ))}
            {xLabels.map((day) => {
              const x = plot.left + ((day - 1) / Math.max(dayCount - 1, 1)) * plotWidth
              return <text key={day} x={x} y={chartHeight - 12} textAnchor="middle" fontSize="10" fill="#6A6A6A">{day}</text>
            })}
          </svg>
        </div>
        {loggedDays === 0 && <p className="text-center text-sm text-[#7A7A7A]">No period intensity logged for this month yet.</p>}
      </CardContent>
    </Card>
  )
}
