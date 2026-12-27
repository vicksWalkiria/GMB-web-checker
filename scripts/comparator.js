const LOCAL_BUSINESS_TYPES = new Set([
    'LocalBusiness', 'ProfessionalService', 'Store', 'AutoRepair', 'AutoDealer', 'AutoPartsStore',
    'AutoRental', 'AutoWash', 'AutomotiveBusiness', 'ChildCare', 'DryCleaningOrLaundry',
    'EmergencyService', 'EmploymentAgency', 'EntertainmentBusiness', 'FinancialService',
    'AccountingService', 'BankOrCreditUnion', 'InsuranceAgency', 'FoodEstablishment',
    'Bakery', 'BarOrPub', 'Brewery', 'CafeOrCoffeeShop', 'Distillery', 'FastFoodRestaurant',
    'IceCreamShop', 'Restaurant', 'Winery', 'GovernmentOffice', 'HealthAndBeautyBusiness',
    'BeautySalon', 'DaySpa', 'HairSalon', 'HealthClub', 'NailSalon', 'TattooParlor',
    'HomeAndConstructionBusiness', 'Electrician', 'GeneralContractor', 'HVACBusiness',
    'HousePainter', 'Locksmith', 'MovingCompany', 'Plumber', 'RoofingContractor',
    'InternetCafe', 'LegalService', 'Attorney', 'Notary', 'Library', 'LodgingBusiness',
    'BedAndBreakfast', 'Campground', 'Hostel', 'Hotel', 'Motel', 'Resort', 'MedicalBusiness',
    'CommunityHealth', 'Dentist', 'Dermatology', 'DietNutrition', 'Emergency', 'Geriatric',
    'Gynecologic', 'MedicalClinic', 'Midwifery', 'Nursing', 'Obstetric', 'Oncologic',
    'Optician', 'Optometric', 'Otolaryngologic', 'Pediatric', 'Pharmacy', 'Physician',
    'Physiotherapy', 'PlasticSurgery', 'Podiatric', 'PrimaryCare', 'Psychiatric',
    'PublicHealth', 'RadioStation', 'RealEstateAgent', 'RecyclingCenter', 'SelfStorage',
    'ShoppingCenter', 'SportsActivityLocation', 'ExerciseGym', 'GolfCourse', 'HealthClub',
    'StadiumOrArena', 'TennisComplex', 'TelevisionStation', 'TouristInformationCenter',
    'TravelAgency', 'AnimalShelter', 'ArchiveOrganization', 'VeterinaryCare',
    'BikeStore', 'BookStore', 'ClothingStore', 'ComputerStore', 'ConvenienceStore',
    'DepartmentStore', 'ElectronicsStore', 'Florist', 'FurnitureStore', 'GardenStore',
    'GroceryStore', 'HardwareStore', 'HobbyShop', 'HomeGoodsStore', 'JewelryStore',
    'LiquorStore', 'MensClothingStore', 'MobilePhoneStore', 'MovieRentalStore', 'MusicStore',
    'OfficeEquipmentStore', 'OutletStore', 'PawnShop', 'PetStore', 'ShoeStore',
    'SportingGoodsStore', 'TireShop', 'ToyStore', 'WholesaleStore', 'EducationalOrganization',
    'School', 'LanguageSchool', 'DrivingSchool'
]);

