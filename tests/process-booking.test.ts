import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  processBooking,
  type BookingLead,
  type ProcessBookingDeps,
  type ResendSendResult,
} from '../src/lib/process-booking'
import { redactEmailAddresses, sanitizeResendError } from '../src/lib/redact-log'

const lead: BookingLead = {
  name: 'Test Visitor',
  email: 'visitor@example.com',
  phone: '330-555-0100',
  propertyType: 'residential',
  service: 'house-wash',
  address: '123 Test St',
  message: 'Please quote',
}

function createFakes(options?: {
  apiKey?: string
  databaseConfigured?: boolean
  saveResult?: boolean
  send?: () => Promise<ResendSendResult>
}) {
  const saved: BookingLead[] = []
  const logs: { message: string; details?: Record<string, unknown> }[] = []

  const deps: ProcessBookingDeps = {
    getApiKey: () => options?.apiKey,
    sendBusinessEmail: async () => {
      if (options?.send) {
        return options.send()
      }
      return { data: { id: 'email_123' }, error: null }
    },
    saveLead: async (bookingLead) => {
      saved.push(bookingLead)
      return options?.saveResult ?? true
    },
    isDatabaseConfigured: () => options?.databaseConfigured ?? false,
    logError: (message, details) => {
      logs.push({ message, details })
    },
  }

  return { deps, saved, logs }
}

describe('processBooking', () => {
  it('returns success only after Resend accepts the business email', async () => {
    const { deps, saved } = createFakes({ apiKey: 're_test' })
    const result = await processBooking(lead, deps)

    assert.equal(result.status, 200)
    assert.equal('success' in result.body && result.body.success, true)
    assert.equal(saved.length, 0)
  })

  it('returns an error when Resend returns an error object', async () => {
    const { deps } = createFakes({
      apiKey: 're_test',
      send: async () => ({
        data: null,
        error: {
          name: 'validation_error',
          message: 'Invalid `to` field: owner@example.com',
          statusCode: 422,
        },
      }),
    })

    const result = await processBooking(lead, deps)
    assert.equal(result.status, 500)
    assert.equal('success' in result.body, false)
  })

  it('returns an error when Resend throws', async () => {
    const { deps } = createFakes({
      apiKey: 're_test',
      send: async () => {
        throw new Error('network down for visitor@example.com')
      },
    })

    const result = await processBooking(lead, deps)
    assert.equal(result.status, 500)
    assert.equal('success' in result.body, false)
  })

  it('returns an error when the API key is missing', async () => {
    const { deps, saved } = createFakes({ apiKey: undefined, databaseConfigured: false })
    const result = await processBooking(lead, deps)

    assert.equal(result.status, 500)
    assert.equal(saved.length, 0)
  })

  it('saves the lead when the API key is missing and a database is configured', async () => {
    const { deps, saved } = createFakes({ apiKey: undefined, databaseConfigured: true })
    const result = await processBooking(lead, deps)

    assert.equal(result.status, 500)
    assert.equal(saved.length, 1)
    assert.equal(saved[0]?.email, lead.email)
  })

  it('keeps the saved lead when Resend fails after a database is configured', async () => {
    const { deps, saved } = createFakes({
      apiKey: 're_test',
      databaseConfigured: true,
      send: async () => ({
        data: null,
        error: { name: 'application_error', message: 'send failed', statusCode: 500 },
      }),
    })

    const result = await processBooking(lead, deps)
    assert.equal(result.status, 500)
    assert.equal(saved.length, 1)
  })

  it('still returns success when the email sends but the database save fails', async () => {
    const { deps, logs } = createFakes({
      apiKey: 're_test',
      databaseConfigured: true,
      saveResult: false,
    })

    const result = await processBooking(lead, deps)
    assert.equal(result.status, 200)
    assert.equal('success' in result.body && result.body.success, true)
    assert.equal(
      logs.some((entry) => entry.message.includes('not saved')),
      true
    )
  })

  it('does not write email addresses into Resend failure logs', async () => {
    const { deps, logs } = createFakes({
      apiKey: 're_test',
      send: async () => ({
        data: null,
        error: {
          name: 'validation_error',
          message: 'Invalid recipient visitor@example.com',
          statusCode: 422,
        },
      }),
    })

    await processBooking(lead, deps)
    const serialized = JSON.stringify(logs)
    assert.equal(serialized.includes('visitor@example.com'), false)
    assert.equal(serialized.includes('validation_error'), true)
    assert.equal(serialized.includes('422'), true)
  })
})

describe('log redaction', () => {
  it('removes email addresses from messages', () => {
    assert.equal(
      redactEmailAddresses('Could not send to owner@site.com or visitor@example.com'),
      'Could not send to [redacted-email] or [redacted-email]'
    )
  })

  it('keeps error name and status code', () => {
    const sanitized = sanitizeResendError({
      name: 'invalid_from_address',
      message: 'from bookings@neptunepressurewashing.com is invalid',
      statusCode: 403,
    })
    assert.equal(sanitized.name, 'invalid_from_address')
    assert.equal(sanitized.statusCode, 403)
    assert.equal(sanitized.message.includes('@'), false)
  })
})
