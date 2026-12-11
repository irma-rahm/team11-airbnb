const {
  formatDate,
  listingPhoto,
  makeElement,
  nightsBetween,
  priceFormatter,
  readJson,
  stayCost,
  totalCostFormatter
} = window.StayFinder;
const upcomingCount = document.querySelector('#upcoming-count');
const nextCheckIn = document.querySelector('#next-check-in');
const plannedNights = document.querySelector('#planned-nights');
const plannedNightsDetail = document.querySelector('#planned-nights-detail');
const plannedNightsNotice = document.querySelector('#planned-nights-notice');
const upcomingMessage = document.querySelector('#upcoming-message');
const upcomingStays = document.querySelector('#upcoming-stays');
const emptyUpcoming = document.querySelector('#empty-upcoming');
const dashboardForm = document.querySelector('#dashboard-form');
const marketInput = document.querySelector('#dashboard-market');
const marketOptions = document.querySelector('#market-options');
const dashboardMessage = document.querySelector('#dashboard-message');
const neighborhoodPrices = document.querySelector('#neighborhood-prices');

plannedNightsNotice.addEventListener('click', () => {
  const isExpanded = plannedNightsNotice.getAttribute('aria-expanded') === 'true';
  plannedNightsDetail.hidden = isExpanded;
  plannedNightsNotice.setAttribute('aria-expanded', String(!isExpanded));
  plannedNightsNotice.setAttribute(
    'aria-label',
    isExpanded ? 'Show how planned nights are calculated' : 'Hide planned nights calculation'
  );
});

function createUpcomingCard(stay) {
  const card = makeElement('article', 'upcoming-card');
  card.append(listingPhoto(stay.photo, stay.name, 'upcoming-photo'));

  const content = makeElement('div', 'upcoming-content');
  content.append(makeElement('p', 'listing-location', stay.location));
  content.append(makeElement('h3', 'listing-name', stay.name));
  content.append(makeElement('p', 'upcoming-date', `${formatDate(stay.checkIn)} – ${formatDate(stay.checkOut)}`));
  const nights = nightsBetween(stay.checkIn, stay.checkOut);
  const cost = stayCost(stay);
  const stayMeta = makeElement('div', 'upcoming-meta');
  stayMeta.append(makeElement('span', 'upcoming-nights', `${nights} ${nights === 1 ? 'night' : 'nights'}`));
  stayMeta.append(makeElement(
    'span',
    'upcoming-price',
    stay.price == null || !Number.isFinite(stay.price)
      ? 'Price unavailable'
      : `${priceFormatter.format(stay.price)} / night`
  ));
  content.append(stayMeta);
  content.append(makeElement(
    'p',
    'upcoming-total',
    cost == null ? 'Stay estimate unavailable' : `Est. total ${totalCostFormatter.format(cost)}`
  ));
  card.append(content);
  return card;
}

async function loadUpcomingStays() {
  try {
    const response = await fetch('/api/saved-stays');
    const stays = await readJson(response, 'Could not load upcoming stays.');
    const today = new Date().toISOString().slice(0, 10);
    const upcoming = stays
      .filter(stay => stay.checkOut >= today)
      .sort((a, b) => a.checkIn.localeCompare(b.checkIn));

    upcomingCount.textContent = String(upcoming.length);
    nextCheckIn.textContent = upcoming.length ? formatDate(upcoming[0].checkIn) : '—';
    const nightCounts = upcoming.map(stay => nightsBetween(stay.checkIn, stay.checkOut));
    const nightsTotal = nightCounts.reduce((total, nights) => total + nights, 0);
    plannedNights.textContent = String(nightsTotal);
    plannedNightsDetail.textContent = upcoming.length
      ? `${nightsTotal} = ${nightCounts.join(' + ')} nights across ${upcoming.length} upcoming saved ${upcoming.length === 1 ? 'stay' : 'stays'}.`
      : 'Nights are counted from upcoming stays in your saved plan.';
    upcomingStays.replaceChildren();
    emptyUpcoming.hidden = upcoming.length > 0;
    if (upcoming.length === 0) {
      upcomingMessage.textContent = '';
      return;
    }

    upcoming.slice(0, 3).forEach(stay => upcomingStays.append(createUpcomingCard(stay)));
    upcomingMessage.textContent = upcoming.length > 3
      ? `Showing the next 3 of ${upcoming.length} planned stays.`
      : `${upcoming.length} planned ${upcoming.length === 1 ? 'stay' : 'stays'}.`;
  } catch (error) {
    upcomingMessage.textContent = error.message;
    emptyUpcoming.hidden = true;
  }
}

async function loadMarkets() {
  try {
    const response = await fetch('/api/markets');
    const markets = await readJson(response, 'Could not load markets.');
    marketOptions.replaceChildren();
    markets.forEach(market => {
      const option = document.createElement('option');
      option.value = market;
      marketOptions.append(option);
    });
  } catch (error) {
    dashboardMessage.textContent = error.message;
  }
}

function createNeighborhoodRow(neighborhood, maxPrice) {
  const row = makeElement('article', 'neighborhood-row');
  const details = makeElement('div', 'neighborhood-details');
  details.append(makeElement('h3', 'neighborhood-name', neighborhood.name));
  details.append(makeElement('p', 'neighborhood-count', `${neighborhood.listingCount} listings`));

  const barTrack = makeElement('div', 'price-bar-track');
  barTrack.setAttribute('aria-hidden', 'true');
  const bar = makeElement('div', 'price-bar');
  bar.style.width = `${Math.max(4, (neighborhood.averageNightlyPrice / maxPrice) * 100)}%`;
  barTrack.append(bar);
  details.append(barTrack);

  row.append(
    details,
    makeElement('p', 'neighborhood-average', `${priceFormatter.format(neighborhood.averageNightlyPrice)} / night`)
  );
  return row;
}

async function compareNeighborhoods(market) {
  neighborhoodPrices.replaceChildren();
  dashboardMessage.textContent = 'Comparing prices…';
  try {
    const query = new URLSearchParams({ market });
    const response = await fetch(`/api/neighborhood-prices?${query}`);
    const results = await readJson(response, 'Could not compare neighborhood prices.');
    if (results.length === 0) {
      dashboardMessage.textContent = `No neighborhood prices found for “${market}”. Choose a market from the suggestions.`;
      return;
    }

    const maxPrice = Math.max(...results.map(item => item.averageNightlyPrice));
    results.forEach(item => neighborhoodPrices.append(createNeighborhoodRow(item, maxPrice)));
    dashboardMessage.textContent = `The ${results.length} most affordable neighborhoods in ${market}.`;
  } catch (error) {
    dashboardMessage.textContent = error.message;
  }
}

dashboardForm.addEventListener('submit', event => {
  event.preventDefault();
  const market = marketInput.value.trim();
  if (market) compareNeighborhoods(market);
});

loadUpcomingStays();
loadMarkets();
