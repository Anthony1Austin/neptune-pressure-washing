const EMAIL_PATTERN = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi

/** Strip email addresses from text that may be written to server logs. */
export function redactEmailAddresses(value: string): string {
  return value.replace(EMAIL_PATTERN, '[redacted-email]')
}

export function sanitizeResendError(error: unknown): {
  name: string
  statusCode: number | null
  message: string
} {
  if (!error || typeof error !== 'object') {
    return {
      name: 'unknown_error',
      statusCode: null,
      message: redactEmailAddresses(String(error ?? 'Unknown error')),
    }
  }

  const record = error as {
    name?: unknown
    message?: unknown
    statusCode?: unknown
    status?: unknown
  }

  const statusRaw = record.statusCode ?? record.status
  const statusCode =
    typeof statusRaw === 'number'
      ? statusRaw
      : typeof statusRaw === 'string' && statusRaw.trim() !== '' && !Number.isNaN(Number(statusRaw))
        ? Number(statusRaw)
        : null

  return {
    name: typeof record.name === 'string' && record.name ? record.name : 'unknown_error',
    statusCode,
    message: redactEmailAddresses(
      typeof record.message === 'string' ? record.message : 'No error message'
    ),
  }
}
