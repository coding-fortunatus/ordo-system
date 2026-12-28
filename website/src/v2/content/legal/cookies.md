---
title: Cookie and browser storage policy
slug: cookies
version: "1.0"
status: draft
reviewed_by_counsel: false
effective_date: null
open_items: 2
---

## 1. What this policy covers

A cookie is a small text file that a website asks your browser to keep. Browsers also offer local storage, which works in a similar way and holds small pieces of information on your device. This policy lists every cookie and storage item that Ordo sets, what each does, and how long it lasts.

## 2. Our approach

We set only items the service needs to work or that remember a choice you made, such as your display theme. We do not set advertising cookies, we do not run third-party analytics scripts in the application, and we do not build profiles of visitors. Because these items are essential or are set at your request, we do not ask for consent before setting them. If we add an item that is not essential, we will list it here and ask for your consent first.

The application's font is served from our own servers. It does not call a third-party font provider.

## 3. Items in the Ordo application

### 3.1 Cookies

| **Name** | **Purpose** | **Duration** | **Type** |
|----|----|----|----|
| ordo-theme | Remembers whether you chose the light or dark theme. Set on the main Ordo domain so that the choice applies on your school's address too. | 1 year | Preference, first party |
| sidebar_state | Remembers whether the side navigation is open or closed. | 7 days | Preference, first party |

### 3.2 Local storage items

| **Name** | **Purpose** | **Duration** |
|----|----|----|
| ems.token | Holds your sign-in token for your school's Ordo address, so that you stay signed in until you sign out or sign in on another device. | Until you sign out or sign in elsewhere |
| ems.support.expires | When an Ordo support session is open, holds the time it ends, so the screen can sign out on time. | Until the session ends |
| ordo:sidebar-collapsed | Remembers whether the side navigation is collapsed. | Until you clear browser data |
| ordo:dismissed-announcements | Remembers which service announcements you closed, so they do not reappear. Holds up to the last 20. | Until you clear browser data |
| ordo.platform.token | Holds the sign-in token of an Ordo team member in the Ordo operations console. Schools do not use it. | Up to 12 hours |
| ordo:theme | Older storage of the theme choice, read once so that earlier choices carry over. | Until you clear browser data |

The application does not use cookies for sign-in. It uses a token held in local storage and sent in a request header. Because of this, clearing local storage signs you out.

## 4. Items on the marketing website

The Ordo marketing website sets no cookies of its own. It keeps one item in your browser's session storage, listed below. If analytics, a scheduling tool or another script is added, this table must list it and the website must ask for consent first.

| **Name** | **Set by** | **Purpose** | **Duration** | **Essential** |
|----|----|----|----|----|
| ordo-intro | Ordo website | Remembers that you have seen the opening animation, so it does not play again | Until you close the tab | No. It remembers a display choice and holds no personal data |

If you have used the Ordo application or an earlier version of this website, your browser may also still hold the ordo-theme cookie described in section 3.1. This website does not use it. \[Confirm any item set by the website's hosting provider.\]

## 5. Third parties

We do not allow advertising networks or social media plug-ins to set cookies through the application. If you follow a link from our website to another site, that site may set its own cookies. We have no control over them, and their own policies apply.

## 6. How to manage cookies and storage

You can delete or block cookies and local storage in your browser settings. If you do, Ordo still works, but you will be signed out, and your theme and navigation choices will reset. Because the application uses a sign-in token held in local storage, clear "site data" for your school's address to remove it. Browser help pages explain how to do this for each browser.

On a shared computer, sign out when you finish. Signing out deletes the token on our side as well as in your browser.

## 7. Changes to this policy

We update this policy when we add, remove or change an item. The date at the top shows the current version.

## 8. Contact

Questions about this policy can go to \[privacy contact email\].

