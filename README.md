# Motospect — Intelligent Vehicle Inspection Platform (prototype)

Vehicle inspection platform with two roles. **Admin** creates the masters (vehicle categories with their templates) and inspector accounts, sees every inspection and downloads reports; admin can also book a job, send a report back for correction or review. **Inspector** starts a new inspection (or opens an assigned one), picks a template, fills it, previews the exact report pages and generates a PDF to download or share. Everything runs in the browser; data is stored in IndexedDB.

## Run

```bash
npm install
npm run dev        # http://localhost:5173  (also exposed on your LAN for phone testing)
npm run build      # type-check + production build to dist/
npm run preview    # serve the production build
```

## Demo accounts

| Role      | Email                     | Password        |
|-----------|---------------------------|-----------------|
| Admin     | admin@motospect.demo      | `Admin@123`     |
| Inspector | inspector@motospect.demo   | `Inspector@123` |

Prototype credentials only — authentication is checked in the browser.

## Stack

React 19 · Vite 7 · TypeScript · React Router 7 · Tailwind CSS 4 · Zustand · React Hook Form + Zod · Framer Motion · three.js (renders the intro video only) · Dexie (IndexedDB) · Lucide · Plus Jakarta Sans.

## Structure

```
src/
  app/            App shell, router, role guards
  layouts/        AdminLayout and InspectorLayout on the shared AppShell (header, bottom dock navigation)
  components/     ui kit, feedback (splash intro, toasts, confirm), vehicle SVGs
  features/       auth, bookings, inspections, categories (checklist editor), inspector (wizard),
                  damage-map, tyres, photographs, review, reports, inspectors
  data/           default categories (Car 195 checks, Bus, Two-wheeler), catalog, seed data, defaults
  services/       template (category checklists), scoring, remarks, validation, workflow, image, report, auth
  database/       Dexie schema + repositories (swap point for Supabase)
  store/          auth, app (toasts/confirm/sidebar), inspection UI state
  styles/         design tokens: light blue palette (#1455D9 primary, #101B3C navy, #F3F6FC canvas), 12–18 px corners
```

* **Admin-managed templates** — Admin → Categories: add sections and, inside them, four field types: **Checkpoint** (OK / Minor / Major / N/A), **Heading**, **Text** and **Photo**. Weights, mandatory / if-fitted, measurements, red flags and the required photo list are set there too. A section can also host a tool: documents panel, damage map, tyre gauge or OBD scan.
* **Inspector additions** — in any section the inspector can add their own heading, note or photo block.
* **Camera only** — inspection photos come from the live camera; there is no upload. App name, watermark, inspection ID, registration, inspector name and date-time are drawn into the pixels (`src/services/imageService.ts`).
* **PDF report** — laid out once in `src/features/reports/pdf/` and drawn both on screen and into the file, so the preview matches the download. Layout is Motospect's own "vehicle health passport" (navy spine, speedometer score, instrument strip, dotted-leader vehicle record, traffic-light checkpoints, numbered findings route, verification seal); it must not resemble the third-party sample report. No PDF library: vector pages with selectable Helvetica text and embedded JPEGs. **Share** hands the PDF file to the system share sheet, and downloads it where the browser cannot share files. Standard PDF fonts cover Latin text only; other scripts print as "?".
* **Refresh animation** — a shutter painted by `index.html` lifts once the app is ready.
* **Frozen per inspection** — each booking stores a copy of its category checklist. Assigned jobs pick up the latest version when the inspector starts; inspections in progress and generated reports never change underneath.
* **Defaults** — `src/data/inspectionTemplate.ts` and `src/data/defaultCategories.ts` only seed the first run.
* **Storage abstraction** — UI talks to `src/database/repositories/index.ts`; replace the Dexie implementations with Supabase ones implementing the same interfaces.
* **Scoring** — OK 10 / Minor 6 / Major 2, N/A excluded, weighted per checkpoint and per head. Red flags (flood, fire, structural, odometer, VIN) force *Not Recommended*. Thresholds, company details and report text live in `src/data/defaultSettings.ts`.

