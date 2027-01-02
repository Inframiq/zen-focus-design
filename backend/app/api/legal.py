"""
The two web pages Google Play requires: the privacy policy, and a way to delete an
account without the app. Keep the policy true: change it whenever the app starts
collecting, sending or storing something else.
"""
import hashlib
import logging
import uuid
from html import escape

import httpx
from fastapi import APIRouter, Depends, Form, HTTPException, Request
from fastapi.responses import HTMLResponse
from redis.asyncio import Redis
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_db
from app.core.limiter import limiter, visitor_address
from app.core.redis import get_redis
from app.services.account_service import delete_account

router = APIRouter()
logger = logging.getLogger(__name__)

MAX_CODE_TRIES = 5  # per email address and hour

STYLE = """
body{margin:0;background:#F8F6F3;color:#171534;font:16px/1.65 system-ui,sans-serif}
main{max-width:680px;margin:0 auto;padding:40px 20px 64px}
h1{font-size:30px;line-height:1.2;margin:0 0 8px}h2{font-size:20px;margin:32px 0 8px}
p,li{color:#4A4860}a{color:#221B6B}
label{display:block;font-weight:600;margin:20px 0 6px}
input{width:100%;box-sizing:border-box;padding:14px;font:inherit;border:1px solid #B9AFA3;border-radius:12px;background:#fff}
button{margin-top:16px;padding:14px 22px;font:inherit;font-weight:600;color:#fff;background:#221B6B;border:0;border-radius:12px}
button.danger{background:#B42318}.note{padding:14px 16px;background:#F5F0E8;border:1px solid #E3DAD0;border-radius:12px}
"""


def page(title: str, body: str, status_code: int = 200) -> HTMLResponse:
    return HTMLResponse(
        f'<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">'
        f'<meta name="viewport" content="width=device-width,initial-scale=1">'
        f"<title>{title} - Zen Monk</title><style>{STYLE}</style></head><body><main>{body}</main></body></html>",
        status_code=status_code,
        headers={
            "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; "
                                       "form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
            "Referrer-Policy": "no-referrer",
        },
    )


def contact() -> str:
    if not settings.SUPPORT_EMAIL:
        return ""
    email = escape(settings.SUPPORT_EMAIL)
    return f'<h2>Contact</h2><p>Questions or requests about your data: <a href="mailto:{email}">{email}</a>.</p>'


def developer() -> str:
    return f" The app is made by {escape(settings.DEVELOPER_NAME)}." if settings.DEVELOPER_NAME else ""


@router.get("/privacy", response_class=HTMLResponse)
async def privacy():
    return page("Privacy policy", f"""
<h1>Zen Monk privacy policy</h1>
<p>Last updated: 29 December 2026.{developer()}</p>
<p>Zen Monk helps you focus. We don't show ads, and we don't sell your data.</p>

<h2>What we store in your account</h2>
<ul>
<li><strong>Sign-in:</strong> your email address, and your password in a scrambled form we can't read.</li>
<li><strong>Profile:</strong> your name, and if you enter them, your age, gender, occupation, work hours and daily
focus goal. Also your time zone and discipline mode.</li>
<li><strong>Activity:</strong> your focus sessions, habits and the days you completed them, focus locks (which apps,
how long, and the reason you give for unlocking early), your scores, and how many AI messages you sent today.</li>
<li><strong>Social app opens:</strong> one number per day, only if you agree to the accessibility permission.</li>
<li><strong>Reports:</strong> any AI reply you report, and the reason you chose.</li>
</ul>

<h2>Accessibility permission (Android)</h2>
<p>Zen Monk uses Android's AccessibilityService API to block apps. It is off until you agree in the app and turn it
on in Android's settings. It lets Zen Monk see which app is on the screen, so that it can:</p>
<ul>
<li>cover an app you locked, during a focus lock. While a lock is on it also notices taps on your home screen, to
cover a locked app straight away;</li>
<li>count how many times a day you open social media apps, even with no lock on and when Zen Monk is closed.</li>
</ul>
<p>It doesn't read messages, passwords, or anything else inside other apps. The daily count is sent to your account.
Which apps you opened, and when, stays on your phone and isn't kept.</p>

<h2>Usage access (Android, optional)</h2>
<p>If you turn it on, Zen Monk uses it during a lock to see sooner that a locked app is opening. This is not stored
or sent anywhere.</p>

<h2>What stays on your phone</h2>
<p>Your chat history with the Monk, daily reflections, reminders, and the list of social apps you have installed.
If you turn on calendar sync, Zen Monk writes your habits to the calendar on your phone, and we don't
receive your calendar.</p>

<h2>The Monk is an AI</h2>
<p>When you write to the Monk, your message and the recent conversation are sent through our server to Anthropic,
which writes the reply. The same happens with the reason you give for unlocking early, along with the apps you locked
and for how long. We don't send your name or email address with it, so please don't write anything you want to keep
secret. The Monk can be wrong, and it is not medical advice.</p>

<h2>Who processes data for us</h2>
<ul>
<li>Supabase: sign-in and database</li>
<li>Render: our server</li>
<li>Anthropic: AI replies</li>
</ul>
<p>They may process data in countries other than yours. We otherwise share data only if the law requires it.</p>

<h2>Error reports</h2>
<p>If something fails, the app sends us a technical description of the error, the app version and the Android
version. It has no name or email address attached. Our server's log also records requests for a short time.</p>

<h2>Security</h2>
<p>Data is encrypted while it is sent, and your sign-in is kept in your phone's secure storage.</p>

<h2>Keeping and deleting your data</h2>
<p>We keep your data until you delete your account. You can do that in the app, under Profile, your name, Delete
Account, or <a href="/delete-account">on this page</a>. It is erased from our database straight away. Copies in our
providers' backups and logs disappear when those expire. You can see and correct your profile in the app.</p>

<h2>Children</h2>
<p>Zen Monk is not for children under 13.</p>

<h2>Changes</h2>
<p>If this policy changes, the new version will be on this page with a new date.</p>
{contact()}""")


