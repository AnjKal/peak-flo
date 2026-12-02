import { format, startOfMonth } from 'date-fns'
import { useState, type FocusEvent } from 'react'
import {
  BarChart3,
  CalendarDays,
  Dumbbell,
  LogOut,
  Settings,
  Sparkles,
  Target,
  Utensils,
} from 'lucide-react'

import { AuthPage } from './components/AuthPage'
import { DailyCheckIn } from './components/DailyCheckIn'
import { DailyGoals } from './components/DailyGoals'
import { DaysSinceCounter } from './components/DaysSinceCounter'
import { ExercisePlanner } from './components/ExercisePlanner'
import { FoodJournal } from './components/FoodJournal'
import { GoalMonthlyReport } from './components/GoalMonthlyReport'
import { MonthlyInsights } from './components/MonthlyInsights'
import { PeriodCalendar } from './components/PeriodCalendar'
import { RegularityDashboard } from './components/RegularityDashboard'
import { AuthProvider, useAuthContext } from './context/AuthContext'
import { LifestyleProvider } from './context/LifestyleContext'
import { PeriodProvider, usePeriodContext } from './context/PeriodContext'

type CalendarView = 'calendar' | 'dashboard' | 'goals' | 'goal-report' | 'exercise' | 'food'

const NAV_ITEMS = [
  { view: 'calendar', label: 'Today', icon: CalendarDays },
  { view: 'dashboard', label: 'Insights', icon: BarChart3 },
  { view: 'goals', label: 'Goals', icon: Target },
  { view: 'exercise', label: 'Movement', icon: Dumbbell },
  { view: 'food', label: 'Journal', icon: Utensils },
] as const

const AFFIRMATIONS = [
  'I do not tolerate anything below the standard I have set for myself.',
  'You are fire, sunshine, and a little bit of magic. You were never meant to be ordinary.',
  'Walk like a princess. Think like a queen. Move like a woman who knows her worth.',
  'I am not chasing anything. What belongs in my life knows how to find me.',
  'I have high standards because I know what I deserve.',
  'I am the prize. I am the privilege. I am the standard.',
  'I do not shrink to make anyone comfortable. My light is not up for negotiation.',
  'Soft heart. Sharp mind. Unshakable standards.',
  'I enter every room like I have every right to be there — because I do.',
  'I am a woman of elegance, ambition, grace, and quiet power.',
  'I do not beg for respect, attention, or love. I simply stop entertaining their absence.',
  'My presence is a gift, my time is precious, and my energy is sacred.',
  'I am not here to be chosen by everyone. I am here to become someone I deeply admire.',
  'I carry myself like the life I dream of is already becoming mine.',
  'I am sunshine with a backbone, beauty with ambition, and softness with standards.',
]

