> **Outdated:** parts of this document describe the old web app, which has been removed. See [README.md](README.md) for the current setup.

# Supabase Integration Setup Guide

## ✅ Completed Steps

1. **Frontend Setup**
   - ✅ Created `.env` with Supabase credentials
   - ✅ Installed `@supabase/supabase-js` package
   - ✅ Created Supabase client (`src/lib/supabase.ts`)
   - ✅ Created Auth Context with sign up/sign in/sign out (`src/lib/auth-context.tsx`)
   - ✅ Wrapped App with `AuthProvider` in `src/App.tsx`
   - ✅ Created `useApi` hook for authenticated API calls (`src/hooks/use-api.ts`)

2. **Backend Setup**
   - ✅ Created `.env` with Supabase credentials
   - ✅ Created Supabase client configuration (`backend/app/core/supabase.py`)
   - ✅ Token verification already implemented in `backend/app/core/security.py`
   - ✅ Auth routes ready in `backend/app/api/auth.py`

3. **Package Dependencies**
   - ✅ Frontend: `@supabase/supabase-js` installed
   - ✅ Backend: `supabase` already in requirements.txt

---

## 📋 Next Steps (REQUIRED)

### Step 1: Deploy Database Schema to Supabase

1. Go to your Supabase Dashboard: https://app.supabase.com
2. Navigate to your project: `vjvtjxbgyaeqyumcdfkg`
3. Go to **SQL Editor**
4. Click **New query**
5. Copy the entire contents of `backend/supabase_schema.sql`
6. Paste it into the SQL Editor
7. Click **Run**

**This will create:**
- `users` table (synced with Supabase Auth)
- `subscriptions` table
- `focus_sessions` table
- `habits` table
- `habit_logs` table
- `attention_scores` table
- `daily_reflections` table
- `notification_preferences` table
- All indexes and triggers

---

### Step 2: Update Backend Database Connection

1. Go to Supabase Dashboard → Your Project
2. Click **Settings** → **Database**
3. Find the **Connection string** section
4. Copy the **URI** connection string (PostgreSQL)
5. Extract the password from the connection string (or reset it)

6. Update `backend/.env`:
```env
DATABASE_URL=postgresql+asyncpg://postgres:[PASSWORD]@vjvtjxbgyaeqyumcdfkg.supabase.co:5432/postgres
DATABASE_URL_SYNC=postgresql://postgres:[PASSWORD]@vjvtjxbgyaeqyumcdfkg.supabase.co:5432/postgres
```

**Example:**
```env
DATABASE_URL=postgresql+asyncpg://postgres:YourPasswordHere@vjvtjxbgyaeqyumcdfkg.supabase.co:5432/postgres
```

---

### Step 3: Set Up Supabase Authentication

1. In Supabase Dashboard → **Authentication** → **Providers**
2. Enable **Email** provider (should be enabled by default)
3. Configure **Redirect URLs** in **URL Configuration**:
   - Add: `http://localhost:8080/auth/confirm`
   - Add: `http://localhost:8080` (for development)
   - Add: `https://yourdomain.com` (for production)

---

### Step 4: Set Up Row Level Security (RLS) - Optional but Recommended

In Supabase SQL Editor, run:

```sql
-- Enable RLS on all tables
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE focus_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE habits ENABLE ROW LEVEL SECURITY;
ALTER TABLE habit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE attention_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_reflections ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_preferences ENABLE ROW LEVEL SECURITY;

-- Allow users to read/update their own data
CREATE POLICY "Users can read own data" ON users
  FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Users can update own data" ON users
  FOR UPDATE USING (auth.uid() = id);

-- Similar policies for other tables...
```

---

## 🧪 Testing the Integration

### Frontend Testing

1. Start the development server:
```bash
npm run dev
```

2. Test Authentication:
   - Sign up with an email address
   - Check Supabase Dashboard → **Authentication** → **Users** to verify account created
   - Sign in with the created account
   - Sign out and verify session clears

