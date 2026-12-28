// Written by ../build.mjs from ../acceptable-use.md. Change that file, not this one.
import type { LegalPage } from "../index";

export default {
  "title": "Acceptable use policy",
  "version": "1.0",
  "status": "Draft, awaiting sign-off",
  "effective": "[Effective date]",
  "headings": [
    {
      "id": "1-purpose",
      "text": "1. Purpose"
    },
    {
      "id": "2-who-must-follow-this-policy",
      "text": "2. Who must follow this policy"
    },
    {
      "id": "3-using-the-application-lawfully-and-properly",
      "text": "3. Using the application lawfully and properly"
    },
    {
      "id": "4-protecting-accounts-and-access",
      "text": "4. Protecting accounts and access"
    },
    {
      "id": "5-protecting-examination-integrity",
      "text": "5. Protecting examination integrity"
    },
    {
      "id": "6-protecting-the-service-and-other-schools",
      "text": "6. Protecting the service and other schools"
    },
    {
      "id": "7-using-portal-synchronisation",
      "text": "7. Using portal synchronisation"
    },
    {
      "id": "8-content-and-conduct",
      "text": "8. Content and conduct"
    },
    {
      "id": "9-monitoring-and-records",
      "text": "9. Monitoring and records"
    },
    {
      "id": "10-what-we-may-do-if-this-policy-is-broken",
      "text": "10. What we may do if this policy is broken"
    },
    {
      "id": "11-reporting-a-breach-of-this-policy",
      "text": "11. Reporting a breach of this policy"
    },
    {
      "id": "12-changes",
      "text": "12. Changes"
    }
  ],
  "html": "<h2 id=\"1-purpose\">1. Purpose</h2>\n<p>Ordo holds student and staff records and produces documents that decide where hundreds or thousands of people sit for an examination. This policy sets out what you must do, and must not do, so that the service stays secure, fair to other schools and reliable on examination days.</p>\n<h2 id=\"2-who-must-follow-this-policy\">2. Who must follow this policy</h2>\n<p>The policy applies to every institution that subscribes to Ordo (the &quot;school&quot;), every person the school allows to use its account (an &quot;authorised user&quot;), and every visitor to the website. A school is responsible for what its authorised users do in its account.</p>\n<h2 id=\"3-using-the-application-lawfully-and-properly\">3. Using the application lawfully and properly</h2>\n<p>You must use Ordo only for the school&#39;s own examination planning and administration, and only with data the school is entitled to hold and use. You must not:</p>\n<ol>\n<li>Use Ordo for a purpose that breaks Nigerian law or the law that applies to the school.</li>\n<li>Load data into Ordo that the school has no right or lawful basis to process.</li>\n<li>Load information that Ordo does not need. This includes passwords, national identity numbers, health information, religion, ethnicity, biometric data, bank details and examination questions or answers.</li>\n<li>Use Ordo to process data for a different institution than the one that subscribed, or to run a service for others, without our written agreement.</li>\n<li>Use a student&#39;s record for a purpose unrelated to examinations, such as marketing.</li>\n</ol>\n<h2 id=\"4-protecting-accounts-and-access\">4. Protecting accounts and access</h2>\n<ol>\n<li>Give an account to one named person. Do not share a sign-in between people.</li>\n<li>Choose a password that is long, hard to guess and not used elsewhere. When an administrator sets a password for someone, for example when seeding department accounts, that person must change it on first use.</li>\n<li>Deactivate the account of anyone who leaves the school or changes role, on the day they do.</li>\n<li>Give each person the lowest role that lets them do their work. Use Department Officer accounts, which are limited to one department, wherever you can.</li>\n<li>Sign out on shared computers. Ordo allows one active session per account, so a sign-in on another device signs the earlier one out. Do not use this to take over someone else&#39;s session.</li>\n<li>Tell the school&#39;s administrator at once if you think a password or device is compromised, and tell us under the incident process.</li>\n</ol>\n<h2 id=\"5-protecting-examination-integrity\">5. Protecting examination integrity</h2>\n<ol>\n<li>Do not publish a timetable until the school&#39;s examination lead has reviewed the generation warnings and approved it. A run can finish with unscheduled courses.</li>\n<li>Do not edit generated seating or exports outside Ordo and present them as Ordo&#39;s output.</li>\n<li>Keep draft timetables, seat allocations and attendance sheets confidential until the school releases them.</li>\n<li>Do not use access to timetable or seating data to give any student an advantage.</li>\n</ol>\n<h2 id=\"6-protecting-the-service-and-other-schools\">6. Protecting the service and other schools</h2>\n<p>You must not:</p>\n<ol>\n<li>Try to access another school&#39;s data, an area of the service you have not been given, or another user&#39;s account.</li>\n<li>Probe, scan or test the service for weaknesses without our written permission. Security researchers should follow the Responsible Disclosure Policy.</li>\n<li>Bypass or change the limits, feature settings or roles that apply to your plan, or exploit a defect to do so.</li>\n<li>Send automated, repeated or very large requests that could slow the service for others. Normal use of uploads, generation jobs and exports is permitted. Starting the same large job repeatedly to test capacity is not.</li>\n<li>Upload files that contain malware, or files whose content is designed to break the importer.</li>\n<li>Reverse engineer, decompile or copy the application, or build a competing service from it, except where the law gives you that right.</li>\n<li>Remove or hide any notice of ownership or any banner the service displays, including the banner that shows an Ordo support session is open.</li>\n</ol>\n<h2 id=\"7-using-portal-synchronisation\">7. Using portal synchronisation</h2>\n<p>Portal synchronisation lets a school&#39;s own student information portal supply records to Ordo. If your plan includes it, you must:</p>\n<ol>\n<li>Connect only a portal that the school owns or has the written right to connect.</li>\n<li>Give Ordo only credentials created for this purpose, with read access to the data Ordo needs and no more.</li>\n<li>Review the preview of a sync before approving it, and read any hold Ordo raises when a sync would delete a large share of records.</li>\n<li>Not point the connection at an address that is not the school&#39;s portal, or use it to reach other systems.</li>\n</ol>\n<h2 id=\"8-content-and-conduct\">8. Content and conduct</h2>\n<p>You must not put into Ordo, or send to us through the website, content that is unlawful, defamatory, threatening, abusive or discriminatory, that infringes another person&#39;s rights, or that you know to be false. This applies to names, notes, messages in requests and any other free text.</p>\n<h2 id=\"9-monitoring-and-records\">9. Monitoring and records</h2>\n<p>Ordo records signed-in changes, file downloads and sign-in events in an audit trail that the school&#39;s Super Admin can see. We also record errors and performance data for security and reliability. We do not read a school&#39;s records for any other reason, except in a support session the school has requested or agreed to, or as the law requires. The Support Access and Confidentiality Policy sets out the rules.</p>\n<h2 id=\"10-what-we-may-do-if-this-policy-is-broken\">10. What we may do if this policy is broken</h2>\n<p>If we reasonably believe that this policy has been broken, we may, depending on how serious it is and how urgent:</p>\n<ol>\n<li>Ask the school to correct the problem and give a date.</li>\n<li>Remove or disable the content or the account involved.</li>\n<li>Suspend an account, or the school&#39;s access, while we investigate.</li>\n<li>End the agreement under its termination terms.</li>\n<li>Report the matter to the authorities where the law requires or allows it.</li>\n</ol>\n<p>Where we can, we will tell the school what we have done and why. We may act without notice when there is an immediate risk to the service, to another school or to people&#39;s data. We will restore access once the risk has been dealt with.</p>\n<h2 id=\"11-reporting-a-breach-of-this-policy\">11. Reporting a breach of this policy</h2>\n<p>Report a concern to <mark>[abuse contact email]</mark> or to <a href=\"mailto:inboxordo@gmail.com\">inboxordo@gmail.com</a>. If it involves a security weakness, use <mark>[security contact email]</mark> and the Responsible Disclosure Policy. If it involves personal data, tell us under the Incident and Personal Data Breach Notification Policy as well.</p>\n<h2 id=\"12-changes\">12. Changes</h2>\n<p>We may update this policy to reflect changes in the service or the law. We will publish the new version with its date. For schools, a change that reduces what they may do applies after <mark>[30 days]</mark> notice to the administrator.</p>\n"
} satisfies LegalPage;