def deletion_start(note: str = "", status_code: int = 200) -> HTMLResponse:
    return page("Delete your account", f"""
<h1>Delete your Zen Monk account</h1>
<p>In the app: open Profile, tap your name, then Delete Account. If you no longer have the app, do it here.</p>
{f'<p class="note" role="alert">{note}</p>' if note else ""}
<form method="post" action="/delete-account/code">
<label for="email">Email address of your account</label>
<input id="email" name="email" type="email" autocomplete="email" maxlength="254" required>
<button>Email me a code</button>
</form>
<h2>What is deleted</h2>
<p>Your sign-in, profile, focus sessions, habits, focus locks, scores and reports, straight away and for good.
Copies in backups disappear when those expire. Data on your phone goes when you uninstall the app.</p>
<p><a href="/privacy">Privacy policy</a></p>
{contact()}""", status_code)


def deletion_code(email: str, note: str, status_code: int = 200) -> HTMLResponse:
    return page("Delete your account", f"""
<h1>Enter your code</h1>
<p class="note" role="status">{note}</p>
<form method="post" action="/delete-account">
<input type="hidden" name="email" value="{escape(email, quote=True)}">
<label for="code">Code from the email</label>
<input id="code" name="code" autocomplete="one-time-code" inputmode="numeric" maxlength="12" required>
<button class="danger">Delete my account for good</button>
</form>
<p>This can't be undone. <a href="/delete-account">Start again</a></p>""", status_code)


async def supabase_auth(path: str, body: dict) -> httpx.Response:
    async with httpx.AsyncClient(timeout=15) as http:
        return await http.post(
            f"{settings.SUPABASE_URL.rstrip('/')}/auth/v1/{path}",
            json=body,
            headers={"apikey": settings.SUPABASE_ANON_KEY},
        )


@router.get("/delete-account", response_class=HTMLResponse)
async def delete_account_page():
    return deletion_start()


@router.post("/delete-account/code", response_class=HTMLResponse)
@limiter.limit("20/minute", key_func=visitor_address)
async def send_deletion_code(request: Request, email: str = Form(max_length=254)):
    email = email.strip().lower()
    try:
        # The password reset email, as it already carries a code
        resp = await supabase_auth("recover", {"email": email})
    except httpx.HTTPError:
        logger.exception("Could not reach Supabase for a deletion code")
        return deletion_start("The email couldn't be sent. Please try again in a few minutes.", 503)
    if resp.status_code == 429 or resp.status_code >= 500:
        logger.error("Deletion code not sent: Supabase answered %s", resp.status_code)
        return deletion_start("Too many emails were sent recently. Please try again later.", 503)
    # The same answer either way, so this page can't be used to find out who has an account
    return deletion_code(email, "If that address has an account, we've emailed it a code. "
                                "The email may talk about resetting a password: the code is the same.")


@router.post("/delete-account", response_class=HTMLResponse)
@limiter.limit("20/minute", key_func=visitor_address)
async def confirm_deletion(
    request: Request,
    email: str = Form(max_length=254),
    code: str = Form(max_length=20),
    db: AsyncSession = Depends(get_db),
    redis: Redis = Depends(get_redis),
):
    email = email.strip().lower()
    key = f"deletion_tries:{hashlib.sha256(email.encode()).hexdigest()}"
    tries = await redis.incr(key)
    if tries == 1:
        await redis.expire(key, 3600)
    if tries > MAX_CODE_TRIES:
        return deletion_start("Too many wrong codes. Please try again in an hour.", 429)

    try:
        resp = await supabase_auth("verify", {"type": "recovery", "email": email, "token": code.strip()})
        user_id = uuid.UUID(resp.json()["user"]["id"]) if resp.status_code == 200 else None
    except (httpx.HTTPError, ValueError, KeyError, TypeError):
        logger.exception("Could not check a deletion code")
        return deletion_code(email, "Something went wrong. Please try again in a few minutes.", 503)
    if user_id is None:
        return deletion_code(email, "That code is wrong or has expired.", 400)

    try:
        await delete_account(db, user_id)
    except HTTPException:
        # The code is used up by now
        return deletion_start("Your account couldn't be deleted. Please ask for a new code and try again.", 502)
    return page("Account deleted", "<h1>Your account is deleted</h1>"
                "<p>Everything stored in it has been erased. You can uninstall the app.</p>")
