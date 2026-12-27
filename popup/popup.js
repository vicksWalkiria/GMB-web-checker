const STATUS_SVGS = {
    success: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>',
    critical: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>',
    medium: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
    low: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>',
    info: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>'
};

document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('btn-analyze').addEventListener('click', startAnalysis);
    document.getElementById('btn-retry').addEventListener('click', () => switchState('initial-state'));

    document.querySelectorAll('.accordion-header').forEach(button => {
        button.addEventListener('click', () => {
            const isExpanded = button.getAttribute('aria-expanded') === 'true';
            button.setAttribute('aria-expanded', String(!isExpanded));
        });
    });
});

function switchState(stateId) {
    document.querySelectorAll('.state-view').forEach(el => {
        el.classList.remove('active');
        el.classList.add('hidden');
    });
    const activeEl = document.getElementById(stateId);
    activeEl.classList.remove('hidden');
    setTimeout(() => activeEl.classList.add('active'), 10);
}

function updateLoading(text) {
    document.getElementById('loading-status').textContent = text;
}

function showError(msg) {
    document.getElementById('error-message').textContent = msg;
    switchState('error-state');
}

function isGoogleMapsOrSearch(url) {
    if (!url) return false;
    return /^https?:\/\/(www\.)?google\.[a-z.]+\/(maps|search)/i.test(url);
}

async function startAnalysis() {
    try {
        switchState('loading-state');

        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (!tab || !isGoogleMapsOrSearch(tab.url)) {
            throw new Error('Abre una ficha de Google Maps o Google Search (google.es, google.com...) para analizar.');
        }

        updateLoading('Extrayendo datos de la ficha de Google...');

        const injectionResults = await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            files: ['scripts/content_gmb.js']
        });

        const gmbData = injectionResults && injectionResults[0] ? injectionResults[0].result : null;
        if (!gmbData || !gmbData.name) {
            throw new Error('No se detectó una ficha de Google abierta en esta pestaña.');
        }
        if (!gmbData.website) {
            throw new Error('La ficha no tiene sitio web enlazado para comparar.');
        }

        updateLoading('Descargando web oficial (Home)...');

        const homeResponse = await new Promise((resolve) => {
            chrome.runtime.sendMessage({ action: "FETCH_WEBSITE", url: gmbData.website }, resolve);
        });

        if (!homeResponse || !homeResponse.success) {
            throw new Error('No se pudo descargar la web: ' + (homeResponse ? homeResponse.error : 'Sin respuesta'));
        }

        let webData = typeof homeResponse.data === 'string'
            ? { html: homeResponse.data, finalUrl: gmbData.website, redirected: false, status: 200, xRobotsTag: '', isBlocked: false }
            : { ...(homeResponse.data || {}) };

        webData.analyzedPages = [];
        webData.socialLinks = [];
        webData.hasMapsEmbed = false;

        let internalLinks = [];
        if (!webData.isBlocked && webData.html) {
            const extractor = new WebExtractor(webData.html, webData.finalUrl || gmbData.website);
            const extracted = extractor.extract();
            const sourceU = webData.finalUrl || gmbData.website;
            webData = {
                ...webData,
                ...extracted,
                phones: extracted.phones.map(p => ({ value: p, sourceUrl: sourceU })),
                jsonLd: extracted.jsonLd.map(s => ({ ...s, sourceUrl: sourceU })),
                texts: [{ text: extracted.texts, sourceUrl: sourceU }],
                socialLinks: extracted.socialLinks || [],
                hasMapsEmbed: Boolean(extracted.hasMapsEmbed),
                analyzedPages: [sourceU]
            };
            internalLinks = extractor.extractInternalLinks(sourceU);
        } else {
            webData = {
                ...webData,
                title: '', metaDescription: '', metaRobots: '', canonical: '', h1: '',
                jsonLd: [], phones: [], texts: [], socialLinks: [], hasMapsEmbed: false, analyzedPages: []
            };
        }

        let candidateLinks = [];
        if (internalLinks.length > 0) {
            candidateLinks = internalLinks
                .map(url => ({ url, score: scoreInternalLink(url, gmbData) }))
                .filter(item => item.score > 0)
                .sort((a, b) => b.score - a.score)
                .map(item => item.url);

            const targetLinks = candidateLinks.slice(0, 7);
            if (targetLinks.length > 0) {
                updateLoading(`Rastreando páginas internas (${targetLinks.length})...`);
                const resultsArray = await Promise.all(targetLinks.map(link =>
                    new Promise(resolve => chrome.runtime.sendMessage({ action: "FETCH_WEBSITE", url: link }, resolve))
                        .then(res => ({ url: link, res }))
                ));

                const socialSet = new Set(webData.socialLinks);
                for (const { url, res } of resultsArray) {
                    if (res && res.success && res.data && !res.data.isBlocked && res.data.html) {
                        const finalU = res.data.finalUrl || url;
                        const extractor = new WebExtractor(res.data.html, finalU);
                        const extracted = extractor.extract();

                        webData.analyzedPages.push(finalU);
                        webData.phones.push(...extracted.phones.map(p => ({ value: p, sourceUrl: finalU })));
                        webData.jsonLd.push(...extracted.jsonLd.map(s => ({ ...s, sourceUrl: finalU })));
                        webData.texts.push({ text: extracted.texts, sourceUrl: finalU });
                        if (extracted.hasMapsEmbed) webData.hasMapsEmbed = true;
                        (extracted.socialLinks || []).forEach(s => socialSet.add(s));
                    }
                }
                webData.socialLinks = Array.from(socialSet);
            }
        }

        webData.candidatePages = candidateLinks;

        const comparator = new Comparator(gmbData, webData);
        const results = comparator.compare();

        renderResults(results, gmbData);
        document.getElementById('btn-export').onclick = () => copyWithFeedback('btn-export', buildMarkdownReport(results, gmbData), 'Informe copiado');
        document.getElementById('btn-copy-jsonld').onclick = () => copyWithFeedback('btn-copy-jsonld', results.suggestedJsonLd, 'JSON-LD copiado');
        switchState('result-state');
    } catch (e) {
        console.error(e);
        showError(e.message || 'Error desconocido.');
    }
}

