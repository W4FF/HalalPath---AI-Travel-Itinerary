# HalalPath - AI Travel Itinerary

## AI travel consultant

## Accounts and profiles

The app starts with a welcome screen where travelers can create an account using a username, email address, and password, or sign in with an existing email and password. Gmail addresses and other valid email addresses are accepted. Successful sign-in displays the username on the home page and the profile icon opens account details and sign-out.

Accounts are stored in a local SQLite database at `data/halalpath.sqlite` by default. Passwords are stored as scrypt hashes, and the browser receives an HTTP-only session cookie; raw passwords and session tokens are not stored in browser storage. Sign-in cookies expire when the browser session ends unless **Remember me** is selected, which keeps the session for 30 days. Profile photos are compressed and stored with the account in SQLite. The database directory is excluded from Git. Set `HALALPATH_DB_PATH` to choose another database file location.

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

The endpoint returns AI-generated replies and structured itinerary suggestions. Recommendations are not live-verified; confirm venue details, halal status, prayer times, prices, and opening hours before visiting.

## Import an existing itinerary

From the itinerary screen, choose a CSV, XLSX, PDF, DOCX, or JSON file (up to 10 MB). The app extracts text in the browser, then shows a disclosure and requires explicit consent before sending that text to the configured Gemini service for structuring. The original file is not uploaded or stored by the app. PDF files must contain selectable text; scanned/image-only PDFs are not supported. Extracted content is limited to 12,000 characters. PDF line breaks are preserved to help the AI interpret schedules and tables; imports are capped at 40 stops.

Review the detected stops, dates, locations, route notes, and JPY prices before importing. Import replaces the current itinerary and keeps existing expense records. Listed costs can be treated as planned estimates (which raise relevant budget category limits as needed) or added to actual expenses. Importing the same file as already spent more than once can duplicate expenses. Route details are preserved as stop notes. Imported prices in currencies other than clearly identified JPY are not converted or counted; they remain in the activity notes for review. AI extraction can be imperfect, so verify the preview before confirming.

If import fails, check that `GEMINI_API_KEY` is valid and that the configured Gemini model is enabled and has quota. The app now reports common key, quota, permission, timeout, and response-format problems separately. For best results, use a text-based PDF with selectable text and split long or complex itineraries into smaller files.

## Google Places

Explore and itinerary place search use Google Places API (New). Add a server-side key to the project-root `.env.local` file:

```env
GOOGLE_MAPS_API_KEY=your_google_maps_api_key
```

Enable Places API (New) and billing for the associated Google Cloud project, restrict the key to the Places API, and restart the app. The Express server proxies search, place details, and photos so the key is not sent to the browser. Do not use a `VITE_` variable for this key or commit `.env.local`.

Explore search returns place names, types, addresses, coordinates, Maps links, and available photos. Selecting a result loads its editorial summary, hours, price information, and photo attribution when Google has them. These fields are optional and may be absent. Google price levels are broad venue indicators; Google price ranges are not guaranteed menu prices, and neither is a reliable admission-ticket price. The app labels estimates accordingly and lets travelers edit or enter their own meal/admission ranges. Always confirm prices, opening hours, halal status, and venue information with the source.

Detailed fields such as price range/level, opening hours, editorial summaries, and photos may incur higher Places API SKU charges than search. Review current Google Maps Platform pricing and usage limits before enabling them. Photo author attributions are shown when supplied by Google.

## Local OpenTripPlanner transit routing

HalalPath can request live transit itineraries from a self-hosted OpenTripPlanner (OTP) 2.7 server. OTP does not use an API key, but it does need a transit network graph built from transit schedules (GTFS) and matching OpenStreetMap data. This setup starts with Osaka-area data; add other Kansai operators and areas only when compatible feeds are available.

1. Install Java 21 or later and confirm `java -version` reports version 21 or newer. OTP 2.7 will not run with the Java 8 runtime that may be installed by older software.
2. Download `otp-shaded-2.7.0.jar` from the [official OTP basic tutorial](https://docs.opentripplanner.org/en/v2.7.0/Basic-Tutorial/).
3. Create `otp\data` in the project folder. Place the OTP JAR at `otp\otp-shaded-2.7.0.jar`, then put Osaka-area GTFS ZIP feed(s) and a matching OpenStreetMap `.pbf` extract in `otp\data`. OTP requires GTFS filenames to contain `gtfs` (for example `operator.gtfs.zip`).
4. Find GTFS feeds from the relevant transit operators or check the [Transitland feed registry](https://transit.land/feed-registry). [GTFS-JP](https://www.gtfs.jp/) describes Japan's standard transit-feed format. Check each feed's coverage, update date, and license; one feed may not cover all Kansai operators. Obtain an OSM extract covering the same area from [Geofabrik](https://download.geofabrik.de/asia/japan.html) or another OSM extract provider. HalalPath does not download or bundle third-party transit/map data.
5. From the project folder, run `powershell -ExecutionPolicy Bypass -File .\scripts\start-otp.ps1`. The script checks Java, the JAR, and required data files, then builds the graph and starts OTP on port 8081. Port 8080 is used by other software on some machines; choose another free port with `-Port 8082` if needed.
6. HalalPath connects to the default local OTP GraphQL endpoint automatically. If your OTP server uses a different address, set this in the root `.env.local` and restart HalalPath:

   ```env
   OTP_GRAPHQL_URL=http://localhost:8081/otp/routers/default/index/graphql
   ```

In the itinerary, select a stop and choose **Find train/subway route**. If a stop lacks coordinates, HalalPath searches Google Maps and asks you to choose the matching place; coordinate fields are not shown. For the first stop of a day, enter a station/place name or choose **Use current location**. GPS works only in a secure browser context (HTTPS, or localhost during development) and requires location permission. Choose a travel date/time and prefer the fastest or lowest-fare option. Results show train/subway line names, boarding/alighting stops, journey time, and fare when OTP's data provides one. Bus and other transit routes are excluded. The app does not generate demo routes or fares.

OTP can return distances and journey times from the graph. It returns fare amounts only when fare products are available in the imported transit data and can be priced in JPY. Missing fares remain unestimated; they are not guessed. Day-pass comparison stays editable/manual because pass coverage and fare data vary by operator. A nationwide Japan graph is not configured; begin with a manageable Osaka-area graph and validate its feed coverage before expanding.

The itinerary's **Estimate price** action calls Gemini for an approximate planning range. It is not a live venue lookup or confirmed price; check current costs with the venue. It requires a working `GEMINI_API_KEY`, an enabled model, and available API quota.
