# GMB-Web Coherence Checker (v2.0.0)

Extensión de Chrome (Manifest V3) para auditar la coherencia **SEO Local** entre una ficha de **Google Business Profile (Maps o Search)** y la **web oficial**, incluyendo rastreo de páginas internas clave y generación automática de **JSON-LD `LocalBusiness`**.

## Novedades v2.0.0

- **Compatible con todos los dominios de Google** (`google.es`, `google.com`, `google.com.mx`, etc.) y selectores bilingües (**ES / EN**).
- **Soporte completo de +100 subtipos oficiales de `LocalBusiness`** (`Dentist`, `Restaurant`, `LegalService`, `Plumber`, `MedicalClinic`, `RealEstateAgent`, `AutoRepair`, `HairSalon`, etc.).
- **Nuevas auditorías técnicas y locales:**
  - Detección de **`noindex`** (en `<meta name="robots">` y cabecera `X-Robots-Tag`) y **HTTPS**.
  - Limpieza automática de **parámetros UTM / tracking** al comparar redirecciones y `canonical`.
  - Validación real de **dirección (`PostalAddress`)** y **coordenadas `geo` (Haversine)** frente a la ficha de Google Maps.
  - Detección de **Google Maps embebido** (`iframe` o enlace a Maps) y **redes sociales en HTML** que faltan en `sameAs`.
  - Extracción limpia de teléfonos (`a[href^="tel:"]` + texto visible sin `<script>`/`<style>`).
- **Generador automático de JSON-LD `LocalBusiness`** listo para copiar y pegar con los datos extraídos de la ficha y redes detectadas.
- **UI renovada sin emojis ni XSS** (iconos SVG limpios, resumen de ficha, copia de informe Markdown y copia de JSON-LD).

## Instalación en Chrome

1. Descarga o clona este repositorio.
2. Abre `chrome://extensions/` y activa el **Modo de desarrollador**.
3. Pulsa **Cargar descomprimida** y selecciona la carpeta del proyecto.
4. Abre cualquier ficha en Google Maps o Google Search y pulsa el icono de **GMB-Web Checker**.

## Tests

```bash
node --test tests/comparator.test.js
```
