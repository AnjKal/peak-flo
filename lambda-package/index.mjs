import cors from 'cors'
import express from 'express'
import { randomUUID } from 'node:crypto'

import serverlessExpress from '@codegenie/serverless-express'
import { CognitoJwtVerifier } from 'aws-jwt-verify'

import { DynamoDBClient } from '@aws-sdk/client-dynamodb'
import {
  DeleteCommand,
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  TransactWriteCommand,
} from '@aws-sdk/lib-dynamodb'

import {
  CognitoIdentityProviderClient,
  ConfirmSignUpCommand,
  GlobalSignOutCommand,
  InitiateAuthCommand,
  SignUpCommand,
} from '@aws-sdk/client-cognito-identity-provider'


// ============================================================
// ENVIRONMENT VARIABLES
// ============================================================

const requiredEnv = [
  'AWS_REGION',
  'COGNITO_USER_POOL_ID',
  'COGNITO_USER_POOL_CLIENT_ID',
  'DYNAMODB_PERIOD_TABLE_NAME',
]

for (const key of requiredEnv) {
  if (!process.env[key]) {
    throw new Error(`Missing required server env var: ${key}`)
  }
}

const region = process.env.AWS_REGION
const userPoolId = process.env.COGNITO_USER_POOL_ID
const userPoolClientId = process.env.COGNITO_USER_POOL_CLIENT_ID
const tableName = process.env.DYNAMODB_PERIOD_TABLE_NAME

const corsOrigin =
  process.env.CORS_ORIGIN || 'http://localhost:5173'


// ============================================================
// AWS CLIENTS
// ============================================================

const baseClient = new DynamoDBClient({
  region,
})

const db = DynamoDBDocumentClient.from(baseClient)

const cognito = new CognitoIdentityProviderClient({
  region,
})


// ============================================================
// COGNITO JWT VERIFIER
// ============================================================

const accessTokenVerifier = CognitoJwtVerifier.create({
  userPoolId,
  tokenUse: 'access',
  clientId: userPoolClientId,
})


// ============================================================
// EXPRESS APP
// ============================================================

const app = express()

app.use(
  cors({
    origin: corsOrigin,
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization'],
  }),
)

app.use(express.json())


// ============================================================
// CONSTANTS
// ============================================================

const PROFILE_SORT_KEY = '__PROFILE__'


// ============================================================
// AUTHENTICATION
// ============================================================
// Auth now travels as a Bearer token in the Authorization header
// instead of a cookie. This avoids cross-site cookie restrictions
// since the frontend (Vercel) and API (API Gateway) live on
// different domains.

async function getCurrentUser(request) {
  const authHeader = request.headers?.authorization

  if (!authHeader || typeof authHeader !== 'string') {
    return null
  }

  const [scheme, token] = authHeader.split(' ')

  if (scheme !== 'Bearer' || !token) {
    return null
  }

  try {
    const payload = await accessTokenVerifier.verify(token)

    return {
      username: payload.username,
      userId: payload.sub,
      accessToken: token,
    }
  } catch {
    return null
  }
}


async function requireUser(request, response) {
  const user = await getCurrentUser(request)

  if (!user) {
    response.status(401).send('Not authenticated')
    return null
  }

  return user
}


// ============================================================
// VALIDATION HELPERS
// ============================================================

function isValidIntensity(value) {
  return (
    value === 'light' ||
    value === 'medium' ||
    value === 'heavy'
  )
}


function isValidDateKey(value) {
  return (
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(value)
  )
}


function getMonthKey(dateKey) {
  return dateKey.slice(0, 7)
}


// ============================================================
// PROFILE HELPERS
// ============================================================

function createEmptyProfile(userId) {
  const now = new Date().toISOString()

  return {
    userId,
    date: PROFILE_SORT_KEY,
    entriesByMonth: {},
    createdAt: now,
    updatedAt: now,
  }
}


function isProfileItem(item, userId) {
  return (
    item &&
    typeof item === 'object' &&
    item.userId === userId &&
    item.date === PROFILE_SORT_KEY &&
    item.entriesByMonth &&
    typeof item.entriesByMonth === 'object'
  )
}