function displayName(username?: string) {
  const firstPart = username?.split('@')[0]?.replace(/[._+-]+/g, ' ').trim()
  if (!firstPart) {
    return 'there'
  }
  return firstPart.replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function CalendarPage() {
  const { user, signOut } = useAuthContext()
  const { isLoading, error } = usePeriodContext()
  const [view, setView] = useState<CalendarView>('calendar')
  const [visibleMonth, setVisibleMonth] = useState(() => startOfMonth(new Date()))
  const [accountMenuOpen, setAccountMenuOpen] = useState(false)
  const todayKey = format(new Date(), 'yyyyMMdd')
  const affirmation = AFFIRMATIONS[Number(todayKey) % AFFIRMATIONS.length]
  const todayLabel = format(new Date(), 'EEEE, MMMM d')

  const closeMenuOnBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setAccountMenuOpen(false)
    }
  }

  return (
    <>
      {view === 'dashboard' ? (
        <RegularityDashboard onBack={() => setView('calendar')} />
      ) : view === 'goals' ? (
        <DailyGoals onBack={() => setView('calendar')} onViewReport={() => setView('goal-report')} />
      ) : view === 'goal-report' ? (
        <GoalMonthlyReport onBack={() => setView('goals')} />
      ) : view === 'exercise' ? (
        <ExercisePlanner onBack={() => setView('calendar')} />
      ) : view === 'food' ? (
        <FoodJournal onBack={() => setView('calendar')} />
      ) : (
        <main className="min-h-screen bg-[radial-gradient(ellipse_at_top,_#FCEAF1_0%,_#FFF8FB_38%,_#FFF8FB_100%)] px-4 pb-32 pt-5 text-text sm:px-6 sm:pt-8">
          <div className="mx-auto w-full max-w-[800px] space-y-6">
            <header className="relative isolate overflow-hidden rounded-[2rem] border border-white/80 bg-gradient-to-br from-[#FCEAF1] via-white to-[#FFF4F8] px-5 py-6 shadow-[0_18px_45px_rgba(183,92,131,0.1)] sm:px-8 sm:py-7">
              <div aria-hidden="true" className="absolute -right-10 -top-14 -z-10 h-48 w-48 rounded-full bg-[#F8BBD0]/35 blur-2xl" />
              <div aria-hidden="true" className="absolute -bottom-20 right-28 -z-10 h-40 w-40 rounded-full bg-white/80 blur-2xl" />
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-2xl bg-accent text-white shadow-[0_8px_18px_rgba(216,27,96,0.2)]">
                      <Sparkles size={18} aria-hidden="true" />
                    </span>
                    <p className="text-sm font-bold tracking-wide text-accent">Peak Flo</p>
                  </div>
                  <p className="mt-5 text-xs font-semibold uppercase tracking-[0.18em] text-[#8A4B66]">{todayLabel}</p>
                  <h1 className="mt-1 text-2xl font-semibold tracking-tight text-text sm:text-3xl">
                    A little care goes a long way.
                  </h1>
                  <p className="mt-2 max-w-xl text-sm leading-6 text-[#6A5960]">
                    Hi, {displayName(user?.username)}. {affirmation}
                  </p>
                </div>
                <div className="relative shrink-0" onBlur={closeMenuOnBlur}>
                  <button
                    type="button"
                    aria-label="Account settings"
                    aria-expanded={accountMenuOpen}
                    title="Account settings"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E4AEC2] text-text transition hover:bg-[#FDEDF3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    onClick={() => setAccountMenuOpen((open) => !open)}
                  >
                    <Settings size={19} aria-hidden="true" />
                  </button>
                  {accountMenuOpen && (
                    <div className="absolute right-0 top-12 z-40 min-w-40 rounded-xl border border-[#F0D5E0] bg-white p-2 shadow-lg">
                      <button
                        type="button"
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-text hover:bg-[#FFF4F8]"
                        onClick={() => { setAccountMenuOpen(false); void signOut() }}
                      >
                        <LogOut size={16} aria-hidden="true" />
                        Sign out
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </header>
            {isLoading && (
              <section className="rounded-3xl border border-[#F0D5E0] bg-white/90 p-6 text-sm text-[#5A5A5A] shadow-[0_18px_45px_rgba(183,92,131,0.08)]">
                Loading saved data...
              </section>
            )}
            {error && (
              <section className="rounded-3xl border border-[#E4AEC2] bg-[#FFF8FB] p-4 text-sm text-[#8A4B66]">
                {error}
              </section>
            )}
            <DailyCheckIn onManageGoals={() => setView('goals')} />
            <div className="flex justify-end">
              <button
                type="button"
                className="inline-flex h-10 items-center justify-center rounded-full border border-[#E4AEC2] px-4 text-sm font-medium text-text transition hover:bg-[#FDEDF3]"
                onClick={() => setView('dashboard')}
              >
                View dashboard
              </button>
            </div>
            <PeriodCalendar month={visibleMonth} onMonthChange={setVisibleMonth} />
            <MonthlyInsights month={visibleMonth} />
            <DaysSinceCounter />
          </div>
        </main>
      )}
      <nav
        className="fixed inset-x-0 bottom-0 z-50 mx-auto w-full max-w-2xl px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
        aria-label="Main navigation"
      >
        <div className="grid grid-cols-5 rounded-2xl border border-[#F0D5E0] bg-white/95 p-1.5 shadow-[0_12px_36px_rgba(92,45,65,0.16)] backdrop-blur-md">
          {NAV_ITEMS.map(({ view: itemView, label, icon: Icon }) => {
            const isCurrent = view === itemView || (itemView === 'goals' && view === 'goal-report')
            return (
              <button
                key={itemView}
                type="button"
                onClick={() => setView(itemView)}
                aria-label={label}
                aria-current={isCurrent ? 'page' : undefined}
                className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-[10px] font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:text-xs ${
                  isCurrent
                    ? 'bg-[#FCEAF1] text-accent'
                    : 'text-[#7A6870] hover:bg-[#FFF4F8] hover:text-accent'
                }`}
              >
                <Icon size={19} strokeWidth={isCurrent ? 2.4 : 1.8} aria-hidden="true" />
                <span className="truncate">{label}</span>
              </button>
            )
          })}
        </div>
      </nav>
    </>
  )
}

function AppContent() {
  const { isConfigured, isLoading, isAuthenticated } = useAuthContext()

  if (isLoading) {
    return (
      <main className="min-h-screen bg-background px-4 py-10 text-text sm:px-6 sm:py-14">
        <section className="mx-auto w-full max-w-xl rounded-3xl border border-[#F0D5E0] bg-white/90 p-8 text-sm text-[#5A5A5A] shadow-[0_24px_55px_rgba(183,92,131,0.14)]">
          Loading authentication state...
        </section>
      </main>
    )
  }

  if (isConfigured && !isAuthenticated) {
    return <AuthPage />
  }

  return <CalendarPage />
}

function App() {
  return (
    <AuthProvider>
      <PeriodProvider>
        <LifestyleProvider>
          <AppContent />
        </LifestyleProvider>
      </PeriodProvider>
    </AuthProvider>
  )
}

export default App