## Prototype limitations

* Data lives in this browser only (IndexedDB). Phone and laptop do not share data; report links open only on the device that created them, so share the PDF file itself.
* Authentication is simulated; there is no server-side authorization.
* The camera needs a secure context (HTTPS or `localhost`). Over a LAN IP on plain HTTP no photos can be taken.
* "Camera only" is enforced by the app, not tamper-proof: a determined user with developer tools or a virtual camera can get around it.
* Seeded demo inspections use illustrated placeholder photos marked "Demo image".
* To restore the original demo data, clear this site's storage in the browser (DevTools → Application → Clear site data) and reload.

## Sample report (prototype)

While `SAMPLE_REPORT` in `src/features/reports/sample/sampleReport.ts` is `true`, every report preview, download and share shows one made-up inspection, marked SAMPLE on every page. Saved inspections are not changed. Its pictures are photographs of one car in `public/sample/`, number plates covered, with pictures under every chapter; see `src/features/reports/sample/PHOTOS.md` for their source and the permission note. Set the switch to `false` to print real inspections.

## Design

Light, blue Motospect design for both roles: a bottom dock (`DriveDock.tsx`: Dashboard, Inspections, Reports, Clients, Templates, Settings, Support; admins also have Inspectors) on a dark strip, with a headlamp glow that slides to the chosen tab; phones show four tabs and a "More" sheet. The header holds the brand, greeting, notifications, date and account menu. Cards share a car-body shape; counts are speedometer dials, registrations are number plates. Page changes move the whole screen (View Transitions, `src/app/transitions.ts`; the whole screen fades out and the next fades in; browsers without them animate the page area only, with headlamp light trails along the top), coming back to the tab or window plays its own effect (`ReturnEffect.tsx`), and taps leave a tyre print. Shared pieces live in `src/components/layout` and `src/components/workspace` (stat cards, inspection table, dashboard blocks). All counts and lists come from the stored inspections; Clients are grouped from booking customers. 

**App colour.** The palette button (sign-in screen and both headers) offers 20 colours (`src/data/accents.ts`) and any custom one, darkened if needed so white text stays readable. The choice is kept per browser (`themeStore.ts`) and recolours the whole app, including the car on the splash, sign-in and dashboard: the films and the pictures in `public/brand/` (`npm run intro -- --brand`) are rendered in indigo and painted live by an SVG colour matrix (`CarPaint.tsx`; Safari gets a hue shift). Use the theme tokens (`accent`, `navy`, `brand-50` to `brand-700`) in new UI, not fixed blues. Reports always use the standard blue (`REPORT_COLOURS`).

## Brand intro

The film exists in a dark and a light studio (same car, drive and camera); the app plays the light one. `npm run intro` renders the dark one, `npm run intro -- --light` the light one (`*-light.*`). The sign-in page loops the same film beside the form.

The first load in each browser tab session plays a short intro: a 3D car drifts in with heavy tyre smoke, then the inspection tools appear around it (below it on phones). The drift is **pre-rendered video** (`public/intro/`, MP4 + WebM, landscape + portrait), so nothing is drawn live in 3D. The file is downloaded completely before it plays (no buffering pauses), and weak devices get a lighter 30 fps copy (`*-lite.mp4`). The overlays are CSS animations. If video cannot play smoothly (blocked autoplay, slow network, stalling or dropped frames, data saver, reduced motion) a still of the same car is shown. The app itself mounts after the intro. Tap or **Skip intro** to dismiss; public report links (`/reports/…`) and `?nosplash` skip it, `?splash` replays it.

To change the car or the drift, edit `tools/intro/`, run `npm run dev`, then `npm run intro` (needs Google Chrome; takes a few minutes). Rendering loads the GPU heavily, so do not judge smoothness while it runs.
