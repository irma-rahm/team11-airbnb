require('dotenv').config();

const express = require('express');
const path = require('path');
const { MongoClient } = require('mongodb');

const app = express();
const port = Number(process.env.PORT) || 3000;
const locationFields = ['address.market', 'address.suburb', 'address.street'];
const listingSorts = {
  rating: { 'review_scores.review_scores_rating': -1 },
  'price-asc': { price: 1 },
  'price-desc': { price: -1 }
};
const allowedPriceCaps = new Set(['any', '50', '100', '200']);
const ownerIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const listingProjection = {
  name: 1,
  price: 1,
  'address.market': 1,
  'address.suburb': 1,
  'address.street': 1,
  'images.picture_url': 1,
  'review_scores.review_scores_rating': 1
};

app.use(express.json({ limit: '16kb' }));
app.use(express.static(path.join(__dirname, 'public')));

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function listingLocation(listing) {
  return listing.address?.suburb || listing.address?.market || listing.address?.street || 'Location unavailable';
}

function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

async function start() {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is missing from .env.');
  }
  if (!process.env.MONGODB_DB) {
    throw new Error('MONGODB_DB is missing from .env.');
  }
  if (!process.env.APP_DB) {
    throw new Error('APP_DB is missing from .env.');
  }
  if (!process.env.TEAM || !/^[a-z0-9_-]+$/i.test(process.env.TEAM)) {
    throw new Error('TEAM is missing or invalid in .env.');
  }

  const client = new MongoClient(process.env.MONGODB_URI);
  await client.connect();
  const listings = client.db(process.env.MONGODB_DB).collection('listingsAndReviews');
  const savedStays = client.db(process.env.APP_DB).collection(`${process.env.TEAM}_saved_stays`);
  await savedStays.createIndex(
    { ownerId: 1, listingId: 1, checkIn: 1, checkOut: 1 },
    { unique: true }
  );
  const savedStayIndexes = await savedStays.listIndexes().toArray();
  const sharedStayIndex = savedStayIndexes.find(index => (
    index.unique
    && Object.keys(index.key).length === 3
    && index.key.listingId === 1
    && index.key.checkIn === 1
    && index.key.checkOut === 1
  ));
  if (sharedStayIndex) {
    await savedStays.dropIndex(sharedStayIndex.name);
  }

  app.get('/api/listings', async (req, res) => {
    const location = typeof req.query.location === 'string' ? req.query.location.trim() : '';
    const sortOption = typeof req.query.sort === 'string' ? req.query.sort : 'rating';
    const maxPrice = typeof req.query.maxPrice === 'string' ? req.query.maxPrice : 'any';
    const sort = Object.prototype.hasOwnProperty.call(listingSorts, sortOption)
      ? listingSorts[sortOption]
      : null;
    if (!sort) {
      return res.status(400).json({ error: 'Choose a supported listing sort order.' });
    }
    if (location.length > 80) {
      return res.status(400).json({ error: 'Search must be 80 characters or fewer.' });
    }
    if (!allowedPriceCaps.has(maxPrice)) {
      return res.status(400).json({ error: 'Choose a supported nightly price limit.' });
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
    if (maxPrice !== 'any') {
      filter.price = { $lte: Number(maxPrice) };
    }

    try {
      const documents = await listings
        .find(filter, { projection: listingProjection })
        .sort(sort)
        .limit(24)
        .toArray();

      const results = documents.map(listing => ({
        listingId: String(listing._id),
        name: listing.name || 'Unnamed listing',
        location: listingLocation(listing),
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

  app.get('/api/markets', async (req, res) => {
    try {
      const markets = await listings.distinct('address.market', {
        'address.market': { $type: 'string', $ne: '' }
      });
      res.json(markets.sort((a, b) => a.localeCompare(b)));
    } catch (error) {
      console.error('Market list failed:', error.message);
      res.status(500).json({ error: 'Could not load markets. Please try again.' });
    }
  });

  app.get('/api/neighborhood-prices', async (req, res) => {
    const market = typeof req.query.market === 'string' ? req.query.market.trim() : '';
    if (!market || market.length > 80) {
      return res.status(400).json({ error: 'Enter a market name of 1 to 80 characters.' });
    }

    const pipeline = [
      {
        $match: {
          'address.market': { $regex: `^${escapeRegex(market)}$`, $options: 'i' },
          'address.suburb': { $type: 'string', $ne: '' },
          price: { $exists: true }
        }
      },
      {
        $project: {
          neighborhood: '$address.suburb',
          price: { $convert: { input: '$price', to: 'double', onError: null, onNull: null } }
        }
      },
      { $match: { price: { $gt: 0 } } },
      {
        $group: {
          _id: '$neighborhood',
          averageNightlyPrice: { $avg: '$price' },
          listingCount: { $sum: 1 }
        }
      },
      { $sort: { averageNightlyPrice: 1, _id: 1 } },
      { $limit: 12 }
    ];

    try {
      const neighborhoods = await listings.aggregate(pipeline).toArray();
      res.json(neighborhoods.map(neighborhood => ({
        name: neighborhood._id,
        averageNightlyPrice: neighborhood.averageNightlyPrice,
        listingCount: neighborhood.listingCount
      })));
    } catch (error) {
      console.error('Neighborhood price comparison failed:', error.message);
      res.status(500).json({ error: 'Could not compare neighborhood prices. Please try again.' });
    }
  });

  app.get('/api/saved-stays', async (req, res) => {
    const ownerId = typeof req.query.ownerId === 'string' ? req.query.ownerId : '';
    if (!ownerIdPattern.test(ownerId)) {
      return res.status(400).json({ error: 'Could not identify your personal plan. Refresh and try again.' });
    }

    try {
      const saved = await savedStays
        .find({ ownerId }, {
          projection: {
            listingId: 1,
            name: 1,
            location: 1,
            photo: 1,
            price: 1,
            rating: 1,
            checkIn: 1,
            checkOut: 1
          }
        })
        .sort({ checkIn: 1, name: 1 })
        .toArray();

      res.json(saved.map(stay => ({
        listingId: stay.listingId,
        name: stay.name,
        location: stay.location,
        photo: stay.photo,
        price: stay.price == null ? null : Number(stay.price.toString()),
        rating: stay.rating,
        checkIn: stay.checkIn,
        checkOut: stay.checkOut
      })));
    } catch (error) {
      console.error('Saved stays lookup failed:', error.message);
      res.status(500).json({ error: 'Could not load saved stays. Please try again.' });
    }
  });

  app.post('/api/saved-stays', async (req, res) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const { ownerId, listingId, checkIn, checkOut } = body;
    if (typeof ownerId !== 'string' || !ownerIdPattern.test(ownerId)) {
      return res.status(400).json({ error: 'Could not identify your personal plan. Refresh and try again.' });
    }
    if (typeof listingId !== 'string' || !/^[a-z0-9_-]{1,32}$/i.test(listingId)) {
      return res.status(400).json({ error: 'Choose a valid listing to save.' });
    }
    if (!isValidDate(checkIn) || !isValidDate(checkOut) || checkOut <= checkIn) {
      return res.status(400).json({ error: 'Enter valid dates, with check-out after check-in.' });
    }

    try {
      const listing = await listings.findOne({ _id: listingId }, { projection: listingProjection });
      if (!listing) {
        return res.status(404).json({ error: 'That listing could not be found.' });
      }

      const result = await savedStays.updateOne(
        { ownerId, listingId, checkIn, checkOut },
        {
          $setOnInsert: {
            ownerId,
            listingId,
            checkIn,
            checkOut,
            name: listing.name || 'Unnamed listing',
            location: listingLocation(listing),
            photo: listing.images?.picture_url || '',
            price: listing.price ?? null,
            rating: listing.review_scores?.review_scores_rating ?? null,
            savedAt: new Date()
          }
        },
        { upsert: true }
      );

      res.status(result.upsertedCount ? 201 : 200).json({
        saved: true,
        alreadySaved: result.upsertedCount === 0
      });
    } catch (error) {
      console.error('Saved stay write failed:', error.message);
      res.status(500).json({ error: 'Could not save this stay. Please try again.' });
    }
  });

  app.patch('/api/saved-stays', async (req, res) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const { ownerId, listingId, checkIn, checkOut, newCheckIn, newCheckOut } = body;
    if (typeof ownerId !== 'string' || !ownerIdPattern.test(ownerId)) {
      return res.status(400).json({ error: 'Could not identify your personal plan. Refresh and try again.' });
    }
    if (typeof listingId !== 'string' || !/^[a-z0-9_-]{1,32}$/i.test(listingId)) {
      return res.status(400).json({ error: 'Choose a valid saved stay to update.' });
    }
    if (!isValidDate(checkIn) || !isValidDate(checkOut)
      || !isValidDate(newCheckIn) || !isValidDate(newCheckOut)
      || newCheckOut <= newCheckIn) {
      return res.status(400).json({ error: 'Enter valid dates, with check-out after check-in.' });
    }

    try {
      const result = await savedStays.updateOne(
        { ownerId, listingId, checkIn, checkOut },
        { $set: { checkIn: newCheckIn, checkOut: newCheckOut, updatedAt: new Date() } }
      );
      if (!result.matchedCount) {
        return res.status(404).json({ error: 'That saved stay no longer exists.' });
      }

      res.json({ updated: true });
    } catch (error) {
      if (error && error.code === 11000) {
        return res.status(409).json({ error: 'A stay with those dates is already in your plan.' });
      }
      console.error('Saved stay update failed:', error.message);
      res.status(500).json({ error: 'Could not update this stay. Please try again.' });
    }
  });

  app.delete('/api/saved-stays', async (req, res) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const { ownerId, listingId, checkIn, checkOut } = body;
    if (typeof ownerId !== 'string' || !ownerIdPattern.test(ownerId)) {
      return res.status(400).json({ error: 'Could not identify your personal plan. Refresh and try again.' });
    }
    if (typeof listingId !== 'string' || !/^[a-z0-9_-]{1,32}$/i.test(listingId)) {
      return res.status(400).json({ error: 'Choose a valid saved stay to remove.' });
    }
    if (!isValidDate(checkIn) || !isValidDate(checkOut) || checkOut <= checkIn) {
      return res.status(400).json({ error: 'Enter valid dates, with check-out after check-in.' });
    }

    try {
      const result = await savedStays.deleteOne({ ownerId, listingId, checkIn, checkOut });
      if (!result.deletedCount) {
        return res.status(404).json({ error: 'That saved stay no longer exists.' });
      }

      res.json({ deleted: true });
    } catch (error) {
      console.error('Saved stay removal failed:', error.message);
      res.status(500).json({ error: 'Could not remove this stay. Please try again.' });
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
