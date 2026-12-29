"""notify.py <.env.prod> <to> <subject> <body>: an email over the app's SMTP settings.

Doesn't use the app itself, which may be what's broken.
"""
import smtplib
import sys
from email.message import EmailMessage

path, to, subject, body = sys.argv[1:]
with open(path) as file:
    env = dict(line.strip().split("=", 1) for line in file if "=" in line and not line.startswith("#"))
env = {key: value.strip("'\"") for key, value in env.items()}
if not env.get("EMAIL_HOST") or not to:
    sys.exit("No email settings, so nobody was told.")

message = EmailMessage()
message["From"], message["To"], message["Subject"] = env["DEFAULT_FROM_EMAIL"], to, subject
message.set_content(body)
with smtplib.SMTP(env["EMAIL_HOST"], int(env.get("EMAIL_PORT", 587)), timeout=30) as smtp:
    if env.get("EMAIL_USE_TLS", "True").lower() == "true":
        smtp.starttls()
    if env.get("EMAIL_HOST_USER"):
        smtp.login(env["EMAIL_HOST_USER"], env["EMAIL_HOST_PASSWORD"])
    smtp.send_message(message)
