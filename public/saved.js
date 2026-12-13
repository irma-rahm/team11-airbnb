const {
  formatDate,
  getOwnerId,
  listingPhoto,
  makeElement,
  nightsBetween,
  planCost,
  priceFormatter,
  readJson,
  savedStaysUrl,
  stayCost,
  totalCostFormatter
} = window.StayFinder;
const savedMessage = document.querySelector('#saved-message');
const savedStays = document.querySelector('#saved-stays');
const emptyPlan = document.querySelector('#empty-plan');
const savedCount = document.querySelector('#saved-count');
const savedNights = document.querySelector('#saved-nights');
const savedCost = document.querySelector('#saved-cost');
const savedCostNote = document.querySelector('#saved-cost-note');

function createSavedCard(stay) {
  const card = makeElement('article', 'saved-stay-card');
  card.append(listingPhoto(stay.photo, stay.name, 'saved-stay-photo'));

  const content = makeElement('div', 'saved-stay-content');
  content.append(makeElement('p', 'listing-location', stay.location));
  content.append(makeElement('h3', 'listing-name', stay.name));
  content.append(makeElement(
    'p',
    'saved-stay-dates',
    `${formatDate(stay.checkIn)} – ${formatDate(stay.checkOut)}`
  ));
  content.append(makeElement(
    'p',
    'saved-stay-price',
    stay.price == null || !Number.isFinite(stay.price)
      ? 'Nightly price unavailable'
      : `${priceFormatter.format(stay.price)} / night`
  ));
  const cost = stayCost(stay);
  const nights = nightsBetween(stay.checkIn, stay.checkOut);
  content.append(makeElement(
    'p',
    'saved-stay-total',
    cost == null
      ? `${nights} ${nights === 1 ? 'night' : 'nights'} · Total unavailable`
      : `${nights} ${nights === 1 ? 'night' : 'nights'} · ${totalCostFormatter.format(cost)} estimated stay total`
  ));

  const dateForm = makeElement('form', 'saved-date-form');
  const checkInField = makeElement('label', 'saved-date-field', 'Check-in');
  const checkInInput = document.createElement('input');
  checkInInput.type = 'date';
  checkInInput.value = stay.checkIn;
  checkInInput.min = new Date().toISOString().slice(0, 10);
  checkInField.append(checkInInput);

  const checkOutField = makeElement('label', 'saved-date-field', 'Check-out');
  const checkOutInput = document.createElement('input');
  checkOutInput.type = 'date';
  checkOutInput.value = stay.checkOut;
  checkOutInput.min = stay.checkIn;
  checkOutField.append(checkOutInput);

  checkInInput.addEventListener('change', () => {
    checkOutInput.min = checkInInput.value;
    dateForm.querySelector('.update-dates-button').disabled = (
      checkInInput.value === stay.checkIn && checkOutInput.value === stay.checkOut
    );
  });
  checkOutInput.addEventListener('change', () => {
    dateForm.querySelector('.update-dates-button').disabled = (
      checkInInput.value === stay.checkIn && checkOutInput.value === stay.checkOut
    );
  });

  const actions = makeElement('div', 'saved-card-actions');
  const updateButton = makeElement('button', 'secondary-button update-dates-button', 'Update dates');
  updateButton.type = 'submit';
  updateButton.disabled = true;
  const removeButton = makeElement('button', 'danger-button', 'Remove from plan');
  removeButton.type = 'button';
  const status = makeElement('p', 'saved-card-status');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');

  dateForm.addEventListener('submit', event => {
    event.preventDefault();
    updateStayDates(stay, checkInInput, checkOutInput, updateButton, status);
  });
  removeButton.addEventListener('click', () => removeSavedStay(stay, removeButton, status));
  actions.append(updateButton, removeButton);
  dateForm.append(checkInField, checkOutField, actions, status);
  content.append(dateForm);
  card.append(content);
  return card;
}

async function updateStayDates(stay, checkInInput, checkOutInput, button, status) {
  const newCheckIn = checkInInput.value;
  const newCheckOut = checkOutInput.value;
  if (!newCheckIn || !newCheckOut || newCheckOut <= newCheckIn) {
    status.textContent = 'Choose a check-out date after check-in.';
    return;
  }

  button.disabled = true;
  status.textContent = 'Updating dates…';
  try {
    const response = await fetch('/api/saved-stays', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ownerId: getOwnerId(),
        listingId: stay.listingId,
        checkIn: stay.checkIn,
        checkOut: stay.checkOut,
        newCheckIn,
        newCheckOut
      })
    });
    await readJson(response, 'Could not update this stay.');
    await loadSavedStays('Stay dates updated in your personal plan.');
  } catch (error) {
    status.textContent = error.message;
    button.disabled = false;
  }
}

async function removeSavedStay(stay, button, status) {
  button.disabled = true;
  status.textContent = 'Removing stay…';
  try {
    const response = await fetch('/api/saved-stays', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ownerId: getOwnerId(),
        listingId: stay.listingId,
        checkIn: stay.checkIn,
        checkOut: stay.checkOut
      })
    });
    await readJson(response, 'Could not remove this stay.');
    await loadSavedStays('Stay removed from your personal plan.');
  } catch (error) {
    status.textContent = error.message;
    button.disabled = false;
  }
}

async function loadSavedStays(updateMessage = '') {
  savedMessage.textContent = 'Loading saved stays…';
  try {
    const response = await fetch(savedStaysUrl());
    const stays = await readJson(response, 'Could not load saved stays.');
    savedStays.replaceChildren();
    savedCount.textContent = String(stays.length);
    savedNights.textContent = String(stays.reduce(
      (total, stay) => total + nightsBetween(stay.checkIn, stay.checkOut),
      0
    ));
    savedCost.textContent = totalCostFormatter.format(planCost(stays));
    const missingPrices = stays.filter(stay => stayCost(stay) == null).length;
    savedCostNote.textContent = missingPrices
      ? `Nightly price × nights; taxes and fees aren't included. ${missingPrices} ${missingPrices === 1 ? 'stay has' : 'stays have'} no price and ${missingPrices === 1 ? 'is' : 'are'} excluded.`
      : "Nightly price × nights; taxes and fees aren't included.";

    emptyPlan.hidden = stays.length > 0;
    stays.forEach(stay => savedStays.append(createSavedCard(stay)));
    savedMessage.textContent = updateMessage || (
      stays.length
        ? `${stays.length} saved ${stays.length === 1 ? 'stay' : 'stays'} in your personal plan.`
        : ''
    );
  } catch (error) {
    savedMessage.textContent = error.message;
    emptyPlan.hidden = true;
  }
}

loadSavedStays();
