# HalalPath - AI Travel Itinerary

## AI travel consultant

The separate AI Travel Consultant lets you choose a Japan destination and request up to three one-day activity ideas by keyword. Trip Setup remains the multi-day itinerary planner.

## Accounts and profiles

The app starts with a welcome screen where travelers can create an account using a username, email address, and password, or sign in with an existing email and password. Gmail addresses and other valid email addresses are accepted. Successful sign-in displays the username on the home page and the profile icon opens account details and sign-out.

Accounts are stored in a local SQLite database at `data/halalpath.sqlite` by default. Set `DATABASE_URL` to use PostgreSQL instead, as in a hosted deployment. Passwords are stored as scrypt hashes, and the browser receives an HTTP-only session cookie; raw passwords and session tokens are not stored in browser storage. Sign-in cookies expire when the browser session ends unless **Remember me** is selected, which keeps the session for 30 days. Profile photos are compressed and stored with the account in the configured database. The local database directory is excluded from Git. Set `HALALPATH_DB_PATH` to choose another SQLite file location.

Password recovery sends a single-use link that expires after one hour. Configure SMTP in the server's project-root `.env.local` file:

```env
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your_smtp_username
SMTP_PASSWORD=your_smtp_password
SMTP_FROM=HalalPath <no-reply@example.com>
APP_BASE_URL=http://localhost:3000
```

Use your email provider's SMTP host, port, and credentials, and set `APP_BASE_URL` to the public HTTPS address when deployed. Keep these values server-side and never commit `.env.local`. Reset requests use a generic response whether or not an account exists. If SMTP delivery fails, the server logs the failure and invalidates that reset link.

Saved itinerary and budget data remain in this browser, namespaced by account, so signing into a different account on the same browser does not show another account's saved plans. These plans are not synced across devices.

Add a Gemini API key to the project-root `.env.local` file:

```env
GEMINI_API_KEY=your_gemini_api_key
```

The AI endpoint uses `GEMINI_API_KEY` only on the server. Optionally set `GEMINI_MODEL` to choose a supported model; the default is `gemini-2.5-flash`. Never put provider keys in a `VITE_` variable or client code, and do not commit `.env.local`.

Run `npm run dev` to start the app and backend together at `http://localhost:3000`. For production, run `npm run build` and then `npm start`; `npm run preview` also serves the built app through Express. Node.js 20 or later is required.

## Deploy to Render Free with PostgreSQL

The repository includes a Render Blueprint in `render.yaml`. It creates a free web service; because Render's free service filesystem is not persistent, connect it to a managed PostgreSQL database (for example, a free-tier provider that supplies a PostgreSQL connection URL). Create the database first and retain its connection URL.

