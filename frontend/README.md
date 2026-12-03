# Frontend — Sistema de Gestão de Eventos Acadêmicos

Interface React + Vite, separada do backend FastAPI.

## Desenvolvimento
```bash
npm install
cp .env.example .env
npm run dev
```

## Produção (Vercel)
- Root Directory: `frontend` (se esta pasta estiver dentro do repositório principal).
- Framework Preset: Vite.
- Build Command: `npm run build`.
- Output Directory: `dist`.
- Environment Variable: `VITE_API_URL=https://sistemaeventosacademicos-production.up.railway.app`

O backend precisa permitir via CORS o domínio de produção do frontend.
