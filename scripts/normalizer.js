const Normalizer = {
    normalizePhone: (phoneStr) => {
        if (!phoneStr) return '';
        const digits = String(phoneStr).replace(/\D/g, '');
        if (digits.startsWith('0034') && digits.length >= 13) return digits.substring(4);
        if (digits.startsWith('34') && digits.length === 11) return digits.substring(2);
        return digits;
    },

    normalizeText: (text) => {
        if (!text) return '';
        return String(text)
            .toLowerCase()
            .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
            .replace(/[^\w\s]/gi, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    },

    normalizeAddress: (addressStr) => {
        if (!addressStr) return '';
        let norm = Normalizer.normalizeText(addressStr);
        norm = norm.replace(/\b(c|cl|calle)\b/g, 'calle');
        norm = norm.replace(/\b(av|avda|avenida)\b/g, 'avenida');
        norm = norm.replace(/\b(pl|plza|pza|plaza)\b/g, 'plaza');
        norm = norm.replace(/\b(po|paseo)\b/g, 'paseo');
        norm = norm.replace(/\b(ctra|carretera)\b/g, 'carretera');
        norm = norm.replace(/\b(pol|poligono)\b/g, 'poligono');
        norm = norm.replace(/\b(urb|urbanizacion)\b/g, 'urbanizacion');
        norm = norm.replace(/\b(no|num|numero)\b/g, '');
        return norm.replace(/\s+/g, ' ').trim();
    },

    extractPostalCode: (addressStr) => {
        if (!addressStr) return '';
        const match = String(addressStr).match(/\b(\d{5})\b/);
        return match ? match[1] : '';
    },

    stripTrackingParams: (rawUrl) => {
        if (!rawUrl) return '';
        try {
            const u = new URL(rawUrl);
            const dropPrefixes = ['utm_', 'fbclid', 'gclid', 'yclid', 'mc_cid', 'mc_eid', 'ref'];
            for (const key of [...u.searchParams.keys()]) {
                const lower = key.toLowerCase();
                if (dropPrefixes.some(p => lower === p || lower.startsWith(p))) {
                    u.searchParams.delete(key);
                }
            }
            u.hash = '';
            return u.href.replace(/\/$/, '');
        } catch {
            return String(rawUrl).replace(/\/$/, '');
        }
    },

    escapeHtml: (str) => {
        if (str == null) return '';
        return String(str).replace(/[&<>"']/g, ch => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        }[ch]));
    }
};

if (typeof module !== 'undefined' && module.exports) {
    module.exports = Normalizer;
}