function isLegacyEntryItem(item, userId) {
  return (
    item &&
    typeof item === 'object' &&
    item.userId === userId &&
    isValidDateKey(item.date) &&
    isValidIntensity(item.intensity)
  )
}


function setProfileEntry(profile, entry) {
  const now = new Date().toISOString()

  const monthKey = getMonthKey(entry.date)

  const monthRecord =
    profile.entriesByMonth[monthKey] ?? {}

  const existing = monthRecord[entry.date]

  monthRecord[entry.date] = {
    id: entry.id,
    intensity: entry.intensity,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  }

  profile.entriesByMonth[monthKey] = monthRecord

  profile.updatedAt = now

  return {
    userId: profile.userId,
    id: entry.id,
    date: entry.date,
    intensity: entry.intensity,
    createdAt:
      monthRecord[entry.date].createdAt,
    updatedAt:
      monthRecord[entry.date].updatedAt,
  }
}


function removeProfileEntry(profile, dateKey) {
  const monthKey = getMonthKey(dateKey)

  const monthRecord =
    profile.entriesByMonth[monthKey]

  if (
    !monthRecord ||
    !monthRecord[dateKey]
  ) {
    return
  }

  delete monthRecord[dateKey]

  if (Object.keys(monthRecord).length === 0) {
    delete profile.entriesByMonth[monthKey]
  } else {
    profile.entriesByMonth[monthKey] =
      monthRecord
  }

  profile.updatedAt =
    new Date().toISOString()
}


function flattenProfile(profile) {
  const entries = []

  for (
    const monthRecord of Object.values(
      profile.entriesByMonth,
    )
  ) {
    if (
      !monthRecord ||
      typeof monthRecord !== 'object'
    ) {
      continue
    }

    for (
      const [date, value] of Object.entries(
        monthRecord,
      )
    ) {
      if (
        !value ||
        typeof value !== 'object'
      ) {
        continue
      }

      if (
        !isValidDateKey(date) ||
        !isValidIntensity(value.intensity) ||
        typeof value.id !== 'string'
      ) {
        continue
      }

      entries.push({
        userId: profile.userId,
        id: value.id,
        date,
        intensity: value.intensity,
        createdAt:
          typeof value.createdAt === 'string'
            ? value.createdAt
            : profile.createdAt,
        updatedAt:
          typeof value.updatedAt === 'string'
            ? value.updatedAt
            : profile.updatedAt,
      })
    }
  }

  return entries.sort(
    (first, second) =>
      first.date.localeCompare(second.date),
  )
}


// ============================================================
// DYNAMODB
// ============================================================

async function writeProfile(profile) {
  await db.send(
    new PutCommand({
      TableName: tableName,
      Item: profile,
    }),
  )
}


async function loadProfile(userId) {
  const profileResult = await db.send(
    new GetCommand({
      TableName: tableName,

      Key: {
        userId,
        date: PROFILE_SORT_KEY,
      },
    }),
  )

  if (
    isProfileItem(
      profileResult.Item,
      userId,
    )
  ) {
    return profileResult.Item
  }

  // Handle old-format records
  const legacyResult = await db.send(
    new QueryCommand({
      TableName: tableName,

      KeyConditionExpression:
        'userId = :userId',

      ExpressionAttributeValues: {
        ':userId': userId,
      },
    }),
  )

  const legacyEntries =
    (legacyResult.Items ?? []).filter(
      (item) =>
        isLegacyEntryItem(item, userId),
    )

  const profile =
    createEmptyProfile(userId)

  for (const legacyEntry of legacyEntries) {
    setProfileEntry(profile, {
      id: legacyEntry.id,
      date: legacyEntry.date,
      intensity: legacyEntry.intensity,
    })
  }

  if (legacyEntries.length > 0) {
    await writeProfile(profile)
  }

  return profile
}


// ============================================================
// AUTH ROUTES
// ============================================================

