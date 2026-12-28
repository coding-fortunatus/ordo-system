---
title: Security and responsible disclosure
slug: security
version: "1.0"
status: draft
reviewed_by_counsel: false
effective_date: null
open_items: 11
---

## 1. Our approach

A school trusts Ordo with its students' names and matriculation numbers and with the plan for where each of them sits in an examination. We protect that with a small set of controls that we can describe exactly and test, rather than with broad claims. We do not currently hold an independent certification such as ISO/IEC 27001 or SOC 2, and we do not say that we do. This statement describes what we do today, and what we commit to before a school goes live.

## 2. Responsibilities

Security is shared. We secure the platform, the hosting, the backups and our own staff. The school secures its own people and devices: who has an account, what role they hold, how strong their passwords are, when leavers are removed, and what data the school chooses to load. The Acceptable Use Policy and the Master Subscription Agreement set out each side's duties.

## 3. Controls in place

### 3.1 Separation of schools

Each school's records live in their own database schema, apart from every other school. Cached data is labelled with the school it belongs to, so one school never reads another's. A school's address is a separate subdomain, and an unknown or deleted address returns the same answer as any other, so nothing reveals which schools exist.

### 3.2 Access control inside a school

The application has five roles: Super Admin, Data Officer, Faculty Officer, Exam Committee Member and Department Officer. The server decides what each role may do, so changing the screen cannot give a person extra access. A Department Officer sees and changes only their own department's records, and sees the timetable only after the school publishes it.

### 3.3 Sign-in and sessions

Passwords are stored only as one-way hashes and are checked for length, commonness, similarity to the user's details and all-numeric choices. An account has one active session: a new sign-in ends the earlier one. A password change, a sign-out or the removal of a role stops live notifications on the old session. Invitation links are random, last 7 days, can be used once and are stored only as a hash. Only one invitation per email address is valid at a time.

### 3.4 Protection in transit

All traffic reaches Ordo over HTTPS. The proxy redirects plain HTTP to HTTPS and uses a certificate for the main domain and all school subdomains.

### 3.5 Audit trail

Every signed-in change, every file download and every sign-in success or failure is written to an audit trail with the user, time, address, device details and result. A school's Super Admin can browse, filter and export it. Reading a page is not logged.

### 3.6 Ordo staff access to a school

Our team does not have standing access to school data. To work inside a school, a team member must start a support session with a recorded reason. The session link works once and expires after 60 seconds. The session itself ends within one hour, and the school's users see a banner for as long as it is open. The actions are written to the school's audit trail. Our own administrators sign in with a password and a time-based code from an authenticator app, are locked out after repeated failures, and have sessions that end after 12 hours.

### 3.7 Protecting stored secrets

The credentials a school gives Ordo to reach its student portal are encrypted before they are stored, under a key kept apart from the database. Two-step verification secrets for our administrators are encrypted the same way. Portal connections accept only HTTPS addresses, refuse addresses that point at internal networks, do not follow redirects, and time out. A first synchronisation needs approval, and a synchronisation that would delete a large share of records is held for review.

### 3.8 Backups and recovery

A full database backup runs every night and when the backup service starts. Each backup is checked by reading the archive and confirming its size before it counts as successful. Backups are stored in a private, encrypted object store with a retention lock of 14 days, so that nobody, including someone who takes over our server, can delete them in that time. Daily backups are kept for about 15 days and weekly backups for about 8 weeks. A monitor alerts us if a backup fails or does not arrive for 26 hours. We run a restore test before the first school is onboarded and every quarter, and keep a written record of each. \[Confirm that the first restore test has been done before publication.\]

### 3.9 Monitoring and errors

We capture server, task and browser errors and mask email addresses, telephone numbers, long numbers and secret-like strings from messages before storing them. We use health checks, alerts and per-school error counts to find a fault before it affects an examination. Error and trace data is kept for days, not years. Section 8 of the Privacy Policy lists the periods.

### 3.10 Limits on public forms

The public request form is rate limited per visitor and overall, and has a hidden field that catches automated submissions.

## 4. What we do not yet do

We state these so that nobody assumes otherwise.

1.  We do not hold ISO/IEC 27001 or SOC 2 certification.
2.  We have not commissioned an independent penetration test. \[Replace with the date and scope when one is done.\]
3.  School staff accounts use a password only. Two-step verification is available to Ordo administrators, not yet to school users.
4.  The application does not scan uploaded files for malware. The application accepts CSV data files and a logo image, and reads them as data. \[Confirm file type and size checks on the logo upload before publication.\]
5.  Ordo does not yet support single sign-on.

## 5. Our own people and suppliers

Everyone at Ordo who can reach school data has a written confidentiality duty, access limited to their role, and training on this policy. \[Confirm and record.\] Our providers are listed on the Sub-processor List. We choose providers that encrypt data and that commit to confidentiality, and we sign data protection terms with each one that handles personal data.

## 6. If something goes wrong

If we detect a security incident that affects a school's data, we follow the Incident and Personal Data Breach Notification Policy. In summary, we tell the school's administrator without undue delay and, where the data of individuals is at risk, within the period set in the data processing agreement, so that the school can meet its own duty to tell the Nigeria Data Protection Commission and the people affected.

## 7. Responsible disclosure

If you believe you have found a weakness in Ordo, we want to hear about it and we will treat you fairly.

### 7.1 How to report

Send your report to \[security contact email\]. If you can, encrypt it with our public key at \[key address\]. Include:

1.  What you found and where, with the address or screen involved.
2.  The steps to reproduce it.
3.  What an attacker could do with it.
4.  Your name or handle, if you would like credit.

### 7.2 What we ask of you

1.  Test only against your own account, or an account we have given you for this purpose. Do not access, change or delete another school's or person's data.
2.  Stop as soon as you have shown the weakness. Do not copy data, keep access, or go further than needed to prove the issue.
3.  Do not run denial-of-service, spam, social engineering or physical attacks, and do not test our providers' systems.
4.  Give us a reasonable time to fix the issue, \[90 days\] unless we agree otherwise, before you tell anyone else.
5.  Do not ask for payment as a condition of reporting. We do not currently run a paid bounty programme. \[Decide whether to offer rewards.\]

### 7.3 What you can expect from us

1.  We will acknowledge your report within \[3 working days\].
2.  We will confirm whether we can reproduce it, and give you an estimated fix date, within \[10 working days\].
3.  We will keep you informed and, once it is fixed, tell you. If you wish, we will credit you.
4.  We will not start legal action against you, or ask the authorities to, for good-faith research that follows this policy. This does not apply to anything outside this policy, and it does not bind a school or another third party.

### 7.4 Scope

In scope: the Ordo application and API at the main domain and school subdomains, and the Ordo website. Out of scope: the systems of our providers, schools' own portals, social engineering of our staff or customers, findings from automated scanners without a demonstrated impact, missing security headers without a demonstrated impact, and denial of service.

## 8. Contact

Security reports: \[security contact email\]. General questions about this statement: <inboxordo@gmail.com>.