const CATEGORY_SYNONYMS = {
    'servicio de marketing por internet': ['seo', 'consultor seo', 'posicionamiento seo', 'marketing digital', 'agencia marketing', 'auditoria seo', 'seo tecnico', 'sem', 'google ads'],
    'agencia de marketing': ['marketing digital', 'seo', 'publicidad', 'social media', 'branding', 'diseño web'],
    'disenador de sitios web': ['diseno web', 'desarrollo web', 'paginas web', 'wordpress', 'tiendas online'],
    'abogado': ['despacho de abogados', 'bufete', 'asesoria juridica', 'abogados', 'derecho'],
    'dentista': ['clinica dental', 'odontologia', 'implantes dentales', 'ortodoncia', 'dentistas'],
    'clinica dental': ['dentista', 'odontologia', 'implantes', 'ortodoncia', 'estetica dental'],
    'fisioterapeuta': ['fisioterapia', 'osteopatia', 'rehabilitacion', 'clinica fisioterapia'],
    'restaurante': ['carta', 'menu', 'cocina', 'reservas', 'gastronomia', 'tapas'],
    'fontanero': ['fontaneria', 'desatascos', 'calefaccion', 'reparaciones', 'urgencias 24h'],
    'electricista': ['electricidad', 'instalaciones electricas', 'boletin electrico', 'averias'],
    'cerrajero': ['cerrajeria', 'apertura de puertas', 'cerraduras', '24 horas'],
    'agencia inmobiliaria': ['inmobiliaria', 'pisos', 'casas', 'alquiler', 'venta de viviendas'],
    'taller de reparacion de automoviles': ['taller mecanico', 'mecanica', 'neumaticos', 'chapa y pintura', 'itv'],
    'peluqueria': ['salon de belleza', 'estilismo', 'corte de pelo', 'coloracion', 'barberia'],
    'veterinario': ['clinica veterinaria', 'mascotas', 'hospital veterinario', 'perros y gatos'],
    'asesoria fiscal': ['gestoria', 'asesoria contable', 'asesoria laboral', 'autonomos', 'pymes'],
    'empresa de reformas': ['reformas integrales', 'construccion', 'interiorismo', 'cocinas y banos']
};

function haversineKm(lat1, lng1, lat2, lng2) {
    const toRad = d => (d * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(a));
}

class Comparator {
    constructor(gmbData, webData) {
        this.gmb = gmbData || {};
        this.web = webData || {};
        this.results = {
            score: 100,
            label: 'Excelente',
            nap: [],
            schema: [],
            url: [],
            services: [],
            analyzedPages: this.web.analyzedPages || [],
            candidatePages: this.web.candidatePages || [],
            suggestedJsonLd: ''
        };
    }

