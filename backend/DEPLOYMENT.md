# Backend Deployment Guide

## ✅ Pre-Deployment Checklist

Your backend is now ready for Vercel deployment! Here's what's been prepared:

### 1. **Dependencies Installed** ✓
- ✅ All npm packages installed via `bun install`
- ✅ Prisma client generated
- ✅ node_modules folder present and complete

### 2. **Build Completed** ✓
- ✅ TypeScript compiled to JavaScript
- ✅ dist/ folder contains all built files
- ✅ Type checking passed without errors

### 3. **Configuration Files** ✓
- ✅ `vercel.json` - Vercel deployment configuration
- ✅ `.vercelignore` - Excludes unnecessary files from deployment
- ✅ `.env` - Environment variables (make sure to add these to Vercel dashboard)
- ✅ `package.json` - Scripts and dependencies configured

### 4. **Environment Variables** ⚠️
Your `.env` file contains these keys. **You must add them to Vercel:**

#### Required Variables:
> **Note**: Copy these from your local `.env` file. Never commit actual API keys to Git!

```
DATABASE_URL=<your-neon-database-url>
OPENROUTER_API_KEY=<your-openrouter-api-key>
OPENROUTER_MODEL=nvidia/nemotron-3.5-super-vl:free
OPENROUTER_FALLBACK_MODELS=google/gemma-4-31b-it:free,nvidia/nemotron-3-ultra-550b-a55b:free
GROQ_API_KEY=<your-groq-api-key>
VAPID_PUBLIC_KEY=<your-vapid-public-key>
VAPID_PRIVATE_KEY=<your-vapid-private-key>
VAPID_SUBJECT=https://localhost
LIVEKIT_URL=<your-livekit-websocket-url>
LIVEKIT_API_KEY=<your-livekit-api-key>
LIVEKIT_API_SECRET=<your-livekit-api-secret>
SYNTHESIA_API_KEY=<your-synthesia-api-key>
AGENT_SHARED_SECRET=<your-agent-shared-secret>
FISH_API_KEY=<your-fish-audio-api-key>
FISH_AGENT_ID=<your-fish-agent-id>
NEXT_PUBLIC_RUNWAY_CHARACTER_ID=<your-runway-character-id>
```

#### Optional Variables:
```
NODE_ENV=production
PORT=4000
CORS_ORIGIN=http://localhost:3000
CLERK_SECRET_KEY=(add if using Clerk authentication)
```

---

## 🚀 Deployment Steps

### Option 1: Deploy via Vercel CLI

1. **Install Vercel CLI** (if not already installed):
   ```bash
   npm i -g vercel
   ```

2. **Login to Vercel**:
   ```bash
   vercel login
   ```

3. **Deploy from backend folder**:
   ```bash
   cd backend
   vercel
   ```

4. **Follow the prompts**:
   - Set up and deploy? **Yes**
   - Which scope? Select your account
   - Link to existing project? **No** (first time) or **Yes** (subsequent deploys)
   - What's your project's name? **teman-backend**
   - In which directory is your code located? **./** (current directory)

5. **Add environment variables** via Vercel dashboard or CLI:
   ```bash
   vercel env add DATABASE_URL
   vercel env add OPENROUTER_API_KEY
   # ... add all other variables
   ```

6. **Deploy to production**:
   ```bash
   vercel --prod
   ```

### Option 2: Deploy via Vercel Dashboard

1. Go to [vercel.com](https://vercel.com)
2. Click **"Add New Project"**
3. Import your GitHub repository
4. Set **Root Directory** to `backend`
5. Add all environment variables in the "Environment Variables" section
6. Click **"Deploy"**

---

## 📋 Post-Deployment

### Verify Deployment:
1. Check your deployment URL (e.g., `https://teman-backend.vercel.app`)
2. Visit `/v1/health` to see health status
3. Check logs in Vercel dashboard for any errors

### Database Migration:
If you need to run migrations after deployment:
```bash
vercel env pull .env.production
bunx prisma migrate deploy
```

---

## 🔧 Troubleshooting

### Build Fails:
- Check Vercel build logs
- Ensure all environment variables are set
- Verify `bun.lock` is committed

### Runtime Errors:
- Check Vercel function logs
- Verify DATABASE_URL is accessible from Vercel's region (sin1 - Singapore)
- Check API key validity

### CORS Issues:
- Update CORS_ORIGIN in environment variables to match your frontend URL
- Example: `https://your-frontend.vercel.app`

---

## 📝 Notes

- **Region**: Deployment is configured for Singapore (sin1) - closest to Malaysia
- **Cron Jobs**: Reminders cron runs daily at 1:00 AM
- **Build Command**: `bun run build` compiles TypeScript
- **Start Command**: Vercel automatically uses the built files in `dist/`

---

## 🎯 Ready to Deploy!

Your backend folder is complete with:
- ✅ vercel.json configuration
- ✅ Built dist/ folder
- ✅ node_modules installed
- ✅ Environment variables documented
- ✅ .vercelignore to optimize deployment

Just run `vercel` from the backend folder or connect via Vercel dashboard!
