class WebExtractor {
    constructor(htmlString, url) {
        this.html = htmlString || '';
        this.url = url || '';
        const parser = new DOMParser();
        this.doc = parser.parseFromString(this.html, 'text/html');
    }

    extract() {
        return {
            title: (this.doc.title || '').trim(),
            metaDescription: this.getMeta('description'),
            metaRobots: this.getMeta('robots'),
            canonical: this.getCanonical(),
            h1: this.getH1(),
            jsonLd: this.getJsonLd(),
            phones: this.extractPhones(),
            socialLinks: this.extractSocialLinks(),
            hasMapsEmbed: this.detectMapsEmbed(),
            texts: this.getVisibleText()
        };
    }

    getMeta(name) {
        const meta = this.doc.querySelector(`meta[name="${name}"i]`);
        return meta ? (meta.getAttribute('content') || '').trim() : '';
    }

    getCanonical() {
        const link = this.doc.querySelector('link[rel="canonical"i]');
        return link ? (link.getAttribute('href') || '').trim() : '';
    }

    getH1() {
        const h1s = Array.from(this.doc.querySelectorAll('h1'));
        return h1s.map(h => (h.textContent || '').trim()).filter(Boolean).join(' | ');
    }

    getJsonLd() {
        const scripts = Array.from(this.doc.querySelectorAll('script[type="application/ld+json"]'));
        const schemas = [];

        const pushNode = (node) => {
            if (!node || typeof node !== 'object') return;
            if (Array.isArray(node)) {
                node.forEach(pushNode);
            } else if (Array.isArray(node['@graph'])) {
                node['@graph'].forEach(pushNode);
            } else {
                schemas.push(node);
            }
        };

        scripts.forEach(script => {
            try {
                const raw = (script.textContent || script.innerText || '').trim();
                if (!raw) return;
                pushNode(JSON.parse(raw));
            } catch (e) {
                console.warn('Error parsing JSON-LD', e);
            }
        });

        return schemas;
    }

    getCleanBodyText() {
        if (!this.doc.body) return '';
        const clone = this.doc.body.cloneNode(true);
        clone.querySelectorAll('script, style, noscript, svg, template').forEach(el => el.remove());
        return (clone.textContent || '').replace(/\s+/g, ' ').trim();
    }

    extractPhones() {
        const found = new Set();

        // 1. Primary: explicit tel: links (zero false positives)
        Array.from(this.doc.querySelectorAll('a[href^="tel:"i]')).forEach(a => {
            const raw = (a.getAttribute('href') || '').replace(/^tel:/i, '').trim();
            const norm = typeof Normalizer !== 'undefined' ? Normalizer.normalizePhone(raw) : raw.replace(/\D/g, '');
            if (norm.length >= 7) found.add(norm);
        });

        // 2. Fallback: cleaned visible text (without script/style noise)
        const cleanText = this.getCleanBodyText();
        const esRegex = /(?:\+34|0034|34)?[\s.-]*([6789](?:[\s.-]*\d){8})\b/g;
        for (const m of cleanText.matchAll(esRegex)) {
            found.add(m[1].replace(/\D/g, ''));
        }

        return Array.from(found);
    }

    extractSocialLinks() {
        const socialHosts = [
            'instagram.com', 'facebook.com', 'linkedin.com', 'youtube.com',
            'tiktok.com', 'x.com', 'twitter.com', 'pinterest.com'
        ];
        const found = new Set();
        Array.from(this.doc.querySelectorAll('a[href]')).forEach(a => {
            const raw = (a.getAttribute('href') || '').trim();
            if (!raw || raw.startsWith('#') || raw.startsWith('javascript:')) return;
            try {
                const u = new URL(raw, this.url || 'https://example.com');
                const host = u.hostname.replace(/^www\./i, '').toLowerCase();
                if (socialHosts.some(sh => host === sh || host.endsWith('.' + sh))) {
                    if (!/\/(sharer|share|intent\/tweet)/i.test(u.pathname)) {
                        found.add(u.href.split('?')[0].replace(/\/$/, ''));
                    }
                }
            } catch {}
        });
        return Array.from(found);
    }

    detectMapsEmbed() {
        return Boolean(
            this.doc.querySelector('iframe[src*="google.com/maps"], iframe[src*="maps.google."], a[href*="google.com/maps/place"], a[href*="maps.app.goo.gl"], a[href*="g.page/"], a[href*="share.google/"]')
        );
    }

    getVisibleText() {
        const elements = Array.from(this.doc.querySelectorAll('h1, h2, h3, p, li, a, address, footer'));
        return elements.map(el => (el.textContent || '').trim()).filter(Boolean).join(' ').substring(0, 14000);
    }

    normalizeHost(host) {
        if (!host) return '';
        return host.replace(/^www\./, '').toLowerCase();
    }

    extractInternalLinks(baseUrl) {
        if (!baseUrl) return [];
        let baseObj;
        try {
            baseObj = new URL(baseUrl);
        } catch {
            return [];
        }

        const links = Array.from(this.doc.querySelectorAll('a[href]'));
        const internal = new Set();

        links.forEach(a => {
            const rawHref = a.getAttribute('href');
            if (!rawHref) return;
            const href = rawHref.trim();
            if (href.startsWith('javascript:') || href.startsWith('mailto:') || href.startsWith('tel:') || href.startsWith('#')) return;

            try {
                const urlObj = new URL(href, baseUrl);
                if (this.normalizeHost(urlObj.hostname) === this.normalizeHost(baseObj.hostname)) {
                    urlObj.hash = '';
                    const cleanUrl = urlObj.href.split('?')[0];
                    if (!cleanUrl.match(/\.(pdf|jpg|jpeg|png|gif|webp|svg|xml|json|css|js|zip|woff2?)$/i)) {
                        internal.add(cleanUrl);
                    }
                }
            } catch {}
        });

        return Array.from(internal);
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = WebExtractor;
}
