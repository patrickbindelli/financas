---
status: superseded by ADR-0005
---

# TypeScript, Next.js, shadcn/ui and Supabase on Vercel

The app is built for two users who want something reliable, cheap to run and easy to change, using ready-made UI components. We chose TypeScript end to end: Next.js for the app, shadcn/ui for the tables, forms and charts (Recharts), and Supabase for both Postgres and email login, deployed to Vercel. All of this runs on free tiers. Supabase won over Neon because one service covers both the database and auth for exactly two accounts. Postgres keeps the data portable if we ever leave Supabase.