app.post(
  '/api/auth/sign-up',
  async (request, response) => {
    try {
      const {
        username,
        email,
        password,
      } = request.body ?? {}

      if (
        typeof username !== 'string' ||
        typeof email !== 'string' ||
        typeof password !== 'string'
      ) {
        response
          .status(400)
          .send('Invalid sign-up payload')

        return
      }

      const result =
        await cognito.send(
          new SignUpCommand({
            ClientId:
              userPoolClientId,

            Username:
              username.trim(),

            Password: password,

            UserAttributes: [
              {
                Name: 'email',
                Value: email.trim(),
              },
              {
                Name: 'given_name',
                Value: username.trim(),
              },
            ],
          }),
        )

      response.json({
        requiresConfirmation:
          !result.UserConfirmed,
      })
    } catch (error) {
      response
        .status(400)
        .send(
          error instanceof Error
            ? error.message
            : 'Sign-up failed',
        )
    }
  },
)


app.post(
  '/api/auth/confirm-sign-up',
  async (request, response) => {
    try {
      const {
        username,
        confirmationCode,
      } = request.body ?? {}

      if (
        typeof username !== 'string' ||
        typeof confirmationCode !== 'string'
      ) {
        response
          .status(400)
          .send(
            'Invalid confirmation payload',
          )

        return
      }

      await cognito.send(
        new ConfirmSignUpCommand({
          ClientId:
            userPoolClientId,

          Username:
            username.trim(),

          ConfirmationCode:
            confirmationCode.trim(),
        }),
      )

      response.status(204).send()
    } catch (error) {
      response
        .status(400)
        .send(
          error instanceof Error
            ? error.message
            : 'Confirmation failed',
        )
    }
  },
)


app.post(
  '/api/auth/sign-in',
  async (request, response) => {
    try {
      const {
        username,
        password,
      } = request.body ?? {}

      if (
        typeof username !== 'string' ||
        typeof password !== 'string'
      ) {
        response
          .status(400)
          .send(
            'Invalid sign-in payload',
          )

        return
      }

      const result =
        await cognito.send(
          new InitiateAuthCommand({
            AuthFlow:
              'USER_PASSWORD_AUTH',

            ClientId:
              userPoolClientId,

            AuthParameters: {
              USERNAME:
                username.trim(),

              PASSWORD:
                password,
            },
          }),
        )

      if (result.ChallengeName) {
        response
          .status(400)
          .send(
            `Sign-in challenge required: ${result.ChallengeName}. Configure the user pool for username/password sign-in.`,
          )

        return
      }

      const authResult =
        result.AuthenticationResult

      if (!authResult?.AccessToken) {
        response
          .status(400)
          .send(
            'Cognito did not return an access token.',
          )

        return
      }

      // Token goes back in the JSON body. The frontend stores it
      // and attaches it as "Authorization: Bearer <token>" on every
      // subsequent request. No server-side session state is kept —
      // the token itself, verified via Cognito's public keys, is
      // the sole source of truth.
      response.json({
        username: username.trim(),
        userId: username.trim(),
        accessToken: authResult.AccessToken,
      })
    } catch (error) {
      response
        .status(401)
        .send(
          error instanceof Error
            ? error.message
            : 'Sign-in failed',
        )
    }
  },
)


app.get(
  '/api/auth/me',
  async (request, response) => {
    const user =
      await getCurrentUser(request)

    if (!user) {
      response
        .status(401)
        .send('Not authenticated')

      return
    }

    response.json({
      username:
        user.username,

      userId:
        user.userId,
    })
  },
)


app.post(
  '/api/auth/sign-out',
  async (request, response) => {
    const user =
      await getCurrentUser(request)

    if (!user) {
      response.status(204).send()
      return
    }

    try {
      await cognito.send(
        new GlobalSignOutCommand({
          AccessToken:
            user.accessToken,
        }),
      )
    } catch {
      // Even if Cognito sign-out fails, the frontend
      // will drop the stored token anyway.
    }

    response.status(204).send()
  },
)


// ============================================================
// PERIOD ENTRY ROUTES
// ============================================================

