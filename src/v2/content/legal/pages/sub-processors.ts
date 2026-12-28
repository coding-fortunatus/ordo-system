// Written by ../build.mjs from ../sub-processors.md. Change that file, not this one.
import type { LegalPage } from "../index";

export default {
  "title": "Sub-processors",
  "version": "1.0",
  "status": "Draft, awaiting sign-off",
  "effective": "[Effective date]",
  "headings": [
    {
      "id": "1-what-this-list-is",
      "text": "1. What this list is"
    },
    {
      "id": "2-current-sub-processors",
      "text": "2. Current sub-processors"
    },
    {
      "id": "3-what-is-not-a-sub-processor",
      "text": "3. What is not a sub-processor"
    },
    {
      "id": "4-changes-to-this-list",
      "text": "4. Changes to this list"
    },
    {
      "id": "5-our-duties-for-each-sub-processor",
      "text": "5. Our duties for each sub-processor"
    },
    {
      "id": "6-contact",
      "text": "6. Contact"
    }
  ],
  "html": "<h2 id=\"1-what-this-list-is\">1. What this list is</h2>\n<p>A sub-processor is a company that Ordo uses to help provide the service and that handles school personal data on Ordo&#39;s behalf. This page names each one, says what it does and what data it can reach, and says where it operates. A school can rely on this list to complete its own records of processing.</p>\n<h2 id=\"2-current-sub-processors\">2. Current sub-processors</h2>\n<div class=\"v2-scroll\" role=\"region\" tabindex=\"0\" aria-label=\"Table: Provider, What it does for Ordo, Personal data it can reach, Where it operates, Safeguards\"><table><thead><tr><th><strong>Provider</strong></th><th><strong>What it does for Ordo</strong></th><th><strong>Personal data it can reach</strong></th><th><strong>Where it operates</strong></th><th><strong>Safeguards</strong></th></tr></thead><tbody><tr><td><mark>[Hosting provider and server company]</mark></td><td>Runs the application servers, the database and the queue that holds job messages</td><td>All school data held in the application</td><td><mark>[Country and city of data centre]</mark></td><td><mark>[Contract with data protection terms; disk encryption status]</mark></td></tr><tr><td>Cloudflare, Inc.</td><td>Runs the domain&#39;s DNS and certificates, and private object storage (R2) for encrypted database backups and for a school&#39;s final export</td><td>Encrypted backups and exports, which contain all school data</td><td><mark>[Region setting for the storage, or &quot;automatic&quot;]</mark></td><td>Storage encrypted at rest. A retention lock stops backups being deleted for 14 days. Access by a token limited to the backup bucket. Two-step verification on the account.</td></tr><tr><td>Cloudinary Ltd.</td><td>Stores and serves a school&#39;s uploaded logo</td><td>The logo image, which is not personal data unless the school&#39;s logo includes it</td><td><mark>[Region]</mark></td><td>Private account credentials stored as a secret</td></tr><tr><td>Brevo (Sendinblue SAS)</td><td>Delivers invitation and operational emails</td><td>Recipient name and email address, and the content of the message</td><td><mark>[Region]</mark></td><td>SMTP sent over TLS. Sending domain authenticated.</td></tr><tr><td><mark>[Uptime or backup monitor, for example Healthchecks.io]</mark></td><td>Tells Ordo whether the nightly backup ran</td><td>None. It receives a signal only.</td><td><mark>[Region]</mark></td><td>Not applicable</td></tr><tr><td><mark>[Hosting provider of the marketing website]</mark></td><td>Serves the public website and passes demo requests to Ordo</td><td>Details a visitor types into a request form</td><td><mark>[Region]</mark></td><td><mark>[To confirm]</mark></td></tr><tr><td><mark>[Email provider used for support mail]</mark></td><td>Receives mail sent to the support address</td><td>Content of messages that schools send us</td><td><mark>[Region]</mark></td><td><mark>[To confirm]</mark></td></tr></tbody></table></div>\n<p>Ordo does not use a third-party analytics, advertising or customer relationship management service for school data. <mark>[Confirm before publication. If the team uses a ticketing, chat or CRM tool, add it here.]</mark></p>\n<h2 id=\"3-what-is-not-a-sub-processor\">3. What is not a sub-processor</h2>\n<p>The school&#39;s own student information portal is not our sub-processor. The school chooses to connect it, and it sends data to Ordo only when the school starts a sync. Our professional advisers, auditors and insurers receive data only where needed for advice, audit or cover and are bound by confidentiality. They are not part of delivering the service.</p>\n<h2 id=\"4-changes-to-this-list\">4. Changes to this list</h2>\n<p>We will tell each school&#39;s administrator in writing before we add a sub-processor or replace one, at least <mark>[30 days]</mark> before it begins to handle the school&#39;s personal data. The notice will name the provider, say what it will do, say where it operates and give a date. A school may object on reasonable data protection grounds within <mark>[14 days]</mark> of the notice. If we cannot meet the objection, the school may end the affected service and receive a refund for the unused period, as the Master Subscription Agreement provides.</p>\n<p>We replace a provider at once, without notice, only to protect the service or the data, for example if a provider is compromised. We will tell schools straight afterwards.</p>\n<h2 id=\"5-our-duties-for-each-sub-processor\">5. Our duties for each sub-processor</h2>\n<p>Before a provider handles personal data we check that it commits to confidentiality and to security measures that are not less protective than ours, and we record the contract. We stay responsible to the school for what the sub-processor does with the school&#39;s data.</p>\n<h2 id=\"6-contact\">6. Contact</h2>\n<p>Questions about this list: <mark>[privacy contact email]</mark>.</p>\n"
} satisfies LegalPage;
