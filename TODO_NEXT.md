> **Outdated:** parts of this document describe the old web app, which has been removed. See [README.md](README.md) for the current setup.

# 🚀 Supabase Integration - ACTION ITEMS

## Your Credentials
- **Email**: bharathrockz.k@gmail.com
- **Supabase Project**: https://app.supabase.com
- **Project ID**: vjvtjxbgyaeqyumcdfkg

---

## ✅ Completed (By AI Assistant)

### Frontend Setup
- ✅ Created `.env` with Supabase credentials
- ✅ Installed `@supabase/supabase-js` package
- ✅ Created Supabase client configuration
- ✅ Built Auth Context with sign up/sign in/sign out
- ✅ Created Auth page with login/signup forms
- ✅ Added ProtectedRoute component for secure pages
- ✅ Created `useApi()` hook for authenticated API calls
- ✅ Wrapped app with AuthProvider

### Backend Setup
- ✅ Created `backend/.env` with Supabase credentials
- ✅ Created Supabase client configuration
- ✅ Configured token verification
- ✅ Set up protected endpoints with `get_current_user()`

### Documentation
- ✅ `SUPABASE_SETUP.md` - Detailed setup guide
- ✅ `INTEGRATION_COMPLETE.md` - Integration summary
- ✅ This checklist document

---

## ⚠️ YOUR ACTION ITEMS (REQUIRED)

### STEP 1: Deploy Database Schema
**Status**: ⏳ NOT DONE - YOU MUST COMPLETE THIS

1. Go to [Supabase Dashboard](https://app.supabase.com)
2. Login with: bharathrockz.k@gmail.com
3. Select project: `vjvtjxbgyaeqyumcdfkg`
4. Go to **SQL Editor** (left sidebar)
5. Click **New query**
6. Open file: `backend/supabase_schema.sql`
7. Copy ALL the SQL code
8. Paste into Supabase SQL Editor
9. Click **Run** button (top right)
10. ✅ Confirm success (should see "Query executed successfully")

**Why**: Creates all tables (users, focus_sessions, habits, etc.)

---

### STEP 2: Get Database Password
**Status**: ⏳ NOT DONE - YOU MUST COMPLETE THIS

1. In Supabase Dashboard, go to **Settings** (gear icon)
2. Click **Database** in sidebar
3. Scroll to **Connection string**
4. Look for the **URI** option (PostgreSQL)
5. Copy the connection string
6. Extract the password (between `://` and `@`)
7. Update `backend/.env`:
   ```env
   DATABASE_URL=postgresql+asyncpg://postgres:YOUR_PASSWORD@vjvtjxbgyaeqyumcdfkg.supabase.co:5432/postgres
   DATABASE_URL_SYNC=postgresql://postgres:YOUR_PASSWORD@vjvtjxbgyaeqyumcdfkg.supabase.co:5432/postgres
   ```

**Troubleshooting**: If unsure about password, reset it in Database settings

---

### STEP 3: Configure Auth Redirects
**Status**: ⏳ NOT DONE - FOR LOCAL TESTING

1. In Supabase Dashboard, go to **Authentication** (left sidebar)
2. Click **URL Configuration**
3. Add **Redirect URLs**:
   ```
   http://localhost:8080
   http://localhost:8080/auth/confirm
   ```
4. Save changes

**For Production**: Add your domain URLs later
- `https://your-domain.com`
- `https://your-domain.com/auth/callback`

---

## 🧪 Testing Instructions (After Steps 1-2)

### Start Frontend
```bash
# In project root
npm run dev
```
- Frontend opens at http://localhost:8080
- Should redirect to http://localhost:8080/auth (login page)

### Start Backend
```bash
# In another terminal
cd backend
python -m uvicorn main:app --reload
```
- Backend runs at http://localhost:8000
- Check API is responding: http://localhost:8000/docs

### Test Authentication Flow
1. Open http://localhost:8080 (auto-redirects to `/auth`)
2. Click "Create Account"
3. Fill form:
   - Name: "Test User"
   - Email: "test@example.com"
   - Password: "testpass123"
4. Click "Create Account"
5. Check [Supabase Dashboard](https://app.supabase.com/) → Authentication → Users
   - Should see your new user there ✅
6. Go back to http://localhost:8080
7. Click "Sign In"
8. Enter credentials
9. Should redirect to dashboard ✅

---

## 📝 Common Issues & Fixes

### Issue: "Missing Supabase environment variables"
**Fix**: 
- Restart frontend: `npm run dev`
- Verify `.env` file exists in project root
- Check all values are filled (not empty)

### Issue: Backend won't connect to database
**Fix**:
- Verify `DATABASE_URL` in `backend/.env` has correct password
- Check Supabase project is running (check dashboard)
- Try resetting database password in Supabase Settings

### Issue: "Users table does not exist"
**Fix**:
- You haven't run Step 1 yet
- Go to Supabase SQL Editor and run the schema SQL

### Issue: CORS error when calling backend from frontend
**Fix**:
- Check `backend/.env` has `CORS_ORIGINS=http://localhost:8080`
- Restart backend after changing

### Issue: "Invalid or expired token" (401 error)
**Fix**:
- Sign out and sign back in
- Verify backend can decode the token
- Check `SUPABASE_JWT_SECRET` is correct

---

## 🎯 After Completion

### You can now:
- ✅ Register new users (stored in Supabase)
- ✅ Sign in users (JWT tokens issued)
- ✅ Make authenticated API calls (token auto-included)
- ✅ Access user profiles in backend
- ✅ Store data in PostgreSQL (Supabase database)

### Next features to add:
- 📱 OAuth (Google, GitHub)
- 🔑 Password reset flow
- ✉️ Email verification
- 🔄 Real-time focus session updates
- 📄 User profile customization

---

## 📞 Troubleshooting Support

If you encounter errors:

1. **Check the full setup guide**: `SUPABASE_SETUP.md`
2. **Check integration summary**: `INTEGRATION_COMPLETE.md`
3. **View error logs**:
   - Frontend: Browser console (F12)
   - Backend: Terminal output
   - Supabase: Dashboard → Logs
4. **Common solutions in SUPABASE_SETUP.md** under "Troubleshooting"

---

## ✨ Summary

| Step | Status | Action |
|------|--------|--------|
| 1. Database Schema | ⏳ Pending | Run SQL in Supabase dashboard |
| 2. Database Password | ⏳ Pending | Get password, update `.env` |
| 3. Auth Redirects | ⏳ Pending | Add redirect URLs in Supabase |
| 4. Test Locally | ⏳ Pending | Run frontend + backend, test auth |

**Estimated Time**: 15-20 minutes

---

**Everything is ready to go! Follow the 4 action items above and your Supabase integration will be complete. 🚀**
