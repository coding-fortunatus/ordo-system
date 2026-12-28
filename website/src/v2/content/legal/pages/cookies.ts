// Written by ../build.mjs from ../cookies.md. Change that file, not this one.
import type { LegalPage } from "../index";

export default {
  "title": "Cookie and browser storage policy",
  "version": "1.0",
  "status": "Draft, awaiting sign-off",
  "effective": "[Effective date]",
  "headings": [
    {
      "id": "1-what-this-policy-covers",
      "text": "1. What this policy covers"
    },
    {
      "id": "2-our-approach",
      "text": "2. Our approach"
    },
    {
      "id": "3-items-in-the-ordo-application",
      "text": "3. Items in the Ordo application"
    },
    {
      "id": "4-items-on-the-marketing-website",
      "text": "4. Items on the marketing website"
    },
    {
      "id": "5-third-parties",
      "text": "5. Third parties"
    },
    {
      "id": "6-how-to-manage-cookies-and-storage",
      "text": "6. How to manage cookies and storage"
    },
    {
      "id": "7-changes-to-this-policy",
      "text": "7. Changes to this policy"
    },
    {
      "id": "8-contact",
      "text": "8. Contact"
    }
  ],
  "html": "<h2 id=\"1-what-this-policy-covers\">1. What this policy covers</h2>\n<p>A cookie is a small text file that a website asks your browser to keep. Browsers also offer local storage, which works in a similar way and holds small pieces of information on your device. This policy lists every cookie and storage item that Ordo sets, what each does, and how long it lasts.</p>\n<h2 id=\"2-our-approach\">2. Our approach</h2>\n<p>We set only items the service needs to work or that remember a choice you made, such as your display theme. We do not set advertising cookies, we do not run third-party analytics scripts in the application, and we do not build profiles of visitors. Because these items are essential or are set at your request, we do not ask for consent before setting them. If we add an item that is not essential, we will list it here and ask for your consent first.</p>\n<p>The application&#39;s font is served from our own servers. It does not call a third-party font provider.</p>\n<h2 id=\"3-items-in-the-ordo-application\">3. Items in the Ordo application</h2>\n<h3 id=\"3-1-cookies\">3.1 Cookies</h3>\n<div class=\"v2-scroll\" role=\"region\" tabindex=\"0\" aria-label=\"Table: Name, Purpose, Duration, Type\"><table><thead><tr><th><strong>Name</strong></th><th><strong>Purpose</strong></th><th><strong>Duration</strong></th><th><strong>Type</strong></th></tr></thead><tbody><tr><td>ordo-theme</td><td>Remembers whether you chose the light or dark theme. Set on the main Ordo domain so that the choice applies on your school&#39;s address too.</td><td>1 year</td><td>Preference, first party</td></tr><tr><td>sidebar_state</td><td>Remembers whether the side navigation is open or closed.</td><td>7 days</td><td>Preference, first party</td></tr></tbody></table></div>\n<h3 id=\"3-2-local-storage-items\">3.2 Local storage items</h3>\n<div class=\"v2-scroll\" role=\"region\" tabindex=\"0\" aria-label=\"Table: Name, Purpose, Duration\"><table><thead><tr><th><strong>Name</strong></th><th><strong>Purpose</strong></th><th><strong>Duration</strong></th></tr></thead><tbody><tr><td>ems.token</td><td>Holds your sign-in token for your school&#39;s Ordo address, so that you stay signed in until you sign out or sign in on another device.</td><td>Until you sign out or sign in elsewhere</td></tr><tr><td>ems.support.expires</td><td>When an Ordo support session is open, holds the time it ends, so the screen can sign out on time.</td><td>Until the session ends</td></tr><tr><td>ordo:sidebar-collapsed</td><td>Remembers whether the side navigation is collapsed.</td><td>Until you clear browser data</td></tr><tr><td>ordo:dismissed-announcements</td><td>Remembers which service announcements you closed, so they do not reappear. Holds up to the last 20.</td><td>Until you clear browser data</td></tr><tr><td>ordo.platform.token</td><td>Holds the sign-in token of an Ordo team member in the Ordo operations console. Schools do not use it.</td><td>Up to 12 hours</td></tr><tr><td>ordo:theme</td><td>Older storage of the theme choice, read once so that earlier choices carry over.</td><td>Until you clear browser data</td></tr></tbody></table></div>\n<p>The application does not use cookies for sign-in. It uses a token held in local storage and sent in a request header. Because of this, clearing local storage signs you out.</p>\n<h2 id=\"4-items-on-the-marketing-website\">4. Items on the marketing website</h2>\n<p>The Ordo marketing website sets no cookies of its own. It keeps one item in your browser&#39;s session storage, listed below. If analytics, a scheduling tool or another script is added, this table must list it and the website must ask for consent first.</p>\n<div class=\"v2-scroll\" role=\"region\" tabindex=\"0\" aria-label=\"Table: Name, Set by, Purpose, Duration, Essential\"><table><thead><tr><th><strong>Name</strong></th><th><strong>Set by</strong></th><th><strong>Purpose</strong></th><th><strong>Duration</strong></th><th><strong>Essential</strong></th></tr></thead><tbody><tr><td>ordo-intro</td><td>Ordo website</td><td>Remembers that you have seen the opening animation, so it does not play again</td><td>Until you close the tab</td><td>No. It remembers a display choice and holds no personal data</td></tr></tbody></table></div>\n<p>If you have used the Ordo application or an earlier version of this website, your browser may also still hold the ordo-theme cookie described in section 3.1. This website does not use it. <mark>[Confirm any item set by the website&#39;s hosting provider.]</mark></p>\n<h2 id=\"5-third-parties\">5. Third parties</h2>\n<p>We do not allow advertising networks or social media plug-ins to set cookies through the application. If you follow a link from our website to another site, that site may set its own cookies. We have no control over them, and their own policies apply.</p>\n<h2 id=\"6-how-to-manage-cookies-and-storage\">6. How to manage cookies and storage</h2>\n<p>You can delete or block cookies and local storage in your browser settings. If you do, Ordo still works, but you will be signed out, and your theme and navigation choices will reset. Because the application uses a sign-in token held in local storage, clear &quot;site data&quot; for your school&#39;s address to remove it. Browser help pages explain how to do this for each browser.</p>\n<p>On a shared computer, sign out when you finish. Signing out deletes the token on our side as well as in your browser.</p>\n<h2 id=\"7-changes-to-this-policy\">7. Changes to this policy</h2>\n<p>We update this policy when we add, remove or change an item. The date at the top shows the current version.</p>\n<h2 id=\"8-contact\">8. Contact</h2>\n<p>Questions about this policy can go to <mark>[privacy contact email]</mark>.</p>\n"
} satisfies LegalPage;