app.get(
  '/api/period-entries',
  async (request, response) => {
    const user =
      await requireUser(
        request,
        response,
      )

    if (!user) {
      return
    }

    try {
      const profile =
        await loadProfile(
          user.username,
        )

      response.json(
        flattenProfile(profile),
      )
    } catch (error) {
      response
        .status(500)
        .send(
          error instanceof Error
            ? error.message
            : 'Unable to load entries',
        )
    }
  },
)


app.put(
  '/api/period-entries',
  async (request, response) => {
    const user =
      await requireUser(
        request,
        response,
      )

    if (!user) {
      return
    }

    try {
      const {
        id,
        date,
        intensity,
      } = request.body ?? {}

      if (
        typeof id !== 'string' ||
        !isValidDateKey(date) ||
        !isValidIntensity(intensity)
      ) {
        response
          .status(400)
          .send(
            'Invalid period entry payload',
          )

        return
      }

      const profile =
        await loadProfile(
          user.username,
        )

      const savedEntry =
        setProfileEntry(
          profile,
          {
            id,
            date,
            intensity,
          },
        )

      await writeProfile(profile)

      response.json(savedEntry)
    } catch (error) {
      response
        .status(500)
        .send(
          error instanceof Error
            ? error.message
            : 'Unable to save entry',
        )
    }
  },
)


app.delete(
  '/api/period-entries/:date',
  async (request, response) => {
    const user =
      await requireUser(
        request,
        response,
      )

    if (!user) {
      return
    }

    try {
      const date =
        request.params.date

      if (!isValidDateKey(date)) {
        response
          .status(400)
          .send(
            'Invalid date key',
          )

        return
      }

      const profile =
        await loadProfile(
          user.username,
        )

      removeProfileEntry(
        profile,
        date,
      )

      await writeProfile(profile)

      response
        .status(204)
        .send()
    } catch (error) {
      response
        .status(500)
        .send(
          error instanceof Error
            ? error.message
            : 'Unable to delete entry',
        )
    }
  },
)


// ============================================================
// MONTHLY NOTES AND WELLNESS GOALS
// ============================================================

const MONTHLY_NOTE_PREFIX = 'NOTE#'
const GOALS_SORT_KEY = '__GOALS__'
const CHECK_IN_PREFIX = 'CHECKIN#'
const GOALS_HISTORY_PREFIX = 'GOAL_HISTORY#'
const EXERCISE_PREFIX = 'EXERCISE#'
const FOOD_PREFIX = 'FOOD#'
const WELLNESS_SCHEMA_VERSION = 2

async function queryRecordsByDatePrefix(userId, prefix) {
  const items = []
  let lastEvaluatedKey

  do {
    const result = await db.send(
      new QueryCommand({
        TableName: tableName,
        KeyConditionExpression: 'userId = :userId AND begins_with(#sortKey, :prefix)',
        ExpressionAttributeNames: { '#sortKey': 'date' },
        ExpressionAttributeValues: { ':userId': userId, ':prefix': prefix },
        ...(lastEvaluatedKey ? { ExclusiveStartKey: lastEvaluatedKey } : {}),
      }),
    )
    items.push(...(result.Items ?? []))
    lastEvaluatedKey = result.LastEvaluatedKey
  } while (lastEvaluatedKey)

  return items
}

function isValidMonthKey(value) {
  return typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
}

function isValidWellnessGoal(value) {
  return (
    value &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    typeof value.title === 'string' &&
    value.title.trim().length > 0 &&
    (Array.isArray(value.days)
      ? value.days.length > 0 && value.days.every((day) => Number.isInteger(day) && day >= 0 && day <= 6)
      : typeof value.completed === 'boolean')
  )
}

function normalizeWellnessGoal(goal) {
  return {
    id: goal.id,
    title: goal.title.trim(),
    days: Array.isArray(goal.days)
      ? [...new Set(goal.days)]
      : [0, 1, 2, 3, 4, 5, 6],
  }
}

