# Prompt log

One line per request to the AI: date, the prompt, what it did. (The agent adds these; fix them if they are wrong.)

2026-12-08 | "Look at a few real documents in sample_airbnb.listingsAndReviews first. Then build my app's first page: a search box for city or neighborhood, and the matching listings as cards with photo, name, price per night and rating." | Built /api/search and the card page. Price is Decimal128, converted to a number.
2026-12-08 | "My user is a budget traveler. Add a max price box and a sort by cheapest or best rated." | Added maxPrice and sort parameters to /api/search.
2026-12-08 | "Let travelers save listings to a My trip list that stays after reload." | Added team00_saved collection and /api/saved routes.
2026-12-08 | "Let people book a night. Two people booking the same night at the same time must not both succeed. Make the database enforce it, and add a button that fires two bookings at once so I can show it." | Added team00_bookings with a unique index on (listing_id, night); a duplicate key error becomes "already booked".
