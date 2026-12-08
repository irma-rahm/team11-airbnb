// StayFinder: a budget traveler's Airbnb search, built with an AI agent.
// Browser (public/) -> this server (/api/...) -> MongoDB Atlas.
require('dotenv').config();
const express = require('express');
const { MongoClient, ObjectId } = require('mongodb');

const app = express();
app.use(express.json());
app.use(express.static('public'));

const client = new MongoClient(process.env.MONGODB_URI);
const TEAM = process.env.TEAM || 'team00';
let listings, saved, bookings;

// Decimal128 -> plain number for the page
const num = d => (d == null ? null : Number(d.toString()));
const card = l => ({
  id: l._id, name: l.name, url: l.listing_url, photo: l.images?.picture_url,
  price: num(l.price), rating: l.review_scores?.review_scores_rating ?? null,
  city: l.address?.market, area: l.address?.suburb || l.address?.government_area,
  room: l.room_type, guests: l.accommodates
});
const escapeRegex = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Step 1 + Step 2 feature 1: search by city or neighborhood, with a max price and sorting
app.get('/api/search', async (req, res) => {
  const q = (req.query.q || '').trim();
  const maxPrice = Number(req.query.maxPrice) || null;
  const sort = req.query.sort === 'rating' ? { 'review_scores.review_scores_rating': -1 } : { price: 1 };
  const filter = {};
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');            // user input is escaped, never run as code
    filter.$or = [{ 'address.market': rx }, { 'address.suburb': rx }, { 'address.government_area': rx }];
  }
  if (maxPrice) filter.price = { $lte: maxPrice };
  const rows = await listings.find(filter, {
    projection: { name: 1, listing_url: 1, 'images.picture_url': 1, price: 1, 'review_scores.review_scores_rating': 1, address: 1, room_type: 1, accommodates: 1 }
  }).sort(sort).limit(24).toArray();
  res.json(rows.map(card));
});

// Step 2 feature 2 (saves data): a saved trip list
app.get('/api/saved', async (req, res) => {
  const ids = (await saved.find().sort({ saved_at: -1 }).toArray()).map(s => s.listing_id);
  const rows = await listings.find({ _id: { $in: ids } }).toArray();
  res.json(rows.map(card));
});
app.post('/api/saved', async (req, res) => {
  await saved.updateOne({ listing_id: String(req.body.listing_id) },
    { $setOnInsert: { saved_at: new Date() } }, { upsert: true });
  res.json({ ok: true });
});
app.delete('/api/saved/:id', async (req, res) => {
  await saved.deleteOne({ listing_id: String(req.params.id) });
  res.json({ ok: true });
});

// Step 3 database challenge: no double booking.
// A UNIQUE index on (listing_id, night) means the database itself refuses a second booking
// of the same night, even if two requests arrive at the same instant.
app.post('/api/bookings', async (req, res) => {
  const { listing_id, night, guest } = req.body;
  try {
    await bookings.insertOne({ listing_id: String(listing_id), night: String(night), guest: String(guest), booked_at: new Date() });
    res.json({ ok: true, message: `${guest} booked ${night}` });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ ok: false, message: `Sorry ${guest}: ${night} is already booked` });
    throw err;
  }
});
app.get('/api/bookings/:listing_id', async (req, res) => {
  res.json(await bookings.find({ listing_id: String(req.params.listing_id) }).sort({ night: 1 }).toArray());
});

(async () => {
  await client.connect();
  listings = client.db(process.env.MONGODB_DB || 'sample_airbnb').collection('listingsAndReviews');
  const appDb = client.db(process.env.APP_DB || 'info430_apps');
  saved = appDb.collection(`${TEAM}_saved`);
  bookings = appDb.collection(`${TEAM}_bookings`);
  await bookings.createIndex({ listing_id: 1, night: 1 }, { unique: true });
  const port = process.env.PORT || 3000;
  const url = process.env.CODESPACE_NAME
    ? `https://${process.env.CODESPACE_NAME}-${port}.${process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN}`
    : `http://localhost:${port}`;
  app.listen(port, () => console.log(`StayFinder is running. Open it here: ${url}`));
})();
