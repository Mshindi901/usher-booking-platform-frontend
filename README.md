# Elite Ushers frontend

Responsive React/Vite website for the Elite Ushers booking platform. The public home page lets clients browse active packages and request event bookings; team members sign in to role-specific admin, owner, or staff workspaces.

## Run locally

```bash
npm install
npm run dev
```

By default, the frontend uses `https://usher-booking-platform-backend.onrender.com/api`. To use another backend, set `VITE_API_BASE_URL` to its API base URL before starting or building the app.

## Available scripts

- `npm run dev` — start the Vite development server
- `npm run build` — create a production build in `dist/`
- `npm run lint` — run ESLint
- `npm run preview` — preview the production build locally
