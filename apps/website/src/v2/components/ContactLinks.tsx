import { CONTACT_EMAIL, SOCIAL_LINKS } from "../content/site";

export function EmailLink({ className }: { className?: string }) {
  return (
    <a className={className} href={`mailto:${CONTACT_EMAIL}`}>
      {CONTACT_EMAIL}
    </a>
  );
}

export function SocialLinks({ className }: { className?: string }) {
  return (
    <ul className={className}>
      {SOCIAL_LINKS.map((link) => (
        <li key={link.label}>
          <a href={link.href} target="_blank" rel="noopener">
            {link.label}
          </a>
        </li>
      ))}
    </ul>
  );
}
