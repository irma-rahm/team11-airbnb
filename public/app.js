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
const compareCountElement = document.querySelector('#compare-count');
const compareSelectedButton = document.querySelector('#compare-selected');
const compareMessageElement = document.querySelector('#compare-message');
const comparisonResultsElement = document.querySelector('#comparison-results');
let savedStayKeys = new Set();
let savedStayStatusReady = false;
const selectedStays = new Map();
let comparisonRequested = false;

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

function updateCompareSelection() {
  const count = selectedStays.size;
  compareCountElement.textContent = `${count} of 3 stays selected`;
  compareSelectedButton.disabled = count < 2;
  document.querySelectorAll('.compare-button').forEach(button => {
    const isSelected = selectedStays.has(button.dataset.listingId);
    button.textContent = isSelected ? 'Remove from Compare' : 'Add to Compare';
    button.setAttribute('aria-pressed', String(isSelected));
  });
  if (comparisonRequested) renderComparisonTable();
}

function toggleComparison(listing) {
  compareMessageElement.textContent = '';
  if (selectedStays.has(listing.listingId)) {
    selectedStays.delete(listing.listingId);
  } else if (selectedStays.size >= 3) {
    compareMessageElement.textContent = 'You can only compare up to 3 stays. Remove a stay before adding another.';
    return;
  } else {
    selectedStays.set(listing.listingId, listing);
  }
  updateCompareSelection();
}

function renderComparisonTable() {
  comparisonResultsElement.replaceChildren();
  if (selectedStays.size < 2) return;

  const stays = Array.from(selectedStays.values());
  const table = makeElement('table', 'comparison-table');
  const head = makeElement('thead');
  const headingRow = makeElement('tr');
  headingRow.append(makeElement('th', '', 'Stay detail'));
  stays.forEach((stay, index) => {
    headingRow.append(makeElement('th', '', `Stay ${index + 1}`));
  });
  head.append(headingRow);
  table.append(head);

  const body = makeElement('tbody');
  const rows = [
    ['Listing name', stay => stay.name || 'Unnamed listing'],
    ['Location', stay => stay.location || 'Location unavailable'],
    ['Price per night', stay => (
      typeof stay.price === 'number' && Number.isFinite(stay.price)
        ? `${priceFormatter.format(stay.price)} / night`
        : 'Price unavailable'
    )],
    ['Rating', stay => stay.rating == null ? 'Not rated' : `★ ${stay.rating} / 100`]
  ];
  rows.forEach(([label, getValue]) => {
    const row = makeElement('tr');
    row.append(makeElement('th', '', label));
    stays.forEach(stay => row.append(makeElement('td', '', getValue(stay))));
    body.append(row);
  });

  const removeRow = makeElement('tr');
  removeRow.append(makeElement('th', '', 'Selection'));
  stays.forEach(stay => {
    const cell = makeElement('td');
    const removeButton = makeElement('button', 'comparison-remove-button secondary-button', 'Remove');
    removeButton.type = 'button';
    removeButton.setAttribute('aria-label', `Remove ${stay.name || 'listing'} from comparison`);
    removeButton.addEventListener('click', () => toggleComparison(stay));
    cell.append(removeButton);
    removeRow.append(cell);
  });
  body.append(removeRow);
  table.append(body);

  const tableWrapper = makeElement('div', 'comparison-table-wrap');
  tableWrapper.append(table);
  comparisonResultsElement.append(tableWrapper);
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
  const compareButton = makeElement('button', 'compare-button');
  compareButton.type = 'button';
  compareButton.dataset.listingId = listing.listingId;
  compareButton.addEventListener('click', () => toggleComparison(listing));
  details.append(compareButton);
  const isSelected = selectedStays.has(listing.listingId);
  compareButton.textContent = isSelected ? 'Remove from Compare' : 'Add to Compare';
  compareButton.setAttribute('aria-pressed', String(isSelected));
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

compareSelectedButton.addEventListener('click', () => {
  comparisonRequested = true;
  renderComparisonTable();
});

maxPriceSelect.addEventListener('change', () => {
  if (locationInput.value.trim()) searchListings();
});

planMessageElement.textContent = 'Checking saved plan…';
loadSavedStayStatus().catch(error => {
  planMessageElement.textContent = error.message;
  updateSaveButtons();
});