function renderResults(results, gmbData) {
    const esc = Normalizer.escapeHtml;

    // GMB summary header
    const summaryEl = document.getElementById('gmb-summary');
    const tags = [];
    if (gmbData.category) tags.push(`<span class="gmb-tag">${esc(gmbData.category)}</span>`);
    if (gmbData.rating) tags.push(`<span class="gmb-tag">${esc(gmbData.rating)} / 5${gmbData.reviewCount ? ` (${esc(gmbData.reviewCount)})` : ''}</span>`);
    if (gmbData.geo) tags.push(`<span class="gmb-tag">Geo OK</span>`);
    summaryEl.innerHTML = `<div class="gmb-title">${esc(gmbData.name || 'Ficha')}</div><div class="gmb-meta">${tags.join('')}</div>`;

    // Score card
    document.getElementById('score-text').textContent = results.score;
    document.getElementById('score-path').style.strokeDasharray = `${results.score}, 100`;
    document.getElementById('score-label').textContent = results.label;

    const scoreCard = document.querySelector('.score-card');
    scoreCard.className = 'score-card ' + (results.score >= 85 ? 'score-high' : results.score >= 50 ? 'score-med' : 'score-low');

    const renderList = (id, items) => {
        const container = document.getElementById(id);
        if (!items || items.length === 0) {
            container.innerHTML = '<div class="content-inner"><p class="result-text">Sin datos</p></div>';
            return;
        }
        const html = items.map(item => {
            const st = STATUS_SVGS[item.status] ? item.status : 'info';
            return `
                <div class="result-item">
                    <div class="status-icon ${st}">${STATUS_SVGS[st]}</div>
                    <div class="result-text">
                        <strong>${esc(item.text)}</strong>
                        ${item.details ? `<span>${esc(item.details)}</span>` : ''}
                    </div>
                </div>
            `;
        }).join('');
        container.innerHTML = `<div class="content-inner">${html}</div>`;
    };

    renderList('results-url', results.url);
    renderList('results-nap', results.nap);
    renderList('results-schema', results.schema);
    renderList('results-services', results.services);

    // Analyzed & candidate pages
    const pagesList = document.getElementById('analyzed-pages-list');
    if (results.analyzedPages && results.analyzedPages.length > 0) {
        const homeUrl = results.analyzedPages[0];
        let html = `<strong>Páginas analizadas (${results.analyzedPages.length}):</strong><ul>`;
        html += `<li><a href="${esc(homeUrl)}" target="_blank" rel="noopener">Home: ${esc(homeUrl)}</a></li>`;
        for (let i = 1; i < results.analyzedPages.length; i++) {
            const p = results.analyzedPages[i];
            const label = getPageLabel(p, gmbData);
            html += `<li><a href="${esc(p)}" target="_blank" rel="noopener">${esc(label)}: ${esc(p)}</a></li>`;
        }
        html += '</ul>';
        pagesList.innerHTML = html;
        pagesList.style.display = 'block';
    } else {
        pagesList.innerHTML = '';
        pagesList.style.display = 'none';
    }
}

