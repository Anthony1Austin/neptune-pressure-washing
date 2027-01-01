import { NextRequest, NextResponse } from 'next/server'
import type { BookingFormData } from '@/types'
import { insertBookingLead } from '@/lib/booking-db'
import { processBooking } from '@/lib/process-booking'
import { getRequestClientIp } from '@/lib/request-client-ip'
import { sendBusinessBookingEmail } from '@/lib/send-booking-email'
import { verifyTurnstileToken } from '@/lib/verify-turnstile'

export async function POST(request: NextRequest) {
  try {
    const data: BookingFormData = await request.json()

    const turnstileSecret = process.env.TURNSTILE_SECRET_KEY
    if (turnstileSecret) {
      const token = data.turnstileToken
      if (!token || typeof token !== 'string') {
        return NextResponse.json(
          { error: 'Verification required' },
          { status: 400 }
        )
      }
      const ip = getRequestClientIp(request)
      const ok = await verifyTurnstileToken(token, ip)
      if (!ok) {
        return NextResponse.json(
          { error: 'Verification failed' },
          { status: 400 }
        )
      }
    }

    const { turnstileToken: _t, ...lead } = data

    // Validate required fields
    if (
      !lead.name ||
      !lead.email ||
      !lead.phone ||
      !lead.propertyType ||
      !lead.service ||
      !lead.address
    ) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    const result = await processBooking(lead, {
      getApiKey: () => process.env.RESEND_API_KEY,
      sendBusinessEmail: (bookingLead) => {
        const apiKey = process.env.RESEND_API_KEY
        if (!apiKey) {
          return Promise.resolve({
            data: null,
            error: { name: 'missing_api_key', message: 'RESEND_API_KEY is not configured' },
          })
        }
        return sendBusinessBookingEmail(bookingLead, apiKey)
      },
      saveLead: insertBookingLead,
      isDatabaseConfigured: () => Boolean(process.env.DATABASE_URL),
      logError: (message, details) => {
        if (details) {
          console.error(message, details)
        } else {
          console.error(message)
        }
      },
    })

    return NextResponse.json(result.body, { status: result.status })
  } catch (error) {
    const name = error instanceof Error ? error.name : 'unknown_error'
    console.error('Booking request error:', { name })
    return NextResponse.json(
      { error: 'Failed to process booking request' },
      { status: 500 }
    )
  }
}
