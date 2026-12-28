# HalalPath - New Update Code Guide

This guide describes the repository with the current working-tree implementation after the budget and ingredient-checker upgrades. It is based on source code and test runs, not only the README.

## 1. Executive summary

HalalPath is a React/Vite travel application wrapped by an Express server and optionally packaged with Capacitor for Android. It provides account-based access, trip setup, AI itinerary suggestions, place discovery, itinerary editing, transit routing, budgets, prayer-time support, itinerary sharing/import, and a new packaged-ingredient checker.

The major update from the earlier baseline (`258e005`) is:

- A vision-first **Ingredients** tab that sends compressed photos to Gemini, with automatic Tesseract offline fallback.
- Local OCR parsing that isolates `原材料名`, filters packaging noise and grammar particles, and separates unknown text into `unrecognized`.
- A three-part budget model: fixed target caps, live itinerary-planned totals, and live actual expenses.
- A 1-tap **Log as Spent** expense action from priced itinerary activities.
- The new local OCR/classification utility at [ingredientChecker.ts](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/src/utils/ingredientChecker.ts).
- A redesigned AI travel assistant with region, budget, and time controls.
- A redesigned trip setup flow.
- A smaller itinerary component and removal of the old alternatives and fallback implementations.
- Improved API URL normalization for web and Android deployments.
- Added Google Maps transit directions support.
- Added tests for the ingredient checker, AI requests, API URL handling, route optimization, and budget behavior.

## 2. Repository map

| Area | Important files | Responsibility |
|---|---|---|
| Frontend entry | [main.tsx](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/src/main.tsx), [App.tsx](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/src/App.tsx) | Boot React, detect shared itineraries, authenticate, load account data, render tabs and overlays |
| Screens | [src/components/](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/src/components/) | Dashboard, Explore, Itinerary, Prayer, Budget, AI chat, profile, sharing, trip setup, ingredients |
| Shared state types | [types.ts](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/src/types.ts), [data.ts](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/src/data.ts) | Activities, places, trips, expenses, transit routes, initial itinerary |
| Client utilities | [src/utils/](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/src/utils/) | API/auth calls, Gemini calls, dates, budgets, walking optimization, route optimization, OCR classification |
| Express backend | [server.js](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/server.js) | AI endpoints, Google Places/Routes proxies, static app serving |
| Accounts | [auth.js](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/auth.js), [database.js](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/database.js) | Signup, login, sessions, reset links, SQLite/PostgreSQL |
| Sharing | [shareRoutes.js](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/shareRoutes.js) | Public/shared itinerary snapshots |
| Transit | [transitRoutes.js](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/transitRoutes.js) | Google Routes request and response conversion |
| Android | [capacitor.config.ts](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/capacitor.config.ts), [android/](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/android/) | Capacitor Android wrapper and Gradle project |
| Tests | [tests/](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/tests/) | Unit/integration tests for auth, imports, scheduling, routes, AI/API, dashboard, and ingredients |

## 3. Architecture

```mermaid
flowchart LR
    U[Traveler in Browser or Android] --> R[React 19 UI]
    R --> LS[Account-namespaced localStorage]
    R --> E[Express 4 API]
    E --> DB[(SQLite or PostgreSQL)]
    E --> G[Gemini API]
    E --> P[Google Places API]
    E --> T[Google Routes API]
    E --> SMTP[SMTP provider]
    R -->|Custom Android server URL| E
```

Key architectural decisions:

- React owns the visible application state and account-namespaced browser storage.
- Express owns provider API keys and database operations.
- Browser code does not contain the Gemini or Google Maps API key.
- SQLite is the default local database; `DATABASE_URL` switches to PostgreSQL.
- Android can use a build-time API URL or a runtime **Server Connection Settings** URL.
- Shared itinerary pages use `main.tsx` routing for `/share/:id` and do not enter the normal authenticated app shell.

## 4. Startup flow

1. [main.tsx](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/src/main.tsx:1) initializes global error handling.
2. It checks `/share/<id>` from `window.location.pathname`.
3. Shared links render [SharedItineraryPage.tsx](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/src/components/SharedItineraryPage.tsx); normal URLs render [App.tsx](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/src/App.tsx:203).
4. `App` first restores the current account/session.
5. Account data is loaded from browser storage using `halalpath:<account-id>:<key>`.
6. Before the main UI appears, the app requires trip storage to finish loading and then shows Trip Setup if it has not been completed.
7. Auth failures offer **Continue Offline as Guest** or retrying the account service.