    compare() {
        const Norm = typeof Normalizer !== 'undefined' ? Normalizer : require('./normalizer');
        let penalties = 0;

        const addResult = (category, severity, isMatch, textSuccess, textFail, details = '') => {
            let status = 'success';
            let text = textSuccess;
            if (!isMatch) {
                status = severity;
                text = textFail;
                if (severity === 'critical') penalties += 25;
                else if (severity === 'medium') penalties += 10;
                else if (severity === 'low') penalties += 4;
            }
            this.results[category].push({ status, text, details });
        };

        const checkOverlap = (str1, str2, minRatio = 0.4) => {
            if (!str1 || !str2) return false;
            const t1 = str1.split(' ').filter(x => x.length > 2);
            const t2 = str2.split(' ').filter(x => x.length > 2);
            if (t1.length === 0) return false;
            let matches = 0;
            for (const w of t1) {
                if (t2.includes(w)) matches++;
            }
            return (matches / t1.length) >= minRatio;
        };

        // --- 1. BLOQUEOS, HTTPS, NOINDEX, URL Y CANONICAL ---
        if (!this.gmb.website) {
            addResult('url', 'critical', false, '', 'La ficha no tiene web enlazada', '');
            this.results.score = 0;
            this.results.label = 'Problemas graves de coherencia local';
            this.results.suggestedJsonLd = this.generateSuggestedJsonLd();
            return this.results;
        }

        if (this.web.isBlocked) {
            addResult('url', 'critical', false, '', `La web no es accesible o está bloqueada (${this.web.error || 'Error HTTP'})`, `URL: ${this.gmb.website}`);
            this.results.score = 0;
            this.results.label = 'Problemas graves de coherencia local';
            this.results.suggestedJsonLd = this.generateSuggestedJsonLd();
            return this.results;
        }

        const cleanGmbUrl = Norm.stripTrackingParams(this.gmb.website);
        const cleanFinalUrl = Norm.stripTrackingParams(this.web.finalUrl || this.gmb.website);

        // HTTPS check
        const isHttps = cleanFinalUrl.startsWith('https://');
        addResult('url', 'medium', isHttps,
            'La web oficial carga sobre HTTPS seguro',
            'La web no utiliza HTTPS seguro',
            `URL final: ${cleanFinalUrl}`
        );

        // Noindex check (meta robots + X-Robots-Tag)
        const robotsCombined = `${this.web.metaRobots || ''} ${this.web.xRobotsTag || ''}`.toLowerCase();
        const hasNoindex = /\bnoindex\b/.test(robotsCombined);
        if (hasNoindex) {
            addResult('url', 'critical', false, '', 'CRÍTICO: La página enlazada tiene directiva noindex', `Directiva: ${robotsCombined.trim()}`);
        } else {
            addResult('url', 'success', true, 'Página indexable (sin noindex en meta ni cabeceras)', '');
        }

        // Redirect check (ignoring UTM/tracking query params)
        if (this.web.redirected && cleanGmbUrl !== cleanFinalUrl) {
            addResult('url', 'info', false, '', 'La URL de la ficha redirige a otra URL final', `Ficha: ${cleanGmbUrl} -> Final: ${cleanFinalUrl}`);
        } else {
            addResult('url', 'success', true, 'La URL de la ficha resuelve sin redirecciones innecesarias', '', `URL: ${cleanFinalUrl}`);
        }

        // Canonical check (UTM-cleaned)
        if (this.web.canonical) {
            const cNorm = Norm.stripTrackingParams(this.web.canonical);
            const canonicalMatch = cNorm === cleanFinalUrl || cleanFinalUrl.replace(/^https?:\/\/www\./, 'https://') === cNorm.replace(/^https?:\/\/www\./, 'https://');
            addResult('url', 'medium', canonicalMatch,
                'El canonical coincide con la URL final',
                'El canonical no coincide con la URL final',
                `Canonical: ${this.web.canonical}`
            );
        } else {
            addResult('url', 'low', false, '', 'No se detecta etiqueta canonical en la web', '');
        }

        // --- 2. NAP (NOMBRE, TELÉFONO, DIRECCIÓN, MAPS EMBED) ---
        const gmbPhoneNorm = Norm.normalizePhone(this.gmb.phone);
        const gmbNameNorm = Norm.normalizeText(this.gmb.name);
        const gmbAddressNorm = Norm.normalizeAddress(this.gmb.address);
        const gmbPostalCode = Norm.extractPostalCode(this.gmb.address);

        if (gmbNameNorm) {
            const webTitleNorm = Norm.normalizeText(this.web.title);
            const webH1Norm = Norm.normalizeText(this.web.h1);
            const nameInTitle = checkOverlap(gmbNameNorm, webTitleNorm);
            const nameInH1 = checkOverlap(gmbNameNorm, webH1Norm);
            addResult('nap', 'medium', nameInTitle || nameInH1,
                'Nombre del negocio detectado en Title o H1 de la Home',
                'Nombre del negocio ausente en Title y H1 de la Home',
                `Title Home: ${this.web.title || '(vacío)'}`
            );
        }

        let phoneInWeb = false;
        let phoneSource = '';
        if (gmbPhoneNorm) {
            const matchedPhoneObj = (this.web.phones || []).find(p => Norm.normalizePhone(p.value) === gmbPhoneNorm);
            if (matchedPhoneObj) {
                phoneInWeb = true;
                phoneSource = matchedPhoneObj.sourceUrl;
            }
            addResult('nap', 'critical', phoneInWeb,
                'Teléfono de la ficha encontrado en el sitio web',
                'Teléfono de la ficha NO encontrado en el sitio web',
                phoneInWeb ? `Encontrado en: ${phoneSource}` : `GMB: ${this.gmb.phone}`
            );
        }

        let addressInWeb = false;
        let addressSource = '';
        if (gmbAddressNorm && gmbAddressNorm.length > 5) {
            const tokens = gmbAddressNorm.split(' ').filter(t => t.length > 3);
            if (tokens.length > 0) {
                for (const textObj of (this.web.texts || [])) {
                    const textNorm = Norm.normalizeAddress(textObj.text);
                    const foundTokens = tokens.filter(t => textNorm.includes(t));
                    const cpMatch = gmbPostalCode && textNorm.includes(gmbPostalCode);
                    if ((foundTokens.length / tokens.length) >= 0.45 || (cpMatch && foundTokens.length >= 2)) {
                        addressInWeb = true;
                        addressSource = textObj.sourceUrl;
                        break;
                    }
                }
                addResult('nap', 'critical', addressInWeb,
                    'Dirección de la ficha detectada en los textos de la web',
                    'La dirección de la ficha no aparece reflejada en la web',
                    addressInWeb ? `Encontrada en: ${addressSource}` : `GMB: ${this.gmb.address}`
                );
            }
        }

        // Google Maps embed / link check
        addResult('nap', 'low', Boolean(this.web.hasMapsEmbed),
            'Mapa o enlace a Google Maps detectado en la web',
            'No se detecta mapa embebido ni enlace a Google Maps en la web',
            'Añadir iframe de Google Maps o enlace a la ficha refuerza la señal local'
        );

        // --- 3. SCHEMA MARKUP ---
        const schemas = this.web.jsonLd || [];
        const getTypes = (s) => {
            if (!s || !s['@type']) return [];
            return Array.isArray(s['@type']) ? s['@type'] : [s['@type']];
        };

        const isLocalBusinessSchema = (s) => getTypes(s).some(t => LOCAL_BUSINESS_TYPES.has(t));
        const isOrgSchema = (s) => getTypes(s).some(t => t === 'Organization' || t === 'Corporation');
        const hasService = schemas.some(s => getTypes(s).includes('Service'));

        const localSchemas = schemas.filter(isLocalBusinessSchema);
        const orgSchemas = schemas.filter(isOrgSchema);
        const businessSchemas = localSchemas.length > 0 ? localSchemas : orgSchemas;

        if (localSchemas.length > 0) {
            const detectedTypes = [...new Set(localSchemas.flatMap(getTypes))].join(', ');
            addResult('schema', 'success', true,
                `Schema LocalBusiness detectado (${detectedTypes})`,
                '',
                `${localSchemas.length} entidad(es) de negocio local`
            );
        } else if (orgSchemas.length > 0) {
            addResult('schema', 'medium', false, '',
                'Solo se detecta Organization; falta LocalBusiness o subtipo específico',
                'Usa LocalBusiness o un subtipo exacto (Dentist, LegalService, Restaurant...)'
            );
        } else {
            addResult('schema', 'critical', false, '',
                'No se detectó Schema LocalBusiness ni Organization',
                'Usa el botón "Copiar JSON-LD sugerido" para generarlo al instante'
            );
        }

        if (businessSchemas.length > 0) {
            const primarySchema = businessSchemas[0];

            // Phone in schema
            if (gmbPhoneNorm) {
                let schemaPhoneFound = false;
                let contradictoryPhone = false;
                let schemaPhoneSource = '';
                businessSchemas.forEach(s => {
                    const phones = Array.isArray(s.telephone) ? s.telephone : (s.telephone ? [s.telephone] : []);
                    phones.forEach(tel => {
                        if (Norm.normalizePhone(tel) === gmbPhoneNorm) {
                            schemaPhoneFound = true;
                            schemaPhoneSource = s.sourceUrl || '';
                        } else if (tel) {
                            contradictoryPhone = true;
                        }
                    });
                });
                if (schemaPhoneFound) {
                    addResult('schema', 'success', true, 'Teléfono en Schema coincide con GMB', '', schemaPhoneSource ? `Detectado en: ${schemaPhoneSource}` : '');
                } else if (contradictoryPhone) {
                    addResult('schema', 'critical', false, '', 'El Schema declara un teléfono distinto al de GMB', `GMB: ${this.gmb.phone}`);
                } else if (phoneInWeb) {
                    addResult('schema', 'medium', false, '', 'Teléfono visible en la web, pero ausente en el Schema', '');
                }
            }

            // Address in schema (actual content validation, not just existence!)
            if (gmbAddressNorm) {
                const schemaWithAddr = businessSchemas.find(s => s.address);
                if (!schemaWithAddr) {
                    addResult('schema', 'medium', false, '', 'Falta la propiedad address (PostalAddress) en el Schema', '');
                } else {
                    const addr = schemaWithAddr.address;
                    const addrFlat = typeof addr === 'string'
                        ? addr
                        : [addr.streetAddress, addr.postalCode, addr.addressLocality, addr.addressRegion].filter(Boolean).join(' ');
                    const schemaAddrNorm = Norm.normalizeAddress(addrFlat);
                    const cpOk = !gmbPostalCode || schemaAddrNorm.includes(gmbPostalCode);
                    const overlapOk = checkOverlap(gmbAddressNorm, schemaAddrNorm, 0.35);
                    addResult('schema', 'medium', cpOk && overlapOk,
                        'Dirección en Schema (PostalAddress) coherente con GMB',
                        'La dirección del Schema no coincide bien con la de GMB',
                        `Schema: ${addrFlat || '(incompleta)'}`
                    );
                }
            }

            // Geo coordinates check (if Maps URL gave us lat/lng)
            if (this.gmb.geo) {
                const schemaGeo = businessSchemas.find(s => s.geo && s.geo.latitude && s.geo.longitude);
                if (!schemaGeo) {
                    addResult('schema', 'low', false, '', 'Faltan coordenadas geo (GeoCoordinates) en el Schema', `Maps: ${this.gmb.geo.lat.toFixed(5)}, ${this.gmb.geo.lng.toFixed(5)}`);
                } else {
                    const dist = haversineKm(
                        this.gmb.geo.lat, this.gmb.geo.lng,
                        parseFloat(schemaGeo.geo.latitude), parseFloat(schemaGeo.geo.longitude)
                    );
                    addResult('schema', 'medium', dist <= 2.0,
                        `Coordenadas geo en Schema coinciden con Maps (${dist.toFixed(2)} km)`,
                        `Coordenadas geo del Schema alejadas de Maps (${dist.toFixed(1)} km)`,
                        `Schema: ${schemaGeo.geo.latitude}, ${schemaGeo.geo.longitude}`
                    );
                }
            }

            // Recommended LocalBusiness props
            if (!primarySchema.image && !primarySchema.logo) addResult('schema', 'low', false, '', 'Falta image/logo en el Schema de negocio', '');
            if (!primarySchema.openingHours && !primarySchema.openingHoursSpecification) addResult('schema', 'low', false, '', 'Faltan horarios (openingHoursSpecification) en Schema', '');
            if (!primarySchema.areaServed) addResult('schema', 'low', false, '', 'Falta areaServed en el Schema de negocio', '');

            // sameAs vs social links detected in HTML
            const sameAsList = businessSchemas.flatMap(s => {
                if (!s.sameAs) return [];
                return Array.isArray(s.sameAs) ? s.sameAs : [s.sameAs];
            }).map(u => String(u).toLowerCase().replace(/\/$/, ''));

            const webSocials = this.web.socialLinks || [];
            if (sameAsList.length > 0) {
                const missingSocials = webSocials.filter(ws => !sameAsList.some(sa => sa.includes(ws.replace(/^https?:\/\/(www\.)?/, '').toLowerCase())));
                if (missingSocials.length > 0) {
                    addResult('schema', 'low', false, '',
                        `Se detectaron ${missingSocials.length} red(es) en la web que faltan en sameAs`,
                        missingSocials.slice(0, 3).join(', ')
                    );
                } else {
                    addResult('schema', 'success', true, `Perfiles sameAs sincronizados (${sameAsList.length})`, '');
                }
            } else {
                addResult('schema', 'low', false, '',
                    'No se declaran perfiles externos en sameAs',
                    webSocials.length > 0 ? `Redes halladas en HTML: ${webSocials.slice(0, 3).join(', ')}` : ''
                );
            }
        }

        if (!hasService) {
            addResult('schema', 'low', false, '', 'No se detecta schema Service en las páginas analizadas', '');
        }

        // --- 4. CATEGORÍA, SERVICIOS Y META DESCRIPTION ---
        const gmbCatNorm = Norm.normalizeText(this.gmb.category);
        if (gmbCatNorm) {
            const webTitleNorm = Norm.normalizeText(this.web.title);
            const webH1Norm = Norm.normalizeText(this.web.h1);
            const synonyms = CATEGORY_SYNONYMS[gmbCatNorm] || [];

            const hasSemanticMatch = synonyms.some(syn => {
                const synNorm = Norm.normalizeText(syn);
                return webTitleNorm.includes(synNorm) || webH1Norm.includes(synNorm);
            });
            const catInTitle = checkOverlap(gmbCatNorm, webTitleNorm);
            const catInH1 = checkOverlap(gmbCatNorm, webH1Norm);

            let catInInternalTexts = catInTitle || catInH1 || hasSemanticMatch;
            let catSource = catInInternalTexts ? (this.web.finalUrl || this.gmb.website) : '';
            if (!catInInternalTexts) {
                for (const textObj of (this.web.texts || [])) {
                    const textNorm = Norm.normalizeText(textObj.text);
                    if (checkOverlap(gmbCatNorm, textNorm) || synonyms.some(syn => textNorm.includes(Norm.normalizeText(syn)))) {
                        catInInternalTexts = true;
                        catSource = textObj.sourceUrl;
                        break;
                    }
                }
            }

            if (hasSemanticMatch) {
                addResult('services', 'success', true, 'Especialización semánticamente compatible con la categoría GMB en Title/H1', '', `Categoría GMB: ${this.gmb.category}`);
            } else {
                addResult('services', 'medium', catInTitle || catInH1,
                    'Categoría GMB reforzada en Title o H1 de la Home',
                    'Categoría principal no reforzada en Title ni H1 de la Home',
                    `Categoría GMB: ${this.gmb.category}`
                );
            }

            addResult('services', 'low', catInInternalTexts,
                'Categoría GMB (o sinónimo) presente en los textos visibles del sitio',
                'Categoría principal no mencionada explícitamente en el sitio',
                catInInternalTexts ? `Encontrada en: ${catSource}` : ''
            );
        }

        const metaDesc = (this.web.metaDescription || '').trim();
        if (metaDesc.length < 50) {
            addResult('services', 'low', false, '', 'Meta description pobre o ausente (<50 caracteres)', '');
        } else if (gmbAddressNorm) {
            const addrTokens = gmbAddressNorm.split(' ').filter(t => t.length > 4);
            const metaNorm = Norm.normalizeText(metaDesc);
            const hasLocal = addrTokens.some(t => metaNorm.includes(t));
            addResult('services', 'low', hasLocal,
                'Meta description optimizada con referencia local',
                'La meta description no refuerza la ubicación local de la ficha',
                `Desc: ${metaDesc.slice(0, 140)}`
            );
        } else {
            addResult('services', 'success', true, 'Meta description con longitud óptima', '', `Desc: ${metaDesc.slice(0, 140)}`);
        }

        // --- SCORE FINAL ---
        const finalScore = Math.max(0, 100 - penalties);
        this.results.score = finalScore;
        if (finalScore >= 85) this.results.label = 'Excelente';
        else if (finalScore >= 70) this.results.label = 'Bueno / Mejorable';
        else if (finalScore >= 50) this.results.label = 'Riesgo medio';
        else this.results.label = 'Problemas graves de coherencia local';

        this.results.suggestedJsonLd = this.generateSuggestedJsonLd();
        return this.results;
    }

