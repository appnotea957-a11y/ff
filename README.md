# TryFit Premium 3D Railway MVP

This is a Railway-ready rebuild of the virtual try-on app.

It deliberately avoids Prisma, Next.js, TypeScript, and external database setup.

## Stack

- Express API
- Vite + React UI
- Three.js / React Three Fiber 3D rendering
- JSON file persistence
- Local upload storage
- Railway Railpack deployment

## Railway deployment

Create one Railway service from this GitHub repo.

Railway commands are already in `railway.json`:

```bash
npm run build
npm run start
```

No database is required.

Optional variable:

```env
JWT_SECRET=replace-with-a-long-random-secret
```

## Features

- Premium dark studio UI
- Signup/login
- Avatar Studio with measurements and optional image uploads
- Wardrobe intake via title, URL, barcode, image, category, material, and intended fit
- 3D fitting room with interactive camera controls
- Template-based 3D avatar and garment rendering
- Fit heatmap rings for chest, waist, hips, shoulders
- Size recommendation engine
- Fit session history
- AI-ready module structure inside `server.js`

## Important note

This uses `data/db.json` and `data/uploads` for persistence. On Railway, this is acceptable for an MVP demo but not production-permanent across all redeploy scenarios. For production, move storage to PostgreSQL/Supabase and uploads to S3/R2.