1. Push the repository to GitHub and choose **New → Blueprint** in Render, then select the repository and apply `render.yaml`.
2. In Render's environment settings, set `DATABASE_URL` to the PostgreSQL connection URL. The Blueprint enables SSL for the database connection.
3. Enter newly rotated `GEMINI_API_KEY` and `GOOGLE_MAPS_API_KEY` values in Render's environment settings. Do not commit them or paste them into chat.
4. Wait for the service deployment. Render shows its public HTTPS URL (the service's **External URL**); the backend serves both the web app and API at this address. `APP_BASE_URL` defaults to Render's `RENDER_EXTERNAL_URL` for password-reset links.
5. To build an APK that can sign in before a profile exists, set `VITE_API_BASE_URL` to the External URL before building:

   ```powershell
   $env:VITE_API_BASE_URL = "https://your-service.onrender.com"
   npm run build
   npx cap sync android
   Push-Location android
   .\gradlew.bat assembleDebug
   Pop-Location
   ```

   The API allows the Capacitor origins `https://localhost` and `capacitor://localhost`. When calling Render from local development at `http://localhost:10000`, include that exact origin in `CORS_ALLOWED_ORIGINS`; add other frontend origins as a comma-separated list. After signing in, **Profile → Server Connection Settings** can override the server URL.

New hosted accounts, sessions, password-reset tokens, and itinerary share links are stored in PostgreSQL. Existing local SQLite account data is not automatically copied to the hosted database. Itineraries and budgets saved by the client remain browser-local and are not synced between devices.

The endpoint returns AI-generated replies and structured itinerary suggestions. Recommendations are not live-verified; confirm venue details, halal status, prayer times, prices, and opening hours before visiting.

For the installed Android app, open **Profile > Server Connection Settings** and enter the public HTTPS URL of the HalalPath Express backend. The backend must run this project's server (for example, with `npm start`) and have its server-side API keys configured. Do not enter a static frontend hosting URL. Browser users served by the backend on the same host can leave this setting blank.

## Editing itinerary times and costs

Open an itinerary activity to manually edit its start time, end time, and planned cost in Japanese yen, then save. The app rejects invalid times and negative or missing costs; edits are saved with the itinerary. Activity costs update the linked Food, Public transport, or Entry ticket estimates in Budget Analysis (Shopping remains a separate allowance). Transit cost edits also update the planned fare. These planned amounts are separate from expenses logged as actually spent.

## Walking-order optimization

On the itinerary screen, **Optimize walking order** previews a selected day's reordered coordinate-backed sightseeing and dining stops. It uses nearest insertion followed by 2-opt, estimates walking time from straight-line distance with a 1.3 path multiplier and 5 km/h walking speed, and makes no Google Routes requests. Prayer and transit activities remain fixed; mark timed tickets or reservations as fixed in an activity's details. Stops without coordinates stay in place. The preview keeps activity durations, adds estimated walking time between stops, and will not apply if it would overrun a fixed-time stop or the day end. Review and apply the preview to change the itinerary; these are rough estimates, not pedestrian directions or live travel times.

The Tokyo, Osaka, Kyoto, Hiroshima, Hokkaido, Nara, Okinawa, and Fukuoka single-destination trip starters offer five nearby, coordinate-backed sightseeing ideas per day in local walking areas (Hokkaido suggestions are in Sapporo and Okinawa suggestions are in Naha). For other destinations, Google Places searches for each generated suggestion and saves its matching coordinates, allowing walking optimization in any Japanese destination when Places returns a match. These extra Places searches may incur Google Maps Platform charges; enable Places API (New) and configure `GOOGLE_MAPS_API_KEY`. Day maps and Google Maps walking directions use only the selected day's stops.

## Import an existing itinerary

From the itinerary screen, choose a CSV, XLSX, PDF, DOCX, or JSON file (up to 10 MB). The app extracts text in the browser, then shows a disclosure and requires explicit consent before sending that text to the configured Gemini service for structuring. The original file is not uploaded or stored by the app. PDF files must contain selectable text; scanned/image-only PDFs are not supported. Extracted content is limited to 12,000 characters. PDF line breaks are preserved to help the AI interpret schedules and tables; imports are capped at 40 stops.

Review the detected stops, dates, locations, route notes, and JPY prices before importing. Import replaces the current itinerary and keeps existing expense records. Listed costs can be treated as planned estimates (which raise relevant budget category limits as needed) or added to actual expenses. Importing the same file as already spent more than once can duplicate expenses. Route details are preserved as stop notes. Imported prices in currencies other than clearly identified JPY are not converted or counted; they remain in the activity notes for review. AI extraction can be imperfect, so verify the preview before confirming.

If import fails, check that `GEMINI_API_KEY` is valid and that the configured Gemini model is enabled and has quota. The app now reports common key, quota, permission, timeout, and response-format problems separately. For best results, use a text-based PDF with selectable text and split long or complex itineraries into smaller files.

## Google Places

Explore and itinerary place search use Google Places API (New). Add a server-side key to the project-root `.env.local` file:

```env
GOOGLE_MAPS_API_KEY=your_google_maps_api_key
```

Enable Places API (New), Routes API, and billing for the associated Google Cloud project. If the key is API-restricted, allow both Places API (New) and Routes API. Restart the app after changing `.env.local`. The Express server proxies Google requests so the key is not sent to the browser. Do not use a `VITE_` variable for this key or commit `.env.local`.

Explore uses the selected trip destination or the itinerary's most common prefecture as its default search area. It also suggests other prefectures as quick switches, and the location field remains editable. Search returns place names, types, addresses, coordinates, Maps links, and available photos. Selecting a result loads its editorial summary, hours, price information, and photo attribution when Google has them. These fields are optional and may be absent. Google price levels are broad venue indicators; Google price ranges are not guaranteed menu prices, and neither is a reliable admission-ticket price. The app labels estimates accordingly and lets travelers edit or enter their own meal/admission ranges. Always confirm prices, opening hours, halal status, and venue information with the source.

Detailed fields such as price range/level, opening hours, editorial summaries, and photos may incur higher Places API SKU charges than search. Review current Google Maps Platform pricing and usage limits before enabling them. Photo author attributions are shown when supplied by Google.

The itinerary map can show the selected day's ordered stops and open the route in Google Maps. Live location is opt-in and runs only while the itinerary is open; the browser's GPS permission is required. When enabled, coordinates are sent to Google Maps to center the map and to Google Places for nearby suggestions, but are not saved by HalalPath. The map shows the live position and planned stop sequence, not a saved GPS trail. The app suggests nearby mosques within 30 minutes before or 15 minutes after a prayer time on the current itinerary date, and nearby restaurants after two scheduled non-meal stops whose times have passed without a planned meal (transit legs do not count). The restaurant reminder follows the schedule and does not verify physical arrival at a stop; halal status is also not verified by Google Places. Suggestions must be reviewed before they are added. Nearby searches use a 5 km location bias and may incur Places API charges.

## Google transit routing

Itinerary route search uses Google Routes API transit directions. Enable Routes API and billing in the Google Cloud project used by `GOOGLE_MAPS_API_KEY`; API-restricted keys must allow Routes API and Places API (New). The key remains server-side and is sent only to Google's API from Express. Route requests use the selected stop names when available or coordinates as a fallback, and request train, subway, and rail routes with a preference for less walking. Google can still return routes using other transit modes; HalalPath filters those out. The app requests alternative routes when available.

In the itinerary, select a stop and choose **Find train/subway route**. HalalPath sends stop names/addresses or GPS coordinates to Google and requests a transit route. For the first stop of a day, enter a starting station/place or choose **Use current location**. GPS requires location permission and a secure browser context (HTTPS or localhost). Select a Japan-local departure date and time; when Google returns schedule details, the route shows actual boarding and arrival times in JST for each train segment. The selected time requests a route around that departure; it does not fetch a list of alternative departure times. Walking connections are not shown; only supported train/subway legs are listed. Distances, transfer counts, line and station details, and durations are shown when provided. Boarding and alighting stations link to Google Maps when available coordinates are returned. The JPY fare is the total for the route, not a per-station or per-segment fare, and is included only when Google supplies one; missing fare data remains unestimated. Google's transit schedules are available from 7 days ago through 100 days ahead and may change.

Google Routes API usage requires billing and may incur charges under the associated Cloud billing account after the applicable monthly free usage cap. Review the [current Routes API pricing](https://developers.google.com/maps/billing-and-pricing/pricing#routes-pricing) and set API quotas and budget alerts before enabling route search. The old local OTP files and startup script are not used by the app's route search.

The itinerary's **Estimate price** action calls Gemini for an approximate planning range. It is not a live venue lookup or confirmed price; check current costs with the venue. It requires a working `GEMINI_API_KEY`, an enabled model, and available API quota.

The itinerary highlights overlapping activities and offers to split a sightseeing stop around a contained event, such as a meal; the continuation does not duplicate its planned cost or transit fare. For supported Japanese cities, the selected day's Aladhan prayer times are shown as optional 20-minute prayer-break suggestions. Added prayer breaks join the itinerary and can be split around overlapping sightseeing time. Confirm prayer times and a suitable place to pray locally.

The Home **Next Up** card displays the itinerary stop scheduled for the current Japan-local time, or the next upcoming stop. Its Directions button opens Google Maps for that stop. The card reflects the itinerary schedule and does not use GPS to verify the traveler's physical location.

The Prayer Times screen can use **Find places near me** to request GPS permission and search Google Places for nearby mosques and prayer rooms within 5 km. It shows the nearest results with distances and map directions. GPS requires browser permission and a secure context (HTTPS or localhost); the nearby search also requires Places API (New) and `GOOGLE_MAPS_API_KEY`.
