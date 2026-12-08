require('dotenv').config();

const express = require('express');
const path = require('path');
const { MongoClient } = require('mongodb');

const app = express();
const port = Number(process.env.PORT) || 3000;
const locationFields = ['address.market', 'address.suburb', 'address.street'];
const listingProjection = {
  name: 1,
  price: 1,
  'address.market': 1,
  'address.suburb': 1,
  'address.street': 1,
  'images.picture_url': 1,
  'review_scores.review_scores_rating': 1
};

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

app.use(express.static(path.join(__dirname, 'public')));

async function start() {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is missing from .env.');
  }
  if (!process.env.MONGODB_DB) {
    throw new Error('MONGODB_DB is missing from .env.');
  }

  const client = new MongoClient(process.env.MONGODB_URI);
  await client.connect();
  const listings = client.db(process.env.MONGODB_DB).collection('listingsAndReviews');

  app.get('/api/listings', async (req, res) => {
    const location = typeof req.query.location === 'string' ? req.query.location.trim() : '';
    if (location.length > 80) {
      return res.status(400).json({ error: 'Search must be 80 characters or fewer.' });
    }
    if (!location) {
      return res.json([]);
    }

    const pattern = escapeRegex(location);
    const filter = {
      $or: locationFields.map(field => ({
        [field]: { $regex: pattern, $options: 'i' }
      }))
    };

    try {
      const documents = await listings
        .find(filter, { projection: listingProjection })
        .sort({ 'review_scores.review_scores_rating': -1 })
        .limit(24)
        .toArray();

      const results = documents.map(listing => ({
        name: listing.name || 'Unnamed listing',
        location: listing.address?.suburb || listing.address?.market || listing.address?.street || 'Location unavailable',
        photo: listing.images?.picture_url || '',
        price: listing.price == null ? null : Number(listing.price.toString()),
        rating: listing.review_scores?.review_scores_rating ?? null
      }));

      res.json(results);
    } catch (error) {
      console.error('Listing search failed:', error.message);
      res.status(500).json({ error: 'Could not search listings. Please try again.' });
    }
  });

  const forwardingDomain = process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN;
  const url = process.env.CODESPACE_NAME && forwardingDomain
    ? `https://${process.env.CODESPACE_NAME}-${port}.${forwardingDomain}`
    : `http://localhost:${port}`;

  app.listen(port, '0.0.0.0', () => {
    console.log(`App is running at ${url}`);
  });
}

start().catch(error => {
  console.error('Could not start app:', error.message);
  process.exitCode = 1;
});