The bottom navigation state is `home`, `explore`, `itinerary`, or `ingredients`. Prayer and budget screens are separate full-screen sub-screens controlled by `subScreen`.

## 5. Major features

### Accounts and profiles

- Signup, login, logout, remembered sessions, profile updates, avatar storage, and password reset are registered through [auth.js](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/auth.js).
- Passwords use server-side hashing and session secrets are not returned to normal browser state.
- SQLite and PostgreSQL adapters are selected in [database.js](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/database.js).
- Itinerary, budgets, expenses, and transit origins remain browser-local and account-namespaced.
- Guest mode has a user object but does not synchronize server-side account data.

### Trip setup

[TripSetup.tsx](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/src/components/TripSetup.tsx:43) uses three stages:

1. Choose destinations and dates.
2. Choose interests, budget, and available start/end times.
3. Generate an AI plan or start with an empty itinerary.

The plan-generation function calls the AI chat endpoint with `planningMode: 'itinerary'`. It asks for 4-5 activities for each trip day. The returned activities receive a day number and are shown before saving.

If a previous itinerary exists, the user must confirm whether to replace it and whether to retain the previous trip in saved trips.

### AI travel consultant

[AiChatAssistant.tsx](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/src/components/AiChatAssistant.tsx) has:

- A Japan-region selector.
- A keyword/interests field.
- Daily budget and available-hour inputs.
- Conversation history.
- Up to three generated activities for ordinary one-day requests.
- Retry state for failed requests.
- Multi-selection and reordering of suggestions before adding them.

[aiService.ts](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/src/utils/aiService.ts:72) validates the response before React receives it. The backend enforces the length, history, and model response shape in [server.js](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/server.js:87).

### Ingredient checker

The screen is [IngredientChecker.tsx](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/src/components/IngredientChecker.tsx:36).

Primary online flow:

1. The selected photo must be an image no larger than 12 MB.
2. [IngredientChecker.tsx](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/src/components/IngredientChecker.tsx) creates an offscreen canvas preview, resizes the image to a maximum width or height of 1024 px, and exports JPEG at quality `0.8`.
3. The compressed base64 JPEG and MIME type are sent to `POST /api/ai/ingredient-review`.
4. Gemini 2.5 Flash receives the image and a strict JSON prompt that reads only `原材料名` or `INGREDIENTS`, ignoring brands, nutrition, instructions, and recycling symbols.
5. Gemini returns `rawText`, `overallStatus`, and structured `jp`/`en`/`status`/`reason` items.
6. The raw text becomes editable and the structured items render as classification cards.

Automatic offline fallback:

1. Network, timeout, 429 quota, 5xx, invalid-response, or vision-request failures trigger **"Switched to on-device offline scanner"**.
2. Tesseract dynamically loads the Japanese model and uses sparse-text recognition.
3. [ingredientChecker.ts](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/src/utils/ingredientChecker.ts) slices text after `原材料名` and before nutrition or packaging footers.
4. It splits on Japanese separators while preserving parenthetical groups.
5. Grammar particles and known packaging noise are removed.
6. Unknown tokens are marked `unrecognized`, not `shubhah`, and appear in a collapsed review section.

The utility is [ingredientChecker.ts](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/src/utils/ingredientChecker.ts:135).

Classification levels:

- **Likely halal**: matches a plant, sugar, starch, water, mineral, or synthetic keyword.
- **Shubhah**: only known ambiguous ingredients such as gelatin, emulsifier, shortening, glycerin, rennet, unspecified animal fat, and source-unclear seasonings.
- **Haram**: explicit pork-derived terms or direct alcohol terms.
- **Unrecognized**: OCR noise or unknown fragments that require manual review.

The result is advisory, not a halal certification or religious ruling.

### Itinerary

[Itinerary.tsx](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/src/components/Itinerary.tsx) handles:

- Day selection and day counts.
- Manual activity creation and editing.
- Time and cost validation.
- Activity conflicts and overlap splitting.
- Prayer-break suggestions.
- Google Maps stop routes.
- Transit route search.
- Walking-order optimization.
- Nearby mosque/restaurant suggestions.
- File import and trip saving.

Transit routes use [transitRoutes.js](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/transitRoutes.js) to request train/subway routes from Google Routes and convert supported legs.

Walking optimization uses [walkingItineraryOptimizer.ts](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/src/utils/walkingItineraryOptimizer.ts): it orders flexible coordinate-backed stops without moving prayer/transit/fixed-time stops and estimates added walking time.

### Explore

Explore searches Google Places through the Express proxy. It defaults the search prefecture from the trip destination or itinerary and allows quick prefecture/location changes.

