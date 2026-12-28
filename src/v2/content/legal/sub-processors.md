---
title: Sub-processors
slug: sub-processors
version: "1.0"
status: draft
reviewed_by_counsel: false
effective_date: null
open_items: 18
---

## 1. What this list is

A sub-processor is a company that Ordo uses to help provide the service and that handles school personal data on Ordo's behalf. This page names each one, says what it does and what data it can reach, and says where it operates. A school can rely on this list to complete its own records of processing.

## 2. Current sub-processors

| **Provider** | **What it does for Ordo** | **Personal data it can reach** | **Where it operates** | **Safeguards** |
|----|----|----|----|----|
| \[Hosting provider and server company\] | Runs the application servers, the database and the queue that holds job messages | All school data held in the application | \[Country and city of data centre\] | \[Contract with data protection terms; disk encryption status\] |
| Cloudflare, Inc. | Runs the domain's DNS and certificates, and private object storage (R2) for encrypted database backups and for a school's final export | Encrypted backups and exports, which contain all school data | \[Region setting for the storage, or "automatic"\] | Storage encrypted at rest. A retention lock stops backups being deleted for 14 days. Access by a token limited to the backup bucket. Two-step verification on the account. |
| Cloudinary Ltd. | Stores and serves a school's uploaded logo | The logo image, which is not personal data unless the school's logo includes it | \[Region\] | Private account credentials stored as a secret |
| Brevo (Sendinblue SAS) | Delivers invitation and operational emails | Recipient name and email address, and the content of the message | \[Region\] | SMTP sent over TLS. Sending domain authenticated. |
| \[Uptime or backup monitor, for example Healthchecks.io\] | Tells Ordo whether the nightly backup ran | None. It receives a signal only. | \[Region\] | Not applicable |
| \[Hosting provider of the marketing website\] | Serves the public website and passes demo requests to Ordo | Details a visitor types into a request form | \[Region\] | \[To confirm\] |
| \[Email provider used for support mail\] | Receives mail sent to the support address | Content of messages that schools send us | \[Region\] | \[To confirm\] |

Ordo does not use a third-party analytics, advertising or customer relationship management service for school data. \[Confirm before publication. If the team uses a ticketing, chat or CRM tool, add it here.\]

## 3. What is not a sub-processor

The school's own student information portal is not our sub-processor. The school chooses to connect it, and it sends data to Ordo only when the school starts a sync. Our professional advisers, auditors and insurers receive data only where needed for advice, audit or cover and are bound by confidentiality. They are not part of delivering the service.

## 4. Changes to this list

We will tell each school's administrator in writing before we add a sub-processor or replace one, at least \[30 days\] before it begins to handle the school's personal data. The notice will name the provider, say what it will do, say where it operates and give a date. A school may object on reasonable data protection grounds within \[14 days\] of the notice. If we cannot meet the objection, the school may end the affected service and receive a refund for the unused period, as the Master Subscription Agreement provides.

We replace a provider at once, without notice, only to protect the service or the data, for example if a provider is compromised. We will tell schools straight afterwards.

## 5. Our duties for each sub-processor

Before a provider handles personal data we check that it commits to confidentiality and to security measures that are not less protective than ours, and we record the contract. We stay responsible to the school for what the sub-processor does with the school's data.

## 6. Contact

Questions about this list: \[privacy contact email\].

