# HalalPath - AI Travel Itinerary

## Foursquare Places API (local development)

Add a Foursquare Places service key to the project-root `.env.local` file:

```env
FOURSQUARE_API_KEY=your_service_key
```

The Vite development and preview servers proxy Explore requests to Foursquare and add the required Bearer authorization and Places API version headers. Keep the key server-side; do not add it to client code or commit `.env.local`. Restart Vite after changing the key.

The Vite proxy is for local development. A deployed app needs a server-side proxy configured with `FOURSQUARE_API_KEY`; do not expose the service key in a `VITE_` variable in a production browser bundle.
