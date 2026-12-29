# Zen Monk

A native iOS and Android app for building focus: timed sessions, daily habits, app blocking, and an AI coach called the Monk.

- `mobile/`: the app (React Native, Expo)
- `backend/`: the API (FastAPI, Postgres on Supabase, Redis)

## Set up the database

In the Supabase SQL Editor, run these in order. Both are safe to run again.

1. `backend/supabase_schema.sql` creates the tables, or repairs ones made by an older version.
2. `backend/rls_policies.sql` sets who can read and change what.

## Set up the password reset email

The app asks for a code, but Supabase's default email only contains a link. In the Supabase dashboard, open the **Reset Password** email template (under Authentication) and replace the link with:

```html
<p>Your Zen Monk code is <strong>{{ .Token }}</strong></p>
```

## Run the backend

Needs Python 3.12 and Redis.

```bash
cd backend
pip install -r requirements.txt
cp .env.example .env            # then fill in your keys
uvicorn main:app --port 8000 --reload
```

`main.py` is the only server. `docker compose up` starts it together with Redis and the background worker.

## Run the app

```bash
cd mobile
npm install
cp .env.example .env            # then fill in your keys
npx expo run:android
```

App blocking needs this full build; it doesn't work in Expo Go. On a real phone, `localhost` means the phone itself, so set `EXPO_PUBLIC_API_URL` to your computer's network address or run `adb reverse tcp:8000 tcp:8000`.

## Check your changes

```bash
cd mobile && npm run typecheck && npm run lint && npm test
cd backend && pip install -r requirements-dev.txt && pytest
```

The backend tests start their own temporary Postgres and never touch your Supabase project.

## Release build (Android)

Create an upload key, then add these to `~/.gradle/gradle.properties`. Never commit them.

```
ZENFOCUS_UPLOAD_STORE_FILE=/path/to/upload.jks
ZENFOCUS_UPLOAD_STORE_PASSWORD=...
ZENFOCUS_UPLOAD_KEY_ALIAS=...
ZENFOCUS_UPLOAD_KEY_PASSWORD=...
```

Without them, a release build comes out unsigned.

Raise `android.versionCode` in `mobile/app.json`, then in `mobile/android`:

```
./gradlew bundleRelease     # app/build/outputs/bundle/release/app-release.aab, for Google Play
```

`store/README.md` has the store listing, the answers for Play Console's forms, and the release steps.

## Not available yet

- **App blocking on iPhone.** It needs Apple's Family Controls approval, an app picker and extension targets set up in Xcode.
- **Paying for Pro.** No payment provider is connected.
- **Server push notifications.** Reminders are scheduled on the phone instead.
