'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Normalizer = require('../scripts/normalizer');
const Comparator = require('../scripts/comparator');

test('Normalizer strips UTM/tracking params and normalizes Spanish phones & addresses', () => {
    assert.equal(Normalizer.normalizePhone('+34 675 94 64 86'), '675946486');
    assert.equal(Normalizer.normalizePhone('0034 912-345-678'), '912345678');
    assert.equal(
        Normalizer.stripTrackingParams('https://clinica.es/?utm_source=gbp&utm_medium=organic'),
        'https://clinica.es'
    );
    assert.equal(Normalizer.extractPostalCode('C/ Gran Vía 28, 28013 Madrid'), '28013');
    assert.equal(Normalizer.escapeHtml('<img onerror=alert(1)>'), '&lt;img onerror=alert(1)&gt;');
});

test('Comparator recognizes specific LocalBusiness subtypes like Dentist without false critical penalty', () => {
    const gmb = {
        name: 'Clínica Dental Sol',
        website: 'https://clinicadentalsol.es/?utm_source=gbp',
        phone: '+34 911 222 333',
        address: 'C/ Mayor 10, 28013 Madrid',
        category: 'Dentista',
        geo: { lat: 40.4168, lng: -3.7038 },
        rating: 4.9,
        reviewCount: 142,
        url: 'https://www.google.es/maps/place/Clinica/@40.4168,-3.7038,17z'
    };
    const web = {
        finalUrl: 'https://clinicadentalsol.es/',
        redirected: true,
        status: 200,
        metaRobots: 'index, follow',
        xRobotsTag: '',
        canonical: 'https://clinicadentalsol.es/',
        title: 'Clínica Dental Sol | Odontología en Madrid',
        h1: 'Tu dentista en el centro de Madrid',
        metaDescription: 'Clínica Dental Sol en Madrid centro. Implantes, ortodoncia y estética dental en Calle Mayor 10.',
        phones: [{ value: '911222333', sourceUrl: 'https://clinicadentalsol.es/' }],
        texts: [{ text: 'Visítanos en Calle Mayor 10, 28013 Madrid', sourceUrl: 'https://clinicadentalsol.es/' }],
        hasMapsEmbed: true,
        socialLinks: ['https://instagram.com/clinicadentalsol'],
        analyzedPages: ['https://clinicadentalsol.es/'],
        candidatePages: ['https://clinicadentalsol.es/contacto'],
        jsonLd: [{
            '@type': 'Dentist',
            name: 'Clínica Dental Sol',
            telephone: '+34 911 222 333',
            image: 'https://clinicadentalsol.es/logo.png',
            openingHours: 'Mo-Fr 09:00-20:00',
            areaServed: 'Madrid',
            address: { streetAddress: 'Calle Mayor 10', postalCode: '28013', addressLocality: 'Madrid' },
            geo: { latitude: 40.4169, longitude: -3.7037 },
            sameAs: ['https://instagram.com/clinicadentalsol'],
            sourceUrl: 'https://clinicadentalsol.es/'
        }, { '@type': 'Service', name: 'Implantes dentales' }]
    };

    const res = new Comparator(gmb, web).compare();
    assert.equal(res.score, 100);
    assert.equal(res.label, 'Excelente');
    assert.deepEqual(res.candidatePages, ['https://clinicadentalsol.es/contacto']);
    assert.ok(res.suggestedJsonLd.includes('"@type": "LocalBusiness"'));
    assert.ok(res.suggestedJsonLd.includes('"postalCode": "28013"'));
    assert.ok(res.suggestedJsonLd.includes('"ratingValue": 4.9'));
});

test('Comparator flags noindex and HTTP-only as critical/medium issues', () => {
    const gmb = { name: 'Taller Pepe', website: 'http://tallerpepe.es', phone: '600111222', address: 'Av. Libertad 5, 46001 Valencia', category: 'Taller de reparación de automóviles' };
    const web = {
        finalUrl: 'http://tallerpepe.es/',
        redirected: false,
        status: 200,
        metaRobots: 'noindex, nofollow',
        xRobotsTag: '',
        canonical: '',
        title: 'Inicio',
        h1: 'Bienvenidos',
        metaDescription: '',
        phones: [],
        texts: [{ text: 'Hola', sourceUrl: 'http://tallerpepe.es/' }],
        jsonLd: [],
        analyzedPages: ['http://tallerpepe.es/']
    };
    const res = new Comparator(gmb, web).compare();
    assert.ok(res.url.some(i => i.status === 'critical' && i.text.includes('noindex')));
    assert.ok(res.url.some(i => i.status === 'medium' && i.text.includes('HTTPS')));
    assert.ok(res.score < 40);
});

test('Comparator detects distant geo coordinates (>2km) and missing social profiles in sameAs', () => {
    const gmb = {
        name: 'Bufete Ruiz',
        website: 'https://bufeteruiz.es',
        phone: '910000111',
        address: 'Calle Alcalá 50, 28014 Madrid',
        category: 'Abogado',
        geo: { lat: 40.419, lng: -3.693 }
    };
    const web = {
        finalUrl: 'https://bufeteruiz.es',
        status: 200,
        canonical: 'https://bufeteruiz.es',
        title: 'Bufete Ruiz Abogados Madrid',
        h1: 'Despacho de abogados en Madrid',
        metaDescription: 'Bufete Ruiz, despacho de abogados especialistas en derecho civil y mercantil en Madrid.',
        phones: [{ value: '910000111', sourceUrl: 'https://bufeteruiz.es' }],
        texts: [{ text: 'Calle Alcalá 50, 28014 Madrid', sourceUrl: 'https://bufeteruiz.es' }],
        hasMapsEmbed: true,
        socialLinks: ['https://linkedin.com/company/bufeteruiz', 'https://instagram.com/bufeteruiz'],
        analyzedPages: ['https://bufeteruiz.es'],
        jsonLd: [{
            '@type': 'LegalService',
            telephone: '910000111',
            address: { streetAddress: 'Calle Alcalá 50', postalCode: '28014', addressLocality: 'Madrid' },
            geo: { latitude: 41.3851, longitude: 2.1734 }, // Barcelona (~505 km off!)
            sameAs: ['https://linkedin.com/company/bufeteruiz']
        }]
    };
    const res = new Comparator(gmb, web).compare();
    assert.ok(res.schema.some(i => i.status === 'medium' && i.text.includes('alejadas de Maps')));
    assert.ok(res.schema.some(i => i.status === 'low' && i.text.includes('faltan en sameAs')));
});
