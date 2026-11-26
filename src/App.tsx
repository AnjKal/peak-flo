import { format, startOfMonth } from 'date-fns'
import { useState, type FocusEvent } from 'react'
import { LogOut, Settings, Utensils } from 'lucide-react'

import { AuthPage } from './components/AuthPage'
import { DailyCheckIn } from './components/DailyCheckIn'
import { DailyGoals } from './components/DailyGoals'
import { DaysSinceCounter } from './components/DaysSinceCounter'
import { ExercisePlanner } from './components/ExercisePlanner'
import { FoodJournal } from './components/FoodJournal'
import { MonthlyInsights } from './components/MonthlyInsights'
import { PeriodCalendar } from './components/PeriodCalendar'
import { RegularityDashboard } from './components/RegularityDashboard'
import { AuthProvider, useAuthContext } from './context/AuthContext'
import { LifestyleProvider } from './context/LifestyleContext'
import { PeriodProvider, usePeriodContext } from './context/PeriodContext'

type CalendarView = 'calendar' | 'dashboard' | 'goals' | 'exercise' | 'food'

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
        <DailyGoals onBack={() => setView('calendar')} />
      ) : view === 'exercise' ? (
        <ExercisePlanner onBack={() => setView('calendar')} />
      ) : view === 'food' ? (
        <FoodJournal onBack={() => setView('calendar')} />
      ) : (
        <main className="min-h-screen bg-background px-4 py-6 text-text sm:px-6 sm:py-10">
          <div className="mx-auto w-full max-w-[800px] space-y-6">
            <h1 className="text-center text-3xl font-semibold tracking-tight text-accent sm:text-4xl">
              Peak Flo
            </h1>
            <section className="flex items-center justify-between gap-4 rounded-3xl border border-[#F0D5E0] bg-white/90 px-5 py-4 text-[#5A5A5A] shadow-[0_18px_45px_rgba(183,92,131,0.08)] sm:px-6">
              <div>
                <p className="font-semibold text-text">Hi, {displayName(user?.username)}.</p>
                <p className="mt-1 text-sm">{affirmation}</p>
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
            </section>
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
      <nav className="fixed bottom-5 right-5 z-50 flex flex-col items-center gap-3" aria-label="Quick pages">
        <button
          type="button"
          onClick={() => setView(view === 'exercise' ? 'calendar' : 'exercise')}
          aria-label="Open exercise planner"
          title="Exercise planner"
          className="flex h-14 w-14 items-center justify-center rounded-full border-4 border-white bg-white text-2xl shadow-[0_10px_28px_rgba(216,27,96,0.18)] transition hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <span aria-hidden="true">🏃‍♀️</span>
        </button>
        <button
          type="button"
          onClick={() => setView(view === 'food' ? 'calendar' : 'food')}
          aria-label="Open food journal"
          title="Food journal"
          className="flex h-14 w-14 items-center justify-center rounded-full border-4 border-white bg-white text-accent shadow-[0_10px_28px_rgba(216,27,96,0.18)] transition hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <Utensils size={23} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="flex h-14 w-14 items-center justify-center rounded-full border-4 border-white bg-accent text-2xl shadow-[0_10px_28px_rgba(216,27,96,0.3)] transition hover:scale-105 hover:shadow-[0_14px_34px_rgba(216,27,96,0.35)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
          aria-label={view === 'goals' ? 'Return to calendar' : 'Open daily goals'}
          aria-pressed={view === 'goals'}
          title={view === 'goals' ? 'Return to calendar' : 'Open daily goals'}
          onClick={() => setView(view === 'goals' ? 'calendar' : 'goals')}
        >
          <span aria-hidden="true">🔥</span>
        </button>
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
