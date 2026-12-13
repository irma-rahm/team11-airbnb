# Stay Finder

Find budget-friendly Airbnb stays, save a personal trip plan, and compare average nightly prices across neighborhoods.

![Stay Finder dashboard comparing average nightly prices in Montreal](public/dashboard-screenshot.png)

**Team demo video:** _Add the team's 3–5 minute video link here before submission._

## What it does

Stay Finder is designed for budget travelers. It searches real listings in the course `sample_airbnb` database and helps travelers compare prices and organize possible stays.

- **Search stays:** Search by city or neighborhood, set a nightly price limit, and sort by price or rating. Listing cards show photos, names, prices, and review ratings.
- **Save a personal trip plan:** Save listings with check-in and check-out dates. Your plan persists in MongoDB and is associated with an anonymous ID stored in this browser profile, so it remains after refresh. It does not sync across devices; clearing this site's browser data loses the ID. There is no account login, so this is not secure account-level privacy. You can update dates or remove stays; estimates exclude taxes and fees.
- **Compare neighborhoods:** Choose a market to see a chart of the 12 most affordable neighborhoods by average nightly price, with each neighborhood's listing count.

## Database challenge

The neighborhood chart is powered by a MongoDB aggregation pipeline in `GET /api/neighborhood-prices`. MongoDB filters listings for the selected market, converts listing prices, groups them by neighborhood to calculate the average price and listing count, then sorts and limits the results. The browser renders the returned values; it does not calculate the averages.

The app reads listing data from `sample_airbnb` and saves plans in the team's collection in `APP_DB`. The saved-plan index includes the anonymous browser ID so separate browser profiles have separate lists.

## Tech

Node.js, Express, MongoDB, and plain HTML, CSS, and JavaScript.

## Run locally

1. Copy `.env.example` to `.env` and add your database settings. Never commit `.env`.
2. Install dependencies with `npm install`.
3. Check the database connection with `npm run check`.
4. Start the app with `npm start`, then open the URL printed in the terminal.