app.get('/api/monthly-notes', async (request, response) => {
  const user = await requireUser(request, response)
  if (!user) {
    return
  }

  try {
    const result = await db.send(
      new QueryCommand({
        TableName: tableName,
        KeyConditionExpression: 'userId = :userId AND begins_with(#sortKey, :notePrefix)',
        ExpressionAttributeNames: {
          '#sortKey': 'date',
        },
        ExpressionAttributeValues: {
          ':userId': user.username,
          ':notePrefix': MONTHLY_NOTE_PREFIX,
        },
      }),
    )

    const notes = {}
    for (const item of result.Items ?? []) {
      const month = typeof item.date === 'string' ? item.date.slice(MONTHLY_NOTE_PREFIX.length) : ''
      if (isValidMonthKey(month) && typeof item.note === 'string') {
        notes[month] = item.note
      }
    }

    response.json(notes)
  } catch (error) {
    response.status(500).send(error instanceof Error ? error.message : 'Unable to load monthly notes')
  }
})

app.put('/api/monthly-notes/:month', async (request, response) => {
  const user = await requireUser(request, response)
  if (!user) {
    return
  }

  const { month } = request.params
  const { note } = request.body ?? {}
  if (!isValidMonthKey(month) || typeof note !== 'string') {
    response.status(400).send('Invalid monthly note payload')
    return
  }

  const key = {
    userId: user.username,
    date: `${MONTHLY_NOTE_PREFIX}${month}`,
  }

  try {
    await db.send(
      new PutCommand({
        TableName: tableName,
        Item: {
          ...key,
          // Keep an empty value as a tombstone so other devices do not
          // re-upload an older cached note after this month was cleared.
          note: note.trim() ? note : '',
          updatedAt: new Date().toISOString(),
        },
      }),
    )

    response.status(204).send()
  } catch (error) {
    response.status(500).send(error instanceof Error ? error.message : 'Unable to save monthly note')
  }
})

app.get('/api/wellness-goals', async (request, response) => {
  const user = await requireUser(request, response)
  if (!user) {
    return
  }

  try {
    const result = await db.send(
      new GetCommand({
        TableName: tableName,
        Key: {
          userId: user.username,
          date: GOALS_SORT_KEY,
        },
      }),
    )

    const item = result.Item
    const goals = Array.isArray(item?.goals)
      ? item.goals.filter(isValidWellnessGoal).map(normalizeWellnessGoal)
      : []
    response.json({
      initialized: Boolean(item),
      schemaVersion: Number(item?.schemaVersion) || (item ? 1 : 0),
      goals,
    })
  } catch (error) {
    response.status(500).send(error instanceof Error ? error.message : 'Unable to load wellness goals')
  }
})

app.put('/api/wellness-goals', async (request, response) => {
  const user = await requireUser(request, response)
  if (!user) {
    return
  }

  const { goals, effectiveFrom: requestedEffectiveFrom } = request.body ?? {}
  if (
    !Array.isArray(goals) ||
    !goals.every(isValidWellnessGoal) ||
    (requestedEffectiveFrom !== undefined && !isValidDateKey(requestedEffectiveFrom))
  ) {
    response.status(400).send('Invalid wellness goals payload')
    return
  }

  const normalizedGoals = goals.map(normalizeWellnessGoal)
  const now = new Date().toISOString()
  const effectiveFrom = requestedEffectiveFrom ?? now.slice(0, 10)

  try {
    await db.send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Put: {
              TableName: tableName,
              Item: {
                userId: user.username,
                date: GOALS_SORT_KEY,
                schemaVersion: WELLNESS_SCHEMA_VERSION,
                goals: normalizedGoals,
                updatedAt: now,
              },
            },
          },
          {
            Put: {
              TableName: tableName,
              Item: {
                userId: user.username,
                date: `${GOALS_HISTORY_PREFIX}${effectiveFrom}`,
                effectiveFrom,
                goals: normalizedGoals,
                updatedAt: now,
              },
            },
          },
        ],
      }),
    )

    response.status(204).send()
  } catch (error) {
    response.status(500).send(error instanceof Error ? error.message : 'Unable to save wellness goals')
  }
})

