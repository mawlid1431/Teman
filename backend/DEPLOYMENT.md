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
Your `.env` file contains API keys. **You must add them to Vercel dashboard manually.**

#### How to get your variables:
1. Copy values from your local `backend/.env` file
2. Add them to Vercel dashboard under Project Settings → Environment Variables

#### Required Variables:
- `DATABASE_URL` - Your Neon PostgreSQL connection string
- `OPENROUTER_API_KEY` - OpenRouter API key for AI models
- `OPENROUTER_MODEL` - Model to use (default: nvidia/nemotron-3.5-super-vl:free)
- `OPENROUTER_FALLBACK_MODELS` - Backup models if primary is busy
- `GROQ_API_KEY` - Groq API key (optional)
- `FISH_API_KEY` - Fish Audio API key
- `FISH_AGENT_ID` - Fish Audio agent ID
- `LIVEKIT_URL` - LiveKit WebSocket URL
- `LIVEKIT_API_KEY` - LiveKit API key
- `LIVEKIT_API_SECRET` - LiveKit API secret
- `SYNTHESIA_API_KEY` - Synthesia API key
- `AGENT_SHARED_SECRET` - Agent authentication secret
- `VAPID_PUBLIC_KEY` - Web push public key
- `VAPID_PRIVATE_KEY` - Web push private key
- `VAPID_SUBJECT` - Web push subject URL

#### Optional Variables:
- `NODE_ENV=production`
- `PORT=4000`
- `CORS_ORIGIN` - Your frontend URL (e.g., https://your-frontend.vercel.app)
- `CLERK_SECRET_KEY` - If using Clerk authentication

---

## 🚀 Deployment Steps

### Option 1: Automatic Deployment (Recommended)

Since your Vercel is already connected to GitHub:

1. **Push your code** (already done! ✅)
2. **Vercel automatically deploys** when it detects the push
3. **Check Vercel dashboard** to see the deployment progress
4. **Add environment variables** in Vercel dashboard if not already added

### Option 2: Manual Deployment via Vercel CLI

1. **Navigate to backend folder**:
   ```bash
   cd backend
   ```

2. **Deploy**:
   ```bash
   vercel
   ```

3. **Follow the prompts**:
   - Set up and deploy? **Yes**
   - Which scope? Select your account
   - Link to existing project? **Yes** (if project exists) or **No** (first time)
   - What's your project's name? **teman-backend**

4. **Deploy to production**:
   ```bash
   vercel --prod
   ```

### Option 3: Redeploy Latest

If you need to trigger a fresh deployment:

```bash
cd backend
vercel --prod
```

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

### "Cannot find module" errors:
- Ensure all dependencies are in `package.json`
- Run `bun install` locally to verify
- Check if Vercel build logs show successful installation

---

## 📝 Notes

- **Region**: Deployment is configured for Singapore (sin1) - closest to Malaysia
- **Cron Jobs**: Reminders cron runs daily at 1:00 AM
- **Build Command**: `bun run build` compiles TypeScript
- **Start Command**: Vercel automatically uses the built files in `dist/`
- **Framework**: NestJS with Bun runtime

---

## 🎯 Ready to Deploy!

Your backend folder is complete with:
- ✅ vercel.json configuration
- ✅ Built dist/ folder
- ✅ node_modules installed
- ✅ Environment variables documented
- ✅ .vercelignore to optimize deployment
- ✅ Code pushed to GitHub

**Vercel should automatically deploy when you push to main branch!**

Check your Vercel dashboard for deployment status.
