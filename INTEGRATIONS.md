# Formworks integration setup

Use server runtime secrets. Company, employee and client accounts do not need external credentials for quotes, advance tracking, Operations assignments, payroll or calendar planning.

## Social publishing and reporting

In Content & delivery, select the client and expand Meta connection and sync for the workspace and client identifiers. Set META_GRAPH_VERSION to a supported version of your Meta app. Set SOCIAL_CLIENTS_JSON using this structure with your own identifiers and credentials:

```json
{"workspace-id":{"client-id":{"pageId":"facebook-page-id","instagramId":"professional-instagram-id","pageToken":"page-access-token","phoneId":"whatsapp-phone-number-id","waToken":"whatsapp-access-token","template":"approved_template_name","language":"en_US"}}}
```

Authorize access to the client’s Facebook Page and linked Instagram professional account, including media reading and publication permissions for the formats used. Configure a WhatsApp Business sender and an approved template with one text body parameter. Record the recipient's international phone number on their quotation and consent in Content & delivery.

Use Sync now to verify the connection. Match an existing post using its calendar hashtag or recorded permalink. Each run inspects the 50 latest media on each configured account. Scheduled Instagram images/reels and Facebook image posts need a public media URL. Facebook reels can be published in Meta and tracked by hashtag. Confirm the creative in the calendar, record client approval, then mark Scheduled. An uncertain send is held for provider review.

For unattended processing, configure a scheduler to POST to /api/social-jobs, for example every 15 minutes. Store a strong SOCIAL_JOB_SECRET on the server and send it as Authorization: Bearer <job secret>. Private Sites also require their service access credential in OAI-Sites-Authorization. Keep both in the scheduler's secret store. The job processes clients listed in SOCIAL_CLIENTS_JSON. Report intervals are calculated from their accepted quotation. A successful provider submission is logged as accepted; delivery to a handset is a separate step.

## Research, outreach and confirmed bookings

GOOGLE_PLACES_KEY enables business discovery with Places API (New). OPENAI_API_KEY enables the AI brief, keyword ideas, campaign planning and outreach drafts. OPENAI_MODEL is optional. Paid keyword exports can be added in the research screen. Imported numbers retain their context in the prompt. Live search volumes need a connection to the specific keyword provider.

RESEND_API_KEY and OUTREACH_FROM_EMAIL enable reviewed messages from a verified sending domain. BOOKING_URL is the optional booking page included in those invitations. Save an email address as the sales opportunity contact.

For confirmed bookings, configure the booking service or trusted email/calendar automation to forward confirmed events to POST /api/meeting-confirmation with Authorization: Bearer <MEETING_WEBHOOK_SECRET> and the private Site service header. Map the event to the corresponding CRM opportunity, passing workspace, opportunity, id (unique external booking ID) and start (ISO date/time including timezone). A duplicate event keeps the original notification. The notification appears on the sales owner's next workspace refresh.
