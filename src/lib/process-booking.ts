import type { BookingFormData } from '../types'
import { sanitizeResendError } from './redact-log'

export type BookingLead = Omit<BookingFormData, 'turnstileToken'>

export type ResendSendResult = {
  data: { id?: string } | null
  error: {
    name?: string
    message?: string
    statusCode?: number
    status?: number
  } | null
}

export type ProcessBookingDeps = {
  getApiKey: () => string | undefined
  sendBusinessEmail: (lead: BookingLead) => Promise<ResendSendResult>
  saveLead: (lead: BookingLead) => Promise<boolean>
  isDatabaseConfigured: () => boolean
  logError: (message: string, details?: Record<string, unknown>) => void
}

export type ProcessBookingResult = {
  status: number
  body: { success: true; message: string } | { error: string }
}

const SUCCESS_BODY = {
  success: true as const,
  message: 'Booking request received. We will contact you soon!',
}

/**
 * Save the quote when a database is configured, then send the business email.
 * Success is returned only after Resend accepts the business email.
 * A saved copy is kept if the email fails. A failed database save does not
 * hide a successful business email.
 */
export async function processBooking(
  lead: BookingLead,
  deps: ProcessBookingDeps
): Promise<ProcessBookingResult> {
  const persistLead = async () => {
    if (!deps.isDatabaseConfigured()) {
      return
    }
    try {
      const saved = await deps.saveLead(lead)
      if (!saved) {
        deps.logError('Booking lead was not saved to the database')
      }
    } catch {
      deps.logError('Booking lead database save threw an error')
    }
  }

  const apiKey = deps.getApiKey()
  if (!apiKey) {
    await persistLead()
    deps.logError('Quote email failed: RESEND_API_KEY is not configured')
    return {
      status: 500,
      body: { error: 'RESEND_API_KEY is not configured' },
    }
  }

  let sendResult: ResendSendResult
  try {
    sendResult = await deps.sendBusinessEmail(lead)
  } catch (error) {
    await persistLead()
    deps.logError('Quote email failed: Resend threw an error', sanitizeCaughtError(error))
    return {
      status: 500,
      body: { error: 'Failed to process booking request' },
    }
  }

  if (sendResult.error || !sendResult.data) {
    await persistLead()
    deps.logError(
      'Quote email failed: Resend returned an error',
      sanitizeResendError(sendResult.error)
    )
    return {
      status: 500,
      body: { error: 'Failed to process booking request' },
    }
  }

  await persistLead()
  return { status: 200, body: SUCCESS_BODY }
}

function sanitizeCaughtError(error: unknown) {
  if (error instanceof Error) {
    return sanitizeResendError({
      name: error.name,
      message: error.message,
      statusCode: (error as Error & { statusCode?: number }).statusCode,
    })
  }
  return sanitizeResendError(error)
}
