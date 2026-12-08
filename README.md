# Yash Malik — Developer Portfolio

Next.js 15 (App Router), TypeScript, Tailwind CSS, Framer Motion, React Three Fiber.

## Run locally
```bash
npm install
npm run dev     # http://localhost:3000
npm run build   # production build
npm start
```

## Update content
All content lives in `src/data/portfolio.ts`. Project case studies (StackTester, Voice AI Agent, Chef, Cropie) are the `projects` array there; add real repo/demo URLs to each project's `links` field and the buttons appear automatically. Showcase components live in `src/components/projects/`. The resume button points at `profile.resume` (`public/Yash_AiAgent.pdf`).

## Cinematic 3D background (`src/components/scene/`)
- `Backdrop.tsx`: fixed full-screen layer mounted once in `app/layout.tsx`, so the scene never resets while the page scrolls. Detects WebGL, quality tier and reduced motion; scroll-linked dimming; pause/play control.
- `Stage.tsx`: canvas, lighting, procedural reflection environment, bloom/vignette. `timeline.ts`: camera keyframes on a closed spline (seamless loop) and shared timing state. `CameraRig.tsx`: drives the camera.
- `Character.tsx` + `face.ts`: the character. The head is lofted from proportions measured on the portrait, with the portrait (`public/face.jpg`, a crop of the original) projected onto the face and the front of the hair; body animated with 2-bone IK (no external model). `Laptop.tsx` + `screens.ts`: canvas-texture screens, including the profile reveal. `Workspace.tsx`: desk, monitors, props, holograms.
- Review helpers (query string): `?t=45&freeze` jumps to and holds a moment in the loop, `?tier=high|medium|low` forces quality, `?cam=px,py,pz,tx,ty,tz,fov` pins the camera.

## Contact form
Without configuration the form opens your email client (mailto). To send directly, create a Formspree form
and set `NEXT_PUBLIC_FORM_ENDPOINT` in `.env.local` (see `.env.example`). Never put secret API keys in this variable.

## Deploy
Push to GitHub, import the repo on Vercel, add `NEXT_PUBLIC_FORM_ENDPOINT` if used, and deploy.
