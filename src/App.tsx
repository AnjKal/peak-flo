import { useState } from 'react'

import { AuthPage } from './components/AuthPage'
import { DailyCheckIn } from './components/DailyCheckIn'
import { DailyGoals } from './components/DailyGoals'
import { DaysSinceCounter } from './components/DaysSinceCounter'
import { MonthlyInsights } from './components/MonthlyInsights'
import { PeriodCalendar } from './components/PeriodCalendar'
import { RegularityDashboard } from './components/RegularityDashboard'
import { AuthProvider, useAuthContext } from './context/AuthContext'
import { PeriodProvider, usePeriodContext } from './context/PeriodContext'

type CalendarView = 'calendar' | 'dashboard' | 'goals'

function CalendarPage() {
  const { user, signOut } = useAuthContext()
  const { isLoading, error, isRemoteEnabled } = usePeriodContext()
  const [view, setView] = useState<CalendarView>('calendar')

  return (
    <>
      {view === 'dashboard' ? (
        <RegularityDashboard onBack={() => setView('calendar')} />
      ) : view === 'goals' ? (
        <DailyGoals onBack={() => setView('calendar')} />
      ) : (
        <main className="min-h-screen bg-background px-4 py-6 text-text sm:px-6 sm:py-10">
          <div className="mx-auto w-full max-w-[800px] space-y-6">
            <h1 className="text-center text-3xl font-semibold tracking-tight text-accent sm:text-4xl">
              Peak Flo
            </h1>
            <section className="mx-auto flex w-full max-w-[800px] items-center justify-between gap-4 rounded-3xl border border-[#F0D5E0] bg-white/90 px-6 py-4 text-sm text-[#5A5A5A] shadow-[0_18px_45px_rgba(183,92,131,0.08)]">
              <div>
                <p className="font-semibold text-text">Signed in</p>
                <p>{user?.username ?? user?.userId ?? 'Cognito user'}</p>
              </div>
              <button
                type="button"
                className="inline-flex h-10 items-center justify-center rounded-full border border-[#E4AEC2] px-4 text-sm font-medium text-text transition hover:bg-[#FDEDF3]"
                onClick={signOut}
              >
                Sign out
              </button>
            </section>
            {isLoading && (
              <section className="rounded-3xl border border-[#F0D5E0] bg-white/90 p-6 text-sm text-[#5A5A5A] shadow-[0_18px_45px_rgba(183,92,131,0.08)]">
                Loading saved cycle data...
              </section>
            )}
            {error && (
              <section className="rounded-3xl border border-[#E4AEC2] bg-[#FFF8FB] p-4 text-sm text-[#8A4B66]">
                {error}
              </section>
            )}
            {isRemoteEnabled && (
              <p className="text-center text-xs uppercase tracking-[0.2em] text-[#8A4B66]">
                Synced with DynamoDB
              </p>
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
            <PeriodCalendar />
            <MonthlyInsights />
            <DaysSinceCounter />
          </div>
        </main>
      )}
      <button
        type="button"
        className="fixed bottom-5 right-5 z-50 flex h-14 w-14 items-center justify-center rounded-full border-4 border-white bg-accent text-2xl shadow-[0_10px_28px_rgba(216,27,96,0.3)] transition hover:scale-105 hover:shadow-[0_14px_34px_rgba(216,27,96,0.35)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
        aria-label={view === 'goals' ? 'Return to calendar' : 'Open daily goals'}
        aria-pressed={view === 'goals'}
        title={view === 'goals' ? 'Return to calendar' : 'Open daily goals'}
        onClick={() => setView(view === 'goals' ? 'calendar' : 'goals')}
      >
        <span aria-hidden="true">🔥</span>
      </button>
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
        <AppContent />
      </PeriodProvider>
    </AuthProvider>
  )
}

export default App
