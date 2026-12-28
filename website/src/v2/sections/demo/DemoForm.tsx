import { useEffect, useRef } from "react";
import { DEMO_REQUEST_PATH } from "@/lib/demo-request";
import { Button, LinkButton } from "../../components/Button";
import { EmailLink, SocialLinks } from "../../components/ContactLinks";
import { Field } from "../../components/Field";
import { SiteLink } from "../../components/SiteLink";
import type { DemoChoice } from "../../content/demo";
import { STUDENT_RANGES } from "../../content/plans";
import { answersAsEmail, goTo, useDemoForm, type DemoField } from "./useDemoForm";

export function DemoForm({ choice }: { choice: DemoChoice }) {
  const { form, answers, errors, status, change, submit } = useDemoForm(choice.kind);

  if (status === "sent") return <ThankYou email={answers.email.trim()} />;

  const bind = (name: DemoField) => ({ name, value: answers[name], error: errors[name], onChange: change });

  return (
    // method and action only matter if the form is sent before the page has
    // finished loading. They keep the answers out of the address.
    <form
      ref={form}
      className="v2-form v2-tone-mist"
      method="post"
      action={DEMO_REQUEST_PATH}
      noValidate
      onSubmit={submit}
    >
      <div className="v2-fields">
        <Field label="Your name" {...bind("name")} input={{ autoComplete: "name" }} />
        <Field label="Work email" {...bind("email")} input={{ type: "email", autoComplete: "email" }} />
        <Field label="Institution" {...bind("institution")} input={{ autoComplete: "organization" }} />
        <Field label="Your role" optional {...bind("role")} input={{ autoComplete: "organization-title" }} />
        <Field label="Phone" optional {...bind("phone")} input={{ type: "tel", autoComplete: "tel" }} />
        <Field
          label="Students"
          optional
          {...bind("students")}
          options={STUDENT_RANGES}
          placeholder="Choose a range"
        />
        <Field
          label="Anything we should know"
          optional={choice.kind !== "question"}
          wide
          multiline
          {...bind("message")}
        />
      </div>
      {/* Hidden from people; bots fill it in. */}
      <div className="v2-form-trap" aria-hidden="true">
        <label>
          Website
          <input
            name="website"
            tabIndex={-1}
            autoComplete="off"
            value={answers.website}
            onChange={(event) => change("website", event.target.value)}
          />
        </label>
      </div>
      <div role="alert">
        {status === "failed" && (
          <div className="v2-form-failed v2-tone-ink">
            <p className="v2-subtitle">We could not send that just now.</p>
            <p>
              Your answers are still here. Try again, or{" "}
              <a className="v2-inline-link" href={answersAsEmail(answers, choice.send)}>
                send them to us by email
              </a>
              . The address is <EmailLink className="v2-inline-link" />. You can also reach us here:
            </p>
            <SocialLinks className="v2-social" />
          </div>
        )}
      </div>
      <div className="v2-form-end">
        <p className="v2-small v2-soft">
          We use these details to reply to your request and to follow up. Read how in our{" "}
          <SiteLink className="v2-inline-link" path="/legal/privacy">
            Privacy Policy
          </SiteLink>
          . Please do not include student records or passwords.
        </p>
        <Button type="submit" look="signal" sending={status === "sending"}>
          {choice.send}
        </Button>
      </div>
    </form>
  );
}

/** Takes the form's place, and the keyboard's, once a request is in. */
function ThankYou({ email }: { email: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (heading.current) goTo(heading.current);
  }, []);
  return (
    <div className="v2-form v2-form-sent v2-tone-mist">
      <h2 ref={heading} tabIndex={-1} className="v2-title">
        Thank you. We have your request.
      </h2>
      <p className="v2-lead">
        We will reply to <strong>{email}</strong> within one working day.
      </p>
      <LinkButton path="/features">See the modules</LinkButton>
    </div>
  );
}