    generateSuggestedJsonLd() {
        const Norm = typeof Normalizer !== 'undefined' ? Normalizer : require('./normalizer');
        const cleanUrl = Norm.stripTrackingParams(this.web.finalUrl || this.gmb.website || '');
        const cp = Norm.extractPostalCode(this.gmb.address);

        const schema = {
            '@context': 'https://schema.org',
            '@type': 'LocalBusiness',
            'name': this.gmb.name || 'Nombre del Negocio',
            'url': cleanUrl || 'https://tuweb.com'
        };

        if (this.gmb.phone) schema.telephone = this.gmb.phone;
        if (this.gmb.address) {
            schema.address = {
                '@type': 'PostalAddress',
                'streetAddress': this.gmb.address,
                ...(cp ? { 'postalCode': cp } : {}),
                'addressCountry': 'ES'
            };
        }
        if (this.gmb.geo) {
            schema.geo = {
                '@type': 'GeoCoordinates',
                'latitude': Number(this.gmb.geo.lat.toFixed(6)),
                'longitude': Number(this.gmb.geo.lng.toFixed(6))
            };
        }
        if (this.gmb.url && /google\.[a-z.]+\/maps/i.test(this.gmb.url)) {
            schema.hasMap = this.gmb.url;
        }
        if (this.gmb.rating && this.gmb.reviewCount) {
            schema.aggregateRating = {
                '@type': 'AggregateRating',
                'ratingValue': this.gmb.rating,
                'reviewCount': this.gmb.reviewCount
            };
        }
        if (this.web.socialLinks && this.web.socialLinks.length > 0) {
            schema.sameAs = this.web.socialLinks;
        }

        return `<script type="application/ld+json">\n${JSON.stringify(schema, null, 2)}\n</script>`;
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = Comparator;
}
