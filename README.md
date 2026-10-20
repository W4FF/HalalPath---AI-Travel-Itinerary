# HalalPath - AI Travel Itinerary

## AI travel consultant

Add a Gemini API key to the project-root `.env.local` file:

```env
GEMINI_API_KEY=your_gemini_api_key
```

The AI endpoint uses `GEMINI_API_KEY` only on the server. Optionally set `GEMINI_MODEL` to choose a supported model; the default is `gemini-2.5-flash`. Never put provider keys in a `VITE_` variable or client code, and do not commit `.env.local`.

Run `npm run dev` to start the app and backend together at `http://localhost:3000`. For production, run `npm run build` and then `npm start`; `npm run preview` also serves the built app through Express. Node.js 20 or later is required.

The endpoint returns AI-generated replies and structured itinerary suggestions. Recommendations are not live-verified; confirm venue details, halal status, prayer times, prices, and opening hours before visiting.

## Foursquare Places API

Add a Foursquare Places service key to `.env.local` if using Explore:

```env
FOURSQUARE_API_KEY=your_service_key
```

The Express server proxies Explore requests to Foursquare and adds the required authorization and Places API version headers. Explore requests the basic place ID, name, categories, and location fields, with up to 10 results per search; premium details such as price, ratings, opening hours, and photos may not be available.

The server accepts `VITE_FOURSQUARE_API_KEY` for compatibility with existing local setups, but do not expose the service key in a production browser bundle.