Place details include editorial summaries, opening hours, price information, photos, and attribution when Google supplies them. Prices are treated as estimates and must be confirmed.

### Budget

[budgetPlanning.ts](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/src/utils/budgetPlanning.ts) now separates three metrics:

- `targetCap`: fixed user limits in `budget-plan`. The existing `budgetPlan` localStorage key remains backward-compatible.
- `plannedTotal`: live sum of itinerary estimates across Food, Entry ticket, Shopping, and Public transport.
- `actualTotal`: live sum of entries in `budget-expenses`.

Category mapping:

- Dining and Halal Food → Food.
- Sightseeing and Prayer → Entry ticket.
- Shopping → Shopping.
- Transit → Public transport using `transportFare` when present, otherwise `costAmount`.

The summary helpers calculate `planVariance = target - planned` and `spendVariance = target - actual`. Plan status is `under` at zero or above and `over` below zero. Actual spend status is `safe` below 80%, `near-limit` from 80% through 100%, and `over` above 100%.

Target caps do not change automatically when itinerary items are added, edited, or deleted. The itinerary, budget screen, and dashboard calculate live planned/actual totals from React state.

Activity edits and expenses are separate concepts: planned costs affect planned totals, while expense records represent actual spending.

Priced itinerary activities can open an editable **Log as Spent** form that prefills title, category, cost, and the trip date. Saving it adds an expense linked to `activityId` in `budget-expenses`.

[routeOptimizer.ts](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/src/utils/routeOptimizer.ts) calculates cheapest, fastest, and budget-constrained combinations from available route alternatives.

### Dashboard

The dashboard calculates the current or next itinerary stop from the Japan-local clock. It does not verify the user's physical location.

It shows:

- Trip/destination summary.
- Next Up activity.
- Budget total/spent.
- Navigation shortcuts for prayer, budget, and itinerary features.

### Sharing and imports

Itinerary sharing creates a server snapshot containing the itinerary and budget summary.

Import supports CSV, XLSX, PDF, DOCX, and JSON. Text is extracted in the browser and limited before Gemini receives consented text. The original file is not uploaded.

The import process can replace the itinerary or treat imported costs as planned or spent values. Route notes and uncertain currencies are preserved.

## 6. API map

The backend routes found in [server.js](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/server.js) include:

| Endpoint | Purpose |
|---|---|
| `POST /api/ai/chat` | Gemini travel chat and itinerary suggestions |
| `POST /api/ai/price-estimate` | Approximate venue price range |
| `POST /api/ai/ingredient-review` | Vision-based Japanese ingredient extraction/classification; accepts compressed base64 image and MIME type |
| `POST /api/ai/itinerary-import` | Structure extracted itinerary text |
| `POST /api/transit/routes` | Google Routes transit directions |
| `POST /api/google/places/search` | Places text search |
| `POST /api/google/places/nearby-prayer` | Nearby mosque/prayer-space search |
| `GET /api/google/places/photo` | Places photo proxy |
| `GET /api/google/places/:placeId` | Place details |

Authentication and sharing endpoints are registered from [auth.js](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/auth.js) and [shareRoutes.js](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/shareRoutes.js).

The Express app:

- Disables `X-Powered-By`.
- Parses JSON bodies up to 5 MB so base64 ingredient photos are accepted.
- Applies a per-IP AI request limit of 20 requests per minute.
- Adds CORS headers for configured browser/Capacitor origins.
- Serves Vite middleware in development and `dist/` in production.
- Starts the server only after authentication and sharing route registration complete.

## 7. Data and persistence

Account-namespaced browser keys include:

- `itinerary`
- `trip-start-date`
- `trip-end-date`
- `trip-destination`
- `trip-setup-complete`
- `budget-plan`
- `budget-expenses`
- `transit-origins`
- `saved-trips`

Legacy `day-pass-plans` are read and migrated into `transit-origins`.

Server/database data includes accounts, sessions, password-reset tokens, profile photos, and public share records depending on the active database adapter.

No itinerary or expense synchronization is provided across devices.

## 8. Important algorithms

### Time parsing

[itineraryScheduling.ts](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/src/utils/itineraryScheduling.ts) parses activity ranges, rejects malformed/overnight ranges, and finds overlaps. A sightseeing stop can be split around a contained meal or event without duplicating its cost or transport.

### Walking optimization

[walkingItineraryOptimizer.ts](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/src/utils/walkingItineraryOptimizer.ts) uses nearest insertion followed by 2-opt and approximate straight-line walking estimates. It does not call Google pedestrian directions.

