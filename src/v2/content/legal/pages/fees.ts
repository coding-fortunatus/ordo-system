// Written by ../build.mjs from ../fees.md. Change that file, not this one.
import type { LegalPage } from "../index";

export default {
  "title": "Fees, billing, renewal and refunds",
  "version": "1.0",
  "status": "Draft, awaiting sign-off",
  "effective": "[Effective date]",
  "headings": [
    {
      "id": "1-what-this-policy-covers",
      "text": "1. What this policy covers"
    },
    {
      "id": "2-plans",
      "text": "2. Plans"
    },
    {
      "id": "3-what-the-fee-is-based-on",
      "text": "3. What the fee is based on"
    },
    {
      "id": "4-currency-taxes-and-withholding",
      "text": "4. Currency, taxes and withholding"
    },
    {
      "id": "5-invoices-and-payment",
      "text": "5. Invoices and payment"
    },
    {
      "id": "6-student-and-staff-limits",
      "text": "6. Student and staff limits"
    },
    {
      "id": "7-changing-plan-during-a-term",
      "text": "7. Changing plan during a term"
    },
    {
      "id": "8-renewal",
      "text": "8. Renewal"
    },
    {
      "id": "9-late-payment-and-suspension",
      "text": "9. Late payment and suspension"
    },
    {
      "id": "10-cancelling",
      "text": "10. Cancelling"
    },
    {
      "id": "11-refunds",
      "text": "11. Refunds"
    },
    {
      "id": "12-pilots-and-trials",
      "text": "12. Pilots and trials"
    },
    {
      "id": "13-onboarding-and-optional-services",
      "text": "13. Onboarding and optional services"
    },
    {
      "id": "14-records-and-contact",
      "text": "14. Records and contact"
    }
  ],
  "html": "<h2 id=\"1-what-this-policy-covers\">1. What this policy covers</h2>\n<p>This policy explains how Ordo charges for the platform, when a school is invoiced, what happens when a plan limit is reached, how a subscription renews or ends, and when a refund is due. The signed Order Form sets the amounts, dates and plan for each school. If it differs from this policy, the Order Form applies.</p>\n<h2 id=\"2-plans\">2. Plans</h2>\n<p>Ordo is offered on three plans, Starter, Standard and Enterprise. Each plan sets which features are switched on and the maximum number of students and active staff accounts. The Order Form lists the plan, the enabled features and the limits. The pricing page shows what each plan includes. A feature that is not included in a school&#39;s plan is hidden in the application and is refused by the server if called directly.</p>\n<h2 id=\"3-what-the-fee-is-based-on\">3. What the fee is based on</h2>\n<p>The fee for a subscription is based on <mark>[the academic session, the semester, or the number of examination days: to decide]</mark>. The Order Form states the basis, the period it covers, the student band, and the fee. <mark>[Where a school pays per examination day, the Order Form states the days booked, and how an extra day is charged.]</mark></p>\n<h2 id=\"4-currency-taxes-and-withholding\">4. Currency, taxes and withholding</h2>\n<ol>\n<li>Fees are stated and invoiced in <mark>[Nigerian naira]</mark>. <mark>[State any rule for fees quoted in another currency, including the exchange rate used and the date it is fixed.]</mark></li>\n<li>Fees exclude Value Added Tax and any other tax that applies. We add VAT at the rate in force when we issue the invoice, which is 7.5 percent at the date of this draft. <mark>[Finance to confirm VAT registration and the invoice wording.]</mark></li>\n<li>If the law requires the school to deduct withholding tax from a payment, the school deducts it at the rate the law sets, pays it to the tax authority, and gives us the tax credit note within <mark>[30 days]</mark>. We do not treat the deducted tax as unpaid fees. Any other deduction is not allowed. <mark>[Tax adviser to confirm.]</mark></li>\n<li>A school that is exempt from a tax gives us proof of the exemption before the first invoice.</li>\n</ol>\n<h2 id=\"5-invoices-and-payment\">5. Invoices and payment</h2>\n<ol>\n<li>We invoice <mark>[in advance for the period]</mark> on <mark>[the start date of the term or a date stated in the Order Form]</mark>. The invoice shows the school, the plan, the period, the amount, the tax and our bank details.</li>\n<li>The school pays within <mark>[14]</mark> days of the invoice date, by bank transfer to the account on the invoice, unless the Order Form says otherwise. We do not take card details through Ordo.</li>\n<li>A school that needs a purchase order or approval reference gives it to us before the invoice date, and tells us the invoice name and address it needs. A missing reference does not extend the payment date.</li>\n<li>A school that disputes part of an invoice tells us in writing within <mark>[10 working days]</mark> of the invoice date, says which part and why, and pays the undisputed part on time. We will resolve the dispute under the Master Subscription Agreement.</li>\n</ol>\n<h2 id=\"6-student-and-staff-limits\">6. Student and staff limits</h2>\n<p>Each plan sets a maximum number of students and active staff accounts. When the school reaches the maximum, the application refuses to add another student or to activate another staff account, and shows a message that says the plan&#39;s limit has been reached. Existing records are not removed. To go over a limit, the school asks for a higher band, a different plan or a limit override, which we confirm in writing and invoice from the date it takes effect. <mark>[State whether a short-term increase for an examination period is offered, and its price.]</mark></p>\n<p>The application shows current use against the limits to the school&#39;s Super Admin.</p>\n<h2 id=\"7-changing-plan-during-a-term\">7. Changing plan during a term</h2>\n<ol>\n<li>A school may move to a higher plan or a higher band at any time. The change applies when we confirm it. We invoice the difference for the rest of the term, <mark>[pro rata by days]</mark>.</li>\n<li>A move to a lower plan or a lower band takes effect at the next renewal. We do not refund the difference for the current term.</li>\n<li>Moving to a lower plan can switch off features the school is using. Before the change takes effect, we tell the school which features will be switched off and which data they hold. We do not delete the data. The school can read published outputs again if it moves back.</li>\n</ol>\n<h2 id=\"8-renewal\">8. Renewal</h2>\n<p>A subscription runs for the term in the Order Form and renews for a further term of the same length unless either party gives notice not to renew. <mark>[Alternative: the subscription ends on its end date unless the school signs a renewal.]</mark></p>\n<ol>\n<li>We send the school&#39;s administrator a renewal notice at least <mark>[60]</mark> days before the renewal date, with the plan, the fee for the new term and the date by which the school must tell us it does not want to renew. <mark>[Operations to carry out: the platform&#39;s own renewal reminders go only to the Ordo team, so this notice is sent by hand.]</mark></li>\n<li>A school that does not want to renew tells us in writing at least <mark>[30]</mark> days before the renewal date.</li>\n<li>We give at least <mark>[60]</mark> days notice of any change in the fee for the next term. A fee for a term already paid does not change.</li>\n</ol>\n<h2 id=\"9-late-payment-and-suspension\">9. Late payment and suspension</h2>\n<ol>\n<li>If an invoice is unpaid on its due date, we send a reminder.</li>\n<li>If it is still unpaid <mark>[number]</mark> days after the due date, we may suspend the school&#39;s access, after <mark>[7]</mark> days written notice sent to the school&#39;s administrator and contact person. <mark>[The grace period to be decided: pricing decision D8.]</mark></li>\n<li>We do not suspend a school during an examination window that the school has told us about in writing, unless the invoice is more than <mark>[number]</mark> days overdue. <mark>[Decide. The same rule should appear in the Service Level Agreement.]</mark></li>\n<li>During a suspension, the school&#39;s users cannot sign in and the school sees a page that says the account is suspended. We do not delete any data. We restore access within <mark>[1 working day]</mark> after the overdue amount is paid.</li>\n<li>We may charge interest on overdue amounts at <mark>[rate]</mark> percent a month from the due date until payment. <mark>[Counsel to confirm that the rate is enforceable.]</mark></li>\n<li>If an invoice remains unpaid for <mark>[number]</mark> days after suspension, we may end the subscription under the Master Subscription Agreement.</li>\n</ol>\n<h2 id=\"10-cancelling\">10. Cancelling</h2>\n<ol>\n<li>A school may cancel at the end of a term by not renewing, under section 8.</li>\n<li>A school may not cancel in the middle of a term for convenience. The fee for the term is payable in full.</li>\n<li>A school may end the agreement early only on the grounds in the Master Subscription Agreement, such as our uncured material breach.</li>\n<li>We may end the agreement early on the grounds in the Master Subscription Agreement.</li>\n</ol>\n<h2 id=\"11-refunds\">11. Refunds</h2>\n<ol>\n<li>If we end the agreement early for a reason other than the school&#39;s breach, or the school ends it because of our uncured material breach, we refund the fee for the unused part of the term, <mark>[pro rata by whole months]</mark>.</li>\n<li>If a school objects to a new sub-processor and we cannot meet the objection, and the school ends the affected service, we refund the unused fee for that service.</li>\n<li>A service credit under the Service Level Agreement is applied to a future invoice and is not paid in cash. If no invoice follows because the agreement has ended, we pay the credit within <mark>[30 days]</mark> of the end date.</li>\n<li>We do not refund a fee because the school changed its mind, did not use the service, or did not load its data in time. <mark>[Decide whether a school that cancels before it first goes live may have a partial refund, and state the amount.]</mark></li>\n<li>We refund by bank transfer to the account that paid, within <mark>[30 days]</mark> of agreeing the amount. We refund in the currency of the invoice.</li>\n</ol>\n<h2 id=\"12-pilots-and-trials\">12. Pilots and trials</h2>\n<p><mark>[If Ordo offers a pilot, state: the length of the pilot, what is included, whether it is free or paid, the student limit, what happens at the end, and that data from a pilot school is deleted or carried into the paid subscription at the school&#39;s choice within [14 days] of the pilot ending. The Pilot and evaluation terms in the Master Subscription Agreement apply.]</mark></p>\n<h2 id=\"13-onboarding-and-optional-services\">13. Onboarding and optional services</h2>\n<p><mark>[State whether onboarding, data preparation, training, a custom integration or on-site support is included in the fee or priced separately. List each service with a unit price. A service not listed in the Order Form is not included.]</mark></p>\n<h2 id=\"14-records-and-contact\">14. Records and contact</h2>\n<p>Questions about an invoice go to <mark>[billing contact email]</mark>. We keep invoices and payment records for <mark>[6 years]</mark>, or longer where the law requires.</p>\n"
} satisfies LegalPage;
