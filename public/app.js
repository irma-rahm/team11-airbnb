const form = document.querySelector('#search-form');
const locationInput = document.querySelector('#location');
const listingsElement = document.querySelector('#listings');
const messageElement = document.querySelector('#message');
const resultCountElement = document.querySelector('#result-count');

const priceFormatter = new Intl.NumberFormat(undefined, {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0
});

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  element.className = className;
  if (text) element.textContent = text;
  return element;
}

function createListingCard(listing) {
  const card = makeElement('article', 'listing-card');

  if (listing.photo) {
    const photo = document.createElement('img');
    photo.className = 'listing-photo';
    photo.src = listing.photo;
    photo.alt = listing.name;
    photo.loading = 'lazy';
    photo.referrerPolicy = 'no-referrer';
    card.append(photo);
  } else {
    card.append(makeElement('div', 'photo-placeholder', 'Photo unavailable'));
  }

  const details = makeElement('div', 'listing-details');
  details.append(makeElement('p', 'listing-location', listing.location));
  details.append(makeElement('h3', 'listing-name', listing.name));

  const meta = makeElement('div', 'listing-meta');
  const price = listing.price == null || !Number.isFinite(listing.price)
    ? 'Price unavailable'
    : `${priceFormatter.format(listing.price)} / night`;
  meta.append(makeElement('span', 'listing-price', price));
  meta.append(makeElement(
    'span',
    'listing-rating',
    listing.rating == null ? 'Not rated' : `★ ${listing.rating} / 100`
  ));
  details.append(meta);
  card.append(details);
  return card;
}

async function searchListings(location) {
  listingsElement.replaceChildren();
  resultCountElement.textContent = '';
  messageElement.textContent = 'Searching listings…';

  try {
    const response = await fetch(`/api/listings?location=${encodeURIComponent(location)}`);
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Could not search listings.');
    }

    if (data.length === 0) {
      messageElement.textContent = `No listings found for “${location}”. Try a city or neighborhood name.`;
      return;
    }

    data.forEach(listing => listingsElement.append(createListingCard(listing)));
    resultCountElement.textContent = `${data.length} ${data.length === 1 ? 'stay' : 'stays'}`;
    messageElement.textContent = '';
  } catch (error) {
    messageElement.textContent = error.message;
  }
}

form.addEventListener('submit', event => {
  event.preventDefault();
  const location = locationInput.value.trim();
  if (!location) {
    listingsElement.replaceChildren();
    resultCountElement.textContent = '';
    messageElement.textContent = 'Enter a city or neighborhood to search.';
    locationInput.focus();
    return;
  }
  searchListings(location);
});