app.get('/api/wellness-goals/reports/:month', async (request, response) => {
  const user = await requireUser(request, response)
  if (!user) {
    return
  }

  const { month } = request.params
  if (!isValidMonthKey(month)) {
    response.status(400).send('Invalid wellness report month')
    return
  }

  try {
    const [goalsResult, checkInItems, historyItems] = await Promise.all([
      db.send(
        new GetCommand({
          TableName: tableName,
          Key: { userId: user.username, date: GOALS_SORT_KEY },
        }),
      ),
      queryRecordsByDatePrefix(user.username, `${CHECK_IN_PREFIX}${month}`),
      queryRecordsByDatePrefix(user.username, GOALS_HISTORY_PREFIX),
    ])

    const goals = Array.isArray(goalsResult.Item?.goals)
      ? goalsResult.Item.goals.filter(isValidWellnessGoal).map(normalizeWellnessGoal)
      : []
    const goalHistory = historyItems
      .filter(
        (item) =>
          typeof item.effectiveFrom === 'string' &&
          isValidDateKey(item.effectiveFrom) &&
          Array.isArray(item.goals) &&
          item.goals.every(isValidWellnessGoal),
      )
      .map((item) => ({
        effectiveFrom: item.effectiveFrom,
        goals: item.goals.map(normalizeWellnessGoal),
      }))
      .sort((first, second) => first.effectiveFrom.localeCompare(second.effectiveFrom))
    const checkIns = checkInItems
      .filter((item) => {
        const date = typeof item.date === 'string' ? item.date.slice(CHECK_IN_PREFIX.length) : ''
        return isValidDateKey(date) && date.startsWith(`${month}-`)
      })
      .map((item) => ({
        date: item.date.slice(CHECK_IN_PREFIX.length),
        checkedIn: item.checkedIn === true,
        completedGoalIds: Array.isArray(item.completedGoalIds)
          ? item.completedGoalIds.filter((id) => typeof id === 'string')
          : [],
      }))

    response.json({ month, goals, goalHistory, checkIns })
  } catch (error) {
    response.status(500).send(error instanceof Error ? error.message : 'Unable to load wellness report')
  }
})

app.get('/api/wellness-goals/check-ins/:date', async (request, response) => {
  const user = await requireUser(request, response)
  if (!user) {
    return
  }

  const { date } = request.params
  if (!isValidDateKey(date)) {
    response.status(400).send('Invalid check-in date')
    return
  }

  try {
    const result = await db.send(
      new GetCommand({
        TableName: tableName,
        Key: {
          userId: user.username,
          date: `${CHECK_IN_PREFIX}${date}`,
        },
      }),
    )

    const item = result.Item
    response.json({
      initialized: Boolean(item),
      checkedIn: item?.checkedIn === true,
      completedGoalIds: Array.isArray(item?.completedGoalIds)
        ? item.completedGoalIds.filter((id) => typeof id === 'string')
        : [],
    })
  } catch (error) {
    response.status(500).send(error instanceof Error ? error.message : 'Unable to load daily check-in')
  }
})

app.put('/api/wellness-goals/check-ins/:date', async (request, response) => {
  const user = await requireUser(request, response)
  if (!user) {
    return
  }

  const { date } = request.params
  const { completedGoalIds } = request.body ?? {}
  if (
    !isValidDateKey(date) ||
    !Array.isArray(completedGoalIds) ||
    !completedGoalIds.every((id) => typeof id === 'string')
  ) {
    response.status(400).send('Invalid daily check-in payload')
    return
  }

  try {
    await db.send(
      new PutCommand({
        TableName: tableName,
        Item: {
          userId: user.username,
          date: `${CHECK_IN_PREFIX}${date}`,
          checkedIn: true,
          completedGoalIds: [...new Set(completedGoalIds)],
          updatedAt: new Date().toISOString(),
        },
      }),
    )

    response.status(204).send()
  } catch (error) {
    response.status(500).send(error instanceof Error ? error.message : 'Unable to save daily check-in')
  }
})