3. Test API Integration:
   - After signing in, your session token will be automatically included in API requests via `useApi` hook

### Backend Testing

1. Start the backend:
```bash
cd backend
python -m uvicorn main:app --reload
```

2. Test the auth status endpoint:
```bash
curl http://localhost:8000/auth/status
```

3. Get a Supabase token and test a protected endpoint:
```bash
# Get token from frontend (check browser console: window.supabase.auth.session())
curl -H "Authorization: Bearer YOUR_TOKEN" http://localhost:8000/users/me
```

---

## 🔑 Environment Variables Reference

### Frontend (`.env`)
```env
VITE_SUPABASE_URL=https://vjvtjxbgyaeqyumcdfkg.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIs...
VITE_API_URL=http://localhost:8000
```

### Backend (`backend/.env`)
```env
SUPABASE_URL=https://vjvtjxbgyaeqyumcdfkg.supabase.co
SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIs...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIs...
SUPABASE_JWT_SECRET=super-secret-jwt-token-with-at-least-32-characters-long
DATABASE_URL=postgresql+asyncpg://postgres:PASSWORD@vjvtjxbgyaeqyumcdfkg.supabase.co:5432/postgres
```

---

## 📝 Code Usage Examples

### Frontend - Sign Up
```tsx
import { useAuth } from '@/lib/auth-context';

export function SignUpForm() {
  const { signUp, isLoading } = useAuth();

  const handleSubmit = async (email: string, password: string, name: string) => {
    try {
      await signUp(email, password, name);
      // Redirect to verification or login
    } catch (error) {
      console.error('Sign up failed:', error);
    }
  };

  return (
    // Your form JSX here
  );
}
```

### Frontend - Making API Calls
```tsx
import { useApi } from '@/hooks/use-api';
import { useEffect, useState } from 'react';

export function Dashboard() {
  const { call } = useApi();
  const [data, setData] = useState(null);

  useEffect(() => {
    call('/users/me').then(setData);
  }, [call]);

  return <div>{data && <p>Welcome {data.display_name}</p>}</div>;
}
```

### Backend - Protected Routes
```python
from app.api.deps import get_current_user

@router.get("/users/me")
async def get_profile(user: User = Depends(get_current_user)):
    """Get current user profile - requires Supabase token"""
    return user
```

---

## 🐛 Troubleshooting

### Issue: "Missing Supabase environment variables"
- **Solution**: Ensure `.env` file is created in project root and contains `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`

### Issue: Database connection refused (backend)
- **Solution**: Check that `DATABASE_URL` in `backend/.env` has correct password and the Supabase project is running

### Issue: Auth token invalid (401 Unauthorized)
- **Solution**: Verify `SUPABASE_JWT_SECRET` matches your Supabase project's JWT secret

### Issue: "Table 'users' does not exist"
- **Solution**: You haven't run the schema SQL yet. Complete Step 1 above.

### Issue: CORS errors when calling backend from frontend
- **Solution**: Update `CORS_ORIGINS` in `backend/.env` to include your frontend URL

---

## 📚 Additional Resources

- [Supabase Documentation](https://supabase.com/docs)
- [Supabase Auth Guide](https://supabase.com/docs/guides/auth)
- [Supabase JavaScript Client](https://supabase.com/docs/reference/javascript)
- [Supabase Python Client](https://supabase.com/docs/reference/python)

---

## ✨ Next Features to Implement

1. **Email Verification** - Supabase sends verification emails by default
2. **Password Reset** - Already set up in auth context
3. **Google OAuth** - Can be enabled in Supabase Auth providers
4. **Real-time Updates** - Use Supabase real-time subscriptions for focus sessions
5. **File Storage** - Use Supabase Storage for user photos/attachments

---

**Questions? Check the Supabase Dashboard error logs or reach out for support!**