### Route alternatives

[routeOptimizer.ts](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/src/utils/routeOptimizer.ts) removes unpriced alternatives from fare optimization, prunes dominated states, and computes fastest/cheapest/budget-fit plans.

### Ingredient parsing

[ingredientChecker.ts](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/src/utils/ingredientChecker.ts:10) strips OCR line noise and ASCII, removes Japanese ingredient headers, splits separators, and checks ordered regex/keyword rules.

## 9. Confirmed code findings

### Budget

1. **Target caps remain fixed.**  
   `deriveBudgetSummary` does not overwrite `budgetPlan` when itinerary or expense values change. Existing localStorage plans remain compatible.

2. **Shopping is now represented in both activities and expenses.**  
   Shopping itinerary items are included in planned totals and can be logged as actual Shopping expenses.

### Ingredient scanner

3. **Vision scan and fallback are correctly separated.**  
   A Gemini success uses structured vision items. Network, quota, timeout, 5xx, and invalid-response failures automatically enter Tesseract fallback.

4. **Unknown text no longer becomes shubhah automatically.**  
   Local unknown ingredients use `unrecognized` and are shown in a collapsed review section.

5. **The submit button is disabled while scanning.**  
   New photos clear the prior textarea, result cards, confidence, and progress before scanning begins.

6. **OCR text is isolated before local classification.**  
   The local parser slices around ingredient headers and known footers, preserves parenthetical groups, and removes known particles/recycling noise.

### Remaining review areas

7. **Vision accuracy depends on the label image.**  
   The backend prompt forbids invented items, but unreadable or misleading labels should still be reviewed manually.

8. **Halal status is not certification.**  
   The UI and disclaimer clearly distinguish likely halal, shubhah, haram, and unrecognized values from verified halal certification.

9. **Gemini and Google data remain estimates.**  
   Opening hours, venue prices, prayer details, and ingredient classifications may require source and religious-authority confirmation.

## 10. Update verification

The following commands completed successfully:

| Check | Result |
|---|---|
| `npm run lint` | Passed |
| `npm run build` | Passed |
| `npm run test:ingredients` | 12/12 passed |
| `npm run test:planner` | 17/17 passed |
| `npm run test:transit` | 8/8 passed |
| `npm run test:explore` | 5/5 passed |
| `npm run test:scheduling` | 12/12 passed |
| `npm run test:dashboard` | 4/4 passed |
| Auth/share direct tests | 2/2 passed |

The build created `dist/` and all 2133 modules transformed successfully.

## 11. Development guide

Start locally:

```powershell
npm run dev
```

The app and Express backend normally run at `http://localhost:3000`.

Production:

```powershell
npm run build
npm start
```

Required server configuration:

```env
GEMINI_API_KEY=...
GOOGLE_MAPS_API_KEY=...
DATABASE_URL=...
SMTP_HOST=...
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=...
SMTP_PASSWORD=...
SMTP_FROM=...
APP_BASE_URL=https://your-domain
```

Provider keys belong in server environment files, not `VITE_` variables or client code.

Useful test commands:

- `npm run test:ingredients`
- `npm run test:planner`
- `npm run test:transit`
- `npm run test:explore`
- `npm run test:scheduling`
- `npm run test:dashboard`
- `npm run lint`
- `npm run build`

## 12. New-developer reading order

1. [README.md](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/README.md)
2. [package.json](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/package.json)
3. [main.tsx](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/src/main.tsx)
4. [App.tsx](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/src/App.tsx)
5. [types.ts](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/src/types.ts)
6. [server.js](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/server.js)
7. [IngredientChecker.tsx](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/src/components/IngredientChecker.tsx) and [ingredientChecker.ts](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/src/utils/ingredientChecker.ts)
8. [TripSetup.tsx](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/src/components/TripSetup.tsx)
9. [Itinerary.tsx](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/src/components/Itinerary.tsx)
10. [auth.js](/C:/Users/USER/Desktop/halalpath%20(1)/HalalPath---AI-Travel-Itinerary/auth.js)

## 13. Recommended follow-up improvements

- Add direct tests for the vision endpoint's request payload and sanitized response.
- Add tests for mixed Japanese/Latin ingredient labels and low-confidence OCR text.
- Add UI tests for photo selection, online fallback, and the unrecognized details section.
- Add English plus Japanese Tesseract language support if English-only packaged labels become a supported target.
- Add a badge or persistent disclaimer that ingredient results are not certification.
- Consider duplicate-expense protection when repeatedly logging the same itinerary activity as spent.