function copyWithFeedback(btnId, text, successLabel) {
    const btn = document.getElementById(btnId);
    const labelSpan = btn.querySelector('span');
    navigator.clipboard.writeText(text).then(() => {
        const orig = labelSpan.textContent;
        labelSpan.textContent = successLabel;
        setTimeout(() => { labelSpan.textContent = orig; }, 2000);
    }).catch(() => {
        showError('No se pudo copiar al portapapeles.');
    });
}

function buildMarkdownReport(results, gmbData) {
    const tagMap = { success: '[OK]', critical: '[CRÍTICO]', medium: '[MEDIO]', low: '[BAJO]', info: '[INFO]' };
    const mapItems = (items) => (items || []).map(item => {
        let line = `- **${tagMap[item.status] || '[INFO]'}** ${item.text}`;
        if (item.details) line += ` *(${item.details})*`;
        return line;
    }).join('\n');

    let md = `# Auditoría SEO Local: ${gmbData.name || 'Ficha'}\n\n`;
    md += `- **Score de Coherencia:** ${results.score}/100 (${results.label})\n`;
    if (gmbData.category) md += `- **Categoría GMB:** ${gmbData.category}\n`;
    if (gmbData.website) md += `- **Web enlazada:** ${gmbData.website}\n`;
    md += `\n## URL, HTTPS, Indexabilidad y Canonical\n${mapItems(results.url)}\n\n`;
    md += `## NAP y Google Maps\n${mapItems(results.nap)}\n\n`;
    md += `## Schema Markup y Geo\n${mapItems(results.schema)}\n\n`;
    md += `## Categoría, Servicios y Meta\n${mapItems(results.services)}\n\n`;

    if (results.analyzedPages && results.analyzedPages.length > 0) {
        md += `## Páginas Analizadas\n`;
        results.analyzedPages.forEach((p, idx) => {
            md += `- ${idx === 0 ? 'Home' : getPageLabel(p, gmbData)}: ${p}\n`;
        });
        md += '\n';
    }
    if (results.suggestedJsonLd) {
        md += `## JSON-LD LocalBusiness sugerido\n\`\`\`html\n${results.suggestedJsonLd}\n\`\`\`\n`;
    }
    return md;
}

function scoreInternalLink(url, gmbData) {
    let path = '';
    try { path = new URL(url).pathname.toLowerCase(); } catch { path = url.toLowerCase(); }
    let score = 0;
    if (/(contacto|contact)/i.test(path)) score = 100;
    else if (/(sobre|nosotros|quienes-somos|about|equipo)/i.test(path)) score = 80;
    else if (/(servicios|servicio|services|service)/i.test(path)) score = 70;
    else if (/(ubicacion|donde-estamos|location)/i.test(path)) score = 85;
    else if (/(aviso-legal|legal)/i.test(path)) score = 55;
    else if (/(privacidad|privacy)/i.test(path)) score = 45;

    if (gmbData && score > 0 && gmbData.address) {
        const locationTokens = gmbData.address.toLowerCase().split(/[ ,]+/).filter(t => t.length > 4);
        if (locationTokens.some(token => path.includes(token))) score += 25;
    }
    return score;
}

function getPageLabel(url, gmbData) {
    let path = '';
    try { path = new URL(url).pathname.toLowerCase(); } catch { path = url.toLowerCase(); }
    if (/(contacto|contact)/.test(path)) return 'Contacto';
    if (/(ubicacion|donde-estamos|location)/.test(path)) return 'Ubicación';
    if (/(sobre|nosotros|quienes|about|equipo)/.test(path)) return 'Sobre nosotros';
    if (/(legal|privacidad|privacy)/.test(path)) return 'Legal / Privacidad';
    if (/(servicio|service)/.test(path)) {
        const locationTokens = gmbData && gmbData.address ? gmbData.address.toLowerCase().split(/[ ,]+/).filter(t => t.length > 4) : [];
        return locationTokens.some(token => path.includes(token)) ? 'Servicio local' : 'Servicio general';
    }
    return 'Página interna';
}
