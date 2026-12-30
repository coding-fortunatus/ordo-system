# 0008. School billing: rationale

## Context

Schools were billed outside Ordo. Plans had a price and schools a renewal date, but nothing used them. Schools are institutions: their bursaries need an invoice they can print, pay in parts, often deduct withholding tax, and answer to auditors.

The engineer chose Bachs, fully automatic invoicing, part payments with withholding tax, sessions or semesters per school, suspension after a grace period, and a Bursar role.

## Options considered

### Option 1: Ordo keeps the ledger, Bachs takes the money (chosen)
- Good: invoices, tax claims, cheques and the history live in one place, in Ordo's own backups.
- Good: another provider can be added without touching the invoices.
- Bad: numbering, matching and reconciling are Ordo's job.

### Option 2: use Bachs's own invoices
- Good: less to build.
- Bad: they cover card subscriptions in US dollars, not naira invoices paid in parts by transfer with withheld tax.

### Option 3: an accounting service
- Good: a full set of books.
- Bad: another place holding school data, and suspension would depend on it.

## Rationale

- **Append only, enforced by Postgres.** The existing audit log skips an entry when writing it fails, which is right for a log and wrong for money. Billing writes its history in the same transaction, and triggers refuse edits even from code with a bug.
- **Messages are stored before use.** Bachs stops retrying after about 80 minutes. A stored message can be tried again for as long as it takes.
- **Suspension needs certainty.** Closing a school that has paid is far worse than closing a debtor a day late, so any doubt holds it.
- **Proof is kept in the database.** The files are few and small, and this puts them in the same backup and transaction as the claim.

## References

- Bachs documentation: https://docs.bachs.io
