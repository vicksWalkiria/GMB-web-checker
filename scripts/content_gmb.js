function extractGMBData() {
    const href = window.location.href;
    const data = {
        name: null,
        address: null,
        phone: null,
        category: null,
        website: null,
        rating: null,
        reviewCount: null,
        geo: null,
        hours: null,
        url: href,
        isMaps: /google\.[a-z.]+\/maps/i.test(href)
    };

    try {
        // 0. Coordinates from Google Maps URL (!3dLAT!4dLNG preferred, fallback /@LAT,LNG)
        const exactCoord = href.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
        const viewCoord = href.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
        if (exactCoord) {
            data.geo = { lat: parseFloat(exactCoord[1]), lng: parseFloat(exactCoord[2]) };
        } else if (viewCoord) {
            data.geo = { lat: parseFloat(viewCoord[1]), lng: parseFloat(viewCoord[2]) };
        }

        // 1. Name (Search Knowledge Panel or Maps H1)
        const searchTitle = document.querySelector('h2[data-attrid="title"], div[data-attrid="title"], [data-attrid="title"] span');
        const h1 = document.querySelector('h1.DUwDvf, h1[class*="fontHeadline"], h1');
        if (searchTitle && searchTitle.innerText.trim()) {
            data.name = searchTitle.innerText.trim();
        } else if (h1 && h1.innerText.trim()) {
            data.name = h1.innerText.trim();
        }

        // 2. Website (ES + EN)
        const webLinks = Array.from(document.querySelectorAll('a[href]'));
        const webLink = webLinks.find(a => {
            const itemId = a.getAttribute('data-item-id') || '';
            const aria = (a.getAttribute('aria-label') || '').toLowerCase();
            const txt = (a.innerText || '').trim().toLowerCase();
            return itemId === 'authority' ||
                aria.includes('sitio web') ||
                aria.includes('website') ||
                txt === 'sitio web' ||
                txt === 'website' ||
                (a.classList.contains('ab_button') && (txt.includes('sitio web') || txt.includes('website')));
        });
        if (webLink && webLink.href && !webLink.href.startsWith('javascript:')) {
            data.website = webLink.href;
        }

        // 3. Phone (ES + EN)
        const phoneButton = document.querySelector('button[data-item-id^="phone:"]');
        if (phoneButton) {
            data.phone = phoneButton.getAttribute('data-item-id').replace(/^phone:(tel:)?/i, '').trim();
        } else {
            const ariaPhoneEl = Array.from(document.querySelectorAll('button[aria-label], a[aria-label], div[aria-label]'))
                .find(el => /(tel[eé]fono|phone)/i.test(el.getAttribute('aria-label') || ''));
            if (ariaPhoneEl) {
                const match = ariaPhoneEl.getAttribute('aria-label').match(/\+?[\d\s\-()]{8,}/);
                if (match) data.phone = match[0].trim();
            } else {
                const telLink = document.querySelector('a[href^="tel:"]');
                if (telLink) {
                    data.phone = telLink.getAttribute('href').replace(/^tel:/i, '').trim();
                } else {
                    const phoneSpan = Array.from(document.querySelectorAll('span, div'))
                        .find(el => el.children.length === 0 && /(tel[eé]fono|phone):\s*\+?[\d\s\-()]{8,}/i.test(el.innerText || ''));
                    if (phoneSpan) {
                        const m = phoneSpan.innerText.match(/(?:tel[eé]fono|phone):\s*(\+?[\d\s\-()]{8,})/i);
                        if (m) data.phone = m[1].trim();
                    }
                }
            }
        }

        // 4. Address (ES + EN)
        const addressButton = document.querySelector('button[data-item-id="address"]');
        if (addressButton) {
            data.address = (addressButton.getAttribute('aria-label') || addressButton.innerText || '')
                .replace(/^(direcci[oó]n|address):\s*/i, '').trim();
        } else {
            const addrEl = Array.from(document.querySelectorAll('button[aria-label], div[data-attrid*="address"]'))
                .find(el => /(direcci[oó]n|address)/i.test(el.getAttribute('aria-label') || el.getAttribute('data-attrid') || ''));
            if (addrEl) {
                const raw = addrEl.getAttribute('aria-label') || addrEl.innerText || '';
                data.address = raw.replace(/^(direcci[oó]n|address):\s*/i, '').trim();
            }
        }

        // 5. Category (ES + EN)
        const mapsCat = document.querySelector('button[jsaction*="category"], button.DkEaL, button.fontBodyMedium');
        const searchCat = document.querySelector('div[data-attrid="kc:/local:primary category"], span[data-attrid="kc:/local:primary category"]');
        if (searchCat && searchCat.innerText.trim()) {
            data.category = searchCat.innerText.trim();
        } else if (mapsCat && mapsCat.innerText.trim()) {
            data.category = mapsCat.innerText.trim();
        }

        // 6. Rating & Reviews
        const ratingEl = document.querySelector('div.F7nice span[aria-hidden="true"], span.Aq14fc');
        if (ratingEl) {
            const val = parseFloat(ratingEl.innerText.replace(',', '.'));
            if (!Number.isNaN(val) && val > 0 && val <= 5) data.rating = val;
        }
        const reviewsEl = document.querySelector('div.F7nice span[aria-label*="reseñ"], div.F7nice span[aria-label*="review"], span.hqzQac');
        if (reviewsEl) {
            const rawRev = reviewsEl.getAttribute('aria-label') || reviewsEl.innerText || '';
            const m = rawRev.replace(/\./g, '').match(/(\d+)/);
            if (m) data.reviewCount = parseInt(m[1], 10);
        }

        // 7. Opening hours summary (if expanded/present)
        const hoursEl = document.querySelector('[aria-label*="Horario"], [aria-label*="Hours"], table.eK4R0e');
        if (hoursEl) {
            const txt = (hoursEl.getAttribute('aria-label') || hoursEl.innerText || '').trim();
            if (txt) data.hours = txt.slice(0, 260);
        }
    } catch (e) {
        console.error("GMB-Web Extractor Error:", e);
    }

    return data;
}

extractGMBData();