app.get('/api/exercise-logs', async (request, response) => {
  const user = await requireUser(request, response)
  if (!user) {
    return
  }

  try {
    const items = await queryRecordsByDatePrefix(user.username, EXERCISE_PREFIX)
    response.json(items.map((item) => ({
      date: item.date.slice(EXERCISE_PREFIX.length),
      planned: typeof item.planned === 'string' ? item.planned : '',
      actual: typeof item.actual === 'string' ? item.actual : '',
    })))
  } catch (error) {
    response.status(500).send(error instanceof Error ? error.message : 'Unable to load exercise plans')
  }
})

app.put('/api/exercise-logs/:date', async (request, response) => {
  const user = await requireUser(request, response)
  if (!user) {
    return
  }

  const { date } = request.params
  const { planned, actual } = request.body ?? {}
  if (
    !isValidDateKey(date) ||
    typeof planned !== 'string' ||
    typeof actual !== 'string' ||
    (!planned.trim() && !actual.trim())
  ) {
    response.status(400).send('Invalid exercise plan payload')
    return
  }

  try {
    await db.send(new PutCommand({
      TableName: tableName,
      Item: {
        userId: user.username,
        date: `${EXERCISE_PREFIX}${date}`,
        planned: planned.trim(),
        actual: actual.trim(),
        updatedAt: new Date().toISOString(),
      },
    }))
    response.status(204).send()
  } catch (error) {
    response.status(500).send(error instanceof Error ? error.message : 'Unable to save exercise plan')
  }
})

app.delete('/api/exercise-logs/:date', async (request, response) => {
  const user = await requireUser(request, response)
  if (!user) {
    return
  }

  const { date } = request.params
  if (!isValidDateKey(date)) {
    response.status(400).send('Invalid exercise plan date')
    return
  }

  try {
    await db.send(new DeleteCommand({
      TableName: tableName,
      Key: { userId: user.username, date: `${EXERCISE_PREFIX}${date}` },
    }))
    response.status(204).send()
  } catch (error) {
    response.status(500).send(error instanceof Error ? error.message : 'Unable to delete exercise plan')
  }
})

app.get('/api/food-log', async (request, response) => {
  const user = await requireUser(request, response)
  if (!user) {
    return
  }

  try {
    const items = await queryRecordsByDatePrefix(user.username, FOOD_PREFIX)
    response.json(items.map((item) => ({
      date: item.date.slice(FOOD_PREFIX.length),
      note: typeof item.note === 'string' ? item.note : '',
    })))
  } catch (error) {
    response.status(500).send(error instanceof Error ? error.message : 'Unable to load food journal')
  }
})

app.put('/api/food-log/:date', async (request, response) => {
  const user = await requireUser(request, response)
  if (!user) {
    return
  }

  const { date } = request.params
  const { note } = request.body ?? {}
  if (!isValidDateKey(date) || typeof note !== 'string' || !note.trim()) {
    response.status(400).send('Invalid food journal payload')
    return
  }

  try {
    await db.send(new PutCommand({
      TableName: tableName,
      Item: {
        userId: user.username,
        date: `${FOOD_PREFIX}${date}`,
        note: note.trim(),
        updatedAt: new Date().toISOString(),
      },
    }))
    response.status(204).send()
  } catch (error) {
    response.status(500).send(error instanceof Error ? error.message : 'Unable to save food journal entry')
  }
})

app.delete('/api/food-log/:date', async (request, response) => {
  const user = await requireUser(request, response)
  if (!user) {
    return
  }

  const { date } = request.params
  if (!isValidDateKey(date)) {
    response.status(400).send('Invalid food journal date')
    return
  }

  try {
    await db.send(new DeleteCommand({
      TableName: tableName,
      Key: { userId: user.username, date: `${FOOD_PREFIX}${date}` },
    }))
    response.status(204).send()
  } catch (error) {
    response.status(500).send(error instanceof Error ? error.message : 'Unable to delete food journal entry')
  }
})

// ============================================================
// LAMBDA HANDLER
// ============================================================

export const handler =
  serverlessExpress({
    app,
  })

