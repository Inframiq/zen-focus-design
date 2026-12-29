# Google Play: listing, forms and release steps

Copy these into Play Console. They describe the app as it is now, so update them when it changes.

## Developer account

Register as an **organization**, with Inframiq as the developer name. Google asks for the company's D-U-N-S number, its legal name and address exactly as registered with D&B, a website, and a contact email and phone number it can verify. Google's rule of 12 testers for 14 days is written for personal accounts.

## Store listing

**App name:** Zen Monk: Focus & App Lock

**Short description** (80 characters at most)

> Lock distracting apps, focus in timed rounds, and build habits with an AI coach.

**Full description**

> Zen Monk helps you put the phone down and finish what you started.
>
> FOCUS LOCK
> Choose the social apps that pull you in and how long to lock them. If you open one, a calm screen takes its place. To unlock early, you explain why to the Monk first.
>
> FOCUS TIMER
> Wind the dial, work a round, take a break. Set 1 to 60 minutes and up to 8 rounds. It rings on time, even if the app is closed.
>
> THE MONK
> An AI coach that helps you notice what distracts you, in a few plain sentences. 3 messages a day. It can be wrong, and it isn't a substitute for professional help.
>
> HABITS
> Plan daily habits, get a reminder before each one, and add them to your phone's calendar if you like.
>
> PROGRESS
> See your streak, your focus minutes, and how often you opened social apps today.
>
> ACCESSIBILITY PERMISSION
> Zen Monk uses Android's AccessibilityService API to see which app is on your screen. It uses this to cover apps you lock, and to count how many times a day you open social media apps. The daily count is saved in your account. It doesn't read what's inside your apps. The permission is optional, and Zen Monk asks for your agreement first.
>
> No ads. You need a free account.

**Category:** Productivity

**Graphics:** `icon-512.png`, `feature-graphic-1024x500.png`, and 2 to 8 phone screenshots.

## App content forms

**Privacy policy:** `https://zen-monk-api.onrender.com/privacy`

**App access:** choose "restricted", and give reviewers the email and password of a test account. Create it with an address you own and finish onboarding first.

**Ads:** no.

**Target audience:** 13 and over. Not designed for children. (In India, the data protection act asks for a parent's consent below 18. Choosing 18 and over avoids that question.)

**Content rating:** utility or productivity. No violence, sex, gambling or drugs. Users can't talk to each other. Say yes if asked about AI-generated content.

**Health apps:** if asked, not a medical app. Declare stress management or similar only if you market it that way.

### Data safety

Collects data: yes. Encrypted while sent: yes. Users can ask for deletion: yes, `https://zen-monk-api.onrender.com/delete-account`.

Google doesn't count processing by your own service providers (Supabase, Render, Anthropic) as "sharing", so sharing is no.

| Data type | What it is | Required? | Purpose |
|---|---|---|---|
| Name | Display name | Required | Account, app functionality |
| Email address | Sign-in | Required | Account |
| User IDs | Account ID | Required | Account |
| Other personal info | Age, gender, occupation, work hours | Optional | Personalisation |
| App interactions | Focus sessions, locks, habits, daily count of social app opens | Count is optional | App functionality, analytics |
| Other in-app messages | Messages to the Monk, unlock reasons, reported replies | Optional | App functionality |
| Crash logs, diagnostics | Error reports | Required | Analytics |

Calendar: not collected, as it never leaves the phone. Installed apps: the list stays on the phone, but the apps a user locks are saved, so declare **Installed apps** as optional, for app functionality.

### Accessibility declaration

- **Is it an accessibility tool?** No.
- **Why it's used:** app functionality.
- **Description:** "Zen Monk is a focus app. When the user starts a Focus Lock, the service detects that a locked app is in front and covers it with our own screen. While a lock is on, it also detects taps on home screen icons, to cover a locked app sooner. It also counts how many times a day social media apps are opened, which is shown to the user as distractions. Only that daily number is sent to our server. The service can't retrieve window content (canRetrieveWindowContent is false), performs no actions for the user, changes no settings and doesn't prevent uninstalling."
- **Video** (upload to YouTube as unlisted), recorded with the version you submit:
  1. Open Zen Monk and go to Focus Lock.
  2. Tap "Enable Accessibility Service" and let the full disclosure be read, scrolling to the end.
  3. Tap **No thanks**, and show that the app still works.
  4. Open the disclosure again and tap **I agree**. Turn the service on in Android's settings.
  5. Lock an app, open it, and show the screen that covers it.

### Other permissions

- **Exact alarms (`USE_EXACT_ALARM`):** the app has a focus timer that must ring on time.
- **Usage access (`PACKAGE_USAGE_STATS`):** optional. Used only during a Focus Lock to see sooner that a locked app is opening. Not stored or sent.

## Before the first release

1. **Database:** in Supabase's SQL Editor run `backend/supabase_schema.sql`, then `backend/rls_policies.sql`. Both can be run again safely. This adds the table for reported replies.
2. **Render:** `render.yaml` sets `SUPPORT_EMAIL` and `DEVELOPER_NAME`. The name must match the one on Google Play. Push to `main`, and check in the Render dashboard that both arrived. Open `/privacy` and `/delete-account` and delete a test account with the second one.
3. **Supabase email:** set up your own SMTP sender. The built-in one is only meant for testing and allows very few emails an hour. The Reset Password template must contain `{{ .Token }}`, which the deletion page also uses.
4. **Hosting:** the free Render server sleeps when idle. Use a paid plan, or make sure the outside job that opens `/health` is running.
5. **Spending limit:** set a monthly limit for the API key in the Claude Console.

## Every release

1. Raise `android.versionCode` in `mobile/app.json`, and `version` if users should see a new number.
2. Run the checks in the main README.
3. In `mobile/android`, run `./gradlew bundleRelease` and upload `app/build/outputs/bundle/release/app-release.aab`.
4. Release to internal testing first, install it from Play, then promote it.

## After release

- **Reported replies:** look at the `ai_reports` table in Supabase regularly. Google expects reports to be acted on.
- **Errors:** search Render's logs for `ERROR:client`. Crashes are in Play Console under Android vitals.
