const {
  getOwnerId,
  listingPhoto,
  makeElement,
  priceFormatter,
  readJson,
  savedStaysUrl
} = window.StayFinder;
const searchForm = document.querySelector('#search-form');
const locationInput = document.querySelector('#location');
const sortSelect = document.querySelector('#sort-order');
const maxPriceSelect = document.querySelector('#max-price');
const checkInInput = document.querySelector('#check-in');
const checkOutInput = document.querySelector('#check-out');
const listingsElement = document.querySelector('#listings');
const messageElement = document.querySelector('#message');
const resultCountElement = document.querySelector('#result-count');
const planMessageElement = document.querySelector('#plan-message');
let savedStayKeys = new Set();
let savedStayStatusReady = false;

function stayKey(listingId, checkIn, checkOut) {
  return `${listingId}|${checkIn}|${checkOut}`;
}

function updateSaveButtons() {
  document.querySelectorAll('.save-button').forEach(button => {
    const key = stayKey(button.dataset.listingId, checkInInput.value, checkOutInput.value);
    button.textContent = savedStayKeys.has(key) ? 'Unsave stay' : 'Save stay';
    button.disabled = !savedStayStatusReady || button.dataset.busy === 'true';
  });
}

async function loadSavedStayStatus() {
  const response = await fetch(savedStaysUrl());
  const stays = await readJson(response, 'Could not check the saved plan.');
  savedStayKeys = new Set(stays.map(stay => stayKey(stay.listingId, stay.checkIn, stay.checkOut)));
  savedStayStatusReady = true;
  updateSaveButtons();
  if (planMessageElement.textContent === 'Checking saved plan…') {
    planMessageElement.textContent = '';
  }
}

function createListingCard(listing) {
  const card = makeElement('article', 'listing-card');
  card.append(listingPhoto(listing.photo, listing.name, 'listing-photo'));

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

  const saveButton = makeElement('button', 'save-button', 'Save stay');
  saveButton.type = 'button';
  saveButton.dataset.listingId = listing.listingId;
  saveButton.disabled = !savedStayStatusReady;
  const saveStatus = makeElement('p', 'save-status');
  saveStatus.setAttribute('role', 'status');
  saveStatus.setAttribute('aria-live', 'polite');
  saveButton.addEventListener('click', () => saveListing(listing.listingId, saveButton, saveStatus));
  details.append(saveButton);
  details.append(saveStatus);
  card.append(details);
  return card;
}

async function searchListings() {
  const location = locationInput.value.trim();
  listingsElement.replaceChildren();
  resultCountElement.textContent = '';
  if (!location) {
    messageElement.textContent = 'Enter a city or neighborhood to search.';
    locationInput.focus();
    return;
  }

  messageElement.textContent = 'Searching stays…';
  try {
    const query = new URLSearchParams({
      location,
      sort: sortSelect.value,
      maxPrice: maxPriceSelect.value
    });
    const response = await fetch(`/api/listings?${query}`);
    const listings = await readJson(response, 'Could not search listings.');
    if (listings.length === 0) {
      messageElement.textContent = `No stays found for “${location}” with that budget.`;
      return;
    }

    listings.forEach(listing => listingsElement.append(createListingCard(listing)));
    updateSaveButtons();
    resultCountElement.textContent = `${listings.length} ${listings.length === 1 ? 'stay' : 'stays'}`;
    messageElement.textContent = '';
  } catch (error) {
    messageElement.textContent = error.message;
  }
}

async function saveListing(listingId, button, status) {
  const checkIn = checkInInput.value;
  const checkOut = checkOutInput.value;
  if (!checkIn || !checkOut || checkOut <= checkIn) {
    status.textContent = 'Choose check-in and check-out dates above first.';
    planMessageElement.textContent = 'Choose a check-in and a later check-out date before saving.';
    checkInInput.focus();
    return;
  }

  if (!savedStayStatusReady) {
    status.textContent = 'Could not check the saved plan. Refresh the page and try again.';
    return;
  }

  const key = stayKey(listingId, checkIn, checkOut);
  const isSaved = savedStayKeys.has(key);
  const method = isSaved ? 'DELETE' : 'POST';
  button.dataset.busy = 'true';
  updateSaveButtons();
  status.textContent = isSaved ? 'Removing…' : 'Saving…';
  planMessageElement.textContent = isSaved ? 'Removing stay…' : 'Saving stay…';
  try {
    const response = await fetch('/api/saved-stays', {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ownerId: getOwnerId(), listingId, checkIn, checkOut })
    });
    const result = await readJson(
      response,
      isSaved ? 'Could not remove this stay.' : 'Could not save this stay.'
    );

    if (isSaved) {
      savedStayKeys.delete(key);
      status.textContent = 'Removed from your saved plan.';
    } else {
      savedStayKeys.add(key);
      status.textContent = result.alreadySaved
        ? 'Already in your saved plan for those dates.'
        : 'Saved. Open Saved plan to review it.';
    }
    planMessageElement.textContent = status.textContent;
  } catch (error) {
    status.textContent = error.message;
    planMessageElement.textContent = error.message;
  } finally {
    delete button.dataset.busy;
    updateSaveButtons();
  }
}

const today = new Date().toISOString().slice(0, 10);
checkInInput.min = today;
checkOutInput.min = today;
checkInInput.addEventListener('change', () => {
  checkOutInput.min = checkInInput.value || today;
  updateSaveButtons();
});
checkOutInput.addEventListener('change', updateSaveButtons);

searchForm.addEventListener('submit', event => {
  event.preventDefault();
  searchListings();
});

sortSelect.addEventListener('change', () => {
  if (locationInput.value.trim()) searchListings();
});

maxPriceSelect.addEventListener('change', () => {
  if (locationInput.value.trim()) searchListings();
});

planMessageElement.textContent = 'Checking saved plan…';
loadSavedStayStatus().catch(error => {
  planMessageElement.textContent = error.message;
  updateSaveButtons();
});
