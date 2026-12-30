# 0008. School billing with Bachs

**Date**: 2026-12-30
**Status**: In Progress

## Summary

Ordo invoices each school by itself before its plan renews. The school's Super Admins and Bursars see the invoice in Ordo, print it, and pay all or part of it through Bachs (a Nigerian payment provider) or by bank transfer. Every payment gets a numbered receipt. An unpaid school is reminded, then suspended after a grace period, and opens again by itself once it pays. Everything done to an invoice or a payment is kept in a history that the database refuses to change.

## Requirements

**User stories**:
- As a bursar, I want to print our invoice, pay it and download the receipt so that our accounts and auditors have the paper they need.
- As an Ordo Owner, I want renewals billed, chased and matched without my help so that I only handle the exceptions.
- As an auditor, I want to see who did what, and when, with nothing edited or removed.

**Acceptance criteria**:
- **AC-1**: A school with billing on gets one invoice per period, issued 30 days before it renews and due on the renewal date. Running the job again never makes a second one. Every school is billed unless an Owner turned it off. Demo and closed schools never are. A new school can't be added without a renewal date and a price, unless it is a demo or billing is turned off for it. The console lists every school that is not being billed and why, and Owners are emailed on Mondays about those with no date or no price.
- **AC-2**: The price is the one agreed with the school, or else its plan's price for a session or a semester. VAT is its own line. Invoices and receipts have running numbers that are never reused. An issued invoice keeps the names, prices and bank account it was issued with.
- **AC-3**: Invoices, receipts and statements of account are PDFs that can be downloaded and printed.
- **AC-4**: A payment counts only when Bachs says so in a signed message, or when an Owner records it by hand. Coming back from the payment page proves nothing. The same payment never counts twice.
- **AC-5**: An invoice can be paid in parts. Each part gets a receipt, and the last one moves the renewal date on.
- **AC-6**: A school can claim withheld tax with its credit note. It counts only once an Owner approves it.
- **AC-7**: A transfer that names an invoice settles it. Any other transfer waits for an Owner.
- **AC-8**: Schools are emailed 14, 7 and 1 days before the due date, on the day, and 3, 7, 10 and 13 days after it.
- **AC-9**: A school still unpaid 14 days after the due date is suspended. Owners are warned at least 3 days before, and can give more time with a recorded reason. No school is suspended while a payment or claim of its own waits for review, while a transfer from an unknown sender or a Bachs message is unresolved, or on a day Bachs can't be asked about missed payments.
- **AC-10**: At a school suspended for an invoice, Super Admins and Bursars can still sign in, see billing and pay. Paying opens it again. A suspension made by hand is never lifted by a payment.
- **AC-11**: A Bursar reaches billing and nothing else, on the server as well as on screen. No school can see another's papers.
- **AC-12**: In the console Support may read billing. Only Owners may change it.
- **AC-13**: Every change writes who, when, from where and why, in the same transaction as the change. The database refuses to edit or delete the history, an issued invoice or a payment. A mistake is corrected with a new entry. The history exports as CSV.
- **AC-14**: Any platform admin can see, over 6, 12 or 24 months: money invoiced and received by month, how schools paid, how long they take, what is owed by how late it is, and the figures per school. Tax credit is shown apart from cash, and money awaiting review isn't counted.

## Decision

**Chosen option**: Option 1: Ordo keeps the invoices and the ledger. Bachs only takes the money.

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Feature design

**Data** (`tenancy/billing/models.py`, public schema, money in whole kobo):

| Table | Holds |
|---|---|
| `BillingAccount` | One per school: on or off (on to start with, and no row means on), session or semester, agreed price, who to bill |
| `BillingSequence` | The next invoice and receipt number of each year |
| `Invoice` | A frozen copy of seller, buyer, lines, VAT and bank account, with its dates and status |
| `Payment` | Money in (checkout, transfer, by hand, withheld tax) or a reversal; pending, confirmed or rejected |
| `Checkout` | Each payment page opened, so its payment can be matched |
| `BillingDocument` | Uploaded proof, kept in the database so it is in every backup |
| `BachsEvent` | Every signed message from Bachs, stored before it is used |
| `BillingEvent` | The history |

**Balance**: never stored. It is the total less the confirmed payments.

**Locks**: the school first, then the invoice, everywhere.

**Webhook** (`/api/public/bachs/webhook/`): check the signature, store the message, use it. One that fails is tried again every 10 minutes. The daily run also asks Bachs for messages of the last 4 days that never arrived.

**API**: the school's at `/api/billing/`, the console's at `/api/platform/billing/`.

**Daily run** (06:00 UTC): invoice, remind, then suspend. Each school is handled alone.

## Build plan

- [x] Ledger, history, database guards and PDFs (AC-1 to AC-3, AC-5, AC-13)
- [x] Bachs checkout, webhook, matching and review (AC-4, AC-6, AC-7)
- [x] Emails, suspension and reopening (AC-8 to AC-10)
- [x] Bursar role and the school's pages (AC-3, AC-10, AC-11)
- [x] Console pages (AC-9, AC-12, AC-13)
- [ ] Go through a payment, a refund and a transfer in the Bachs sandbox
- [ ] Check every school's renewal date and price, then add the live keys

## Consequences

- Once the Bachs keys are in place, the next daily run invoices every school that renews within 30 days or whose renewal date has passed. Check those dates and prices first.
- Cancelling a renewal invoice makes a new one on the next daily run. To stop billing, turn it off for the school first.
- An overpayment is kept on the invoice and Owners are told. Refund it in Bachs.
- Bachs takes at most NGN 7,000,000 in one checkout payment. Larger invoices are paid in parts or by transfer.
- Closing a school keeps its invoices, payments and history.

## Follow-up

- Ask an accountant to check the invoice layout and the VAT and withholding tax treatment before the first real invoice, and whether the national e-invoicing rules apply to Ordo yet.
- Decide how long billing records are kept, and complete the privacy and sub-processor pages.
