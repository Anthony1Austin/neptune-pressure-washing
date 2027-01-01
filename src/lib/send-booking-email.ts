import { Resend } from 'resend'
import type { BookingLead, ResendSendResult } from './process-booking'

export async function sendBusinessBookingEmail(
  lead: BookingLead,
  apiKey: string
): Promise<ResendSendResult> {
  const resend = new Resend(apiKey)
  const from = process.env.RESEND_FROM_EMAIL || 'onboarding@resend.dev'
  const to = process.env.RESEND_TO_EMAIL || 'neptunewashpros@gmail.com'

  const result = await resend.emails.send({
    from,
    to,
    subject: `New Booking Request: ${lead.service}`,
    html: `
        <h2>New Booking Request</h2>
        <p><strong>Name:</strong> ${lead.name}</p>
        <p><strong>Email:</strong> ${lead.email}</p>
        <p><strong>Phone:</strong> ${lead.phone}</p>
        <p><strong>Property type:</strong> ${lead.propertyType}</p>
        <p><strong>Service:</strong> ${lead.service}</p>
        <p><strong>Address:</strong> ${lead.address}</p>
        <p><strong>Preferred Date:</strong> ${lead.preferredDate || 'Not specified'}</p>
        <p><strong>Preferred Time:</strong> ${lead.preferredTime || 'Not specified'}</p>
        <p><strong>Message:</strong> ${lead.message || 'None'}</p>
      `,
  })

  return {
    data: result.data,
    error: result.error,
  }
}
