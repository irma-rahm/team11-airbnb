(() => {
  const priceFormatter = new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0
  });
  const totalCostFormatter = new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

  function makeElement(tag, className = '', text = '') {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text) element.textContent = text;
    return element;
  }

  function listingPhoto(url, alt, className) {
    if (!url) {
      return makeElement('div', `photo-placeholder ${className}`, 'Photo unavailable');
    }

    const photo = document.createElement('img');
    photo.className = className;
    photo.src = url;
    photo.alt = alt;
    photo.loading = 'lazy';
    photo.referrerPolicy = 'no-referrer';
    photo.addEventListener('error', () => {
      photo.replaceWith(makeElement('div', `photo-placeholder ${className}`, 'Photo unavailable'));
    }, { once: true });
    return photo;
  }

  async function readJson(response, fallbackMessage) {
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || fallbackMessage);
    }
    return data;
  }

  function formatDate(value) {
    const date = new Date(`${value}T00:00:00.000Z`);
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC'
    }).format(date);
  }

  function nightsBetween(checkIn, checkOut) {
    const nights = (Date.parse(`${checkOut}T00:00:00Z`) - Date.parse(`${checkIn}T00:00:00Z`)) / 86400000;
    return Number.isFinite(nights) ? Math.max(0, nights) : 0;
  }

  function stayCost(stay) {
    if (typeof stay.price !== 'number' || !Number.isFinite(stay.price)) {
      return null;
    }
    return stay.price * nightsBetween(stay.checkIn, stay.checkOut);
  }

  function planCost(stays) {
    return stays.reduce((total, stay) => {
      const cost = stayCost(stay);
      return cost == null ? total : total + cost;
    }, 0);
  }

  window.StayFinder = {
    formatDate,
    listingPhoto,
    makeElement,
    nightsBetween,
    planCost,
    priceFormatter,
    readJson,
    stayCost,
    totalCostFormatter
  };
})();
