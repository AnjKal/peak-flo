export interface WellnessGoal {
  id: string
  title: string
  /** Days of the week when this goal appears. Sunday is 0, Saturday is 6. */
  days: number[]
}

export interface WellnessCheckIn {
  initialized: boolean
  checkedIn: boolean
  completedGoalIds: string[]
}

export interface WellnessGoalsResponse {
  initialized: boolean
  schemaVersion: number
  goals: WellnessGoal[]
}

export interface WellnessGoalScheduleSnapshot {
  effectiveFrom: string
  goals: WellnessGoal[]
}

export interface WellnessCheckInRecord {
  date: string
  checkedIn: boolean
  completedGoalIds: string[]
}

export interface WellnessMonthlyReportData {
  month: string
  goals: WellnessGoal[]
  goalHistory: WellnessGoalScheduleSnapshot[]
  checkIns: WellnessCheckInRecord[]
}
