# Landing de Contención + i18n ES/EN — Diseño

> **Fecha:** 2026-12-08 · **Estado:** aprobado · **Alcance:** landing pública + fundación i18n
> **Mockup aprobado:** `public/mockup/index.html?v=11` (temporal)
> **Implementación:** `resources/js/pages/welcome.tsx` + componentes de landing + `lang` JSON

## 1. Intención

La landing deja de ser un hero SaaS en inglés. Pasa a ser el **Expediente 07-B de la Agencia de Contención**: un boletín/dossier de propaganda de Guerra Fría, con la estética clínica de Control/SCP, que explica qué hace Megalomaniac Pro y lleva al registro.

El ADN de la publicidad cyberpunk no está en el neón: está en el **tono** — sarcasmo, objetificación, humor negro y sobredimensión — aplicado sobre una estética de imprenta de los 70s. La frase que resume la dirección es:

> **USTED NO ES EL CLIENTE. ES EL PRODUCTO.**

La app real sigue siendo el cockpit Ember; la landing es la propaganda que lleva a él. La autenticación y el interior de la app quedan como están (Ember/temas) en esta fase.

## 2. Objetivos

- Explicar en una sola página qué hace la app (11 áreas) y cómo registrarse.
- Identidad propia: **Sello de la Agencia de Contención**, no el logo de Laravel ni un ícono "bolt".
- Estética **Cold War / Control / SCP**: papel cálido, tinta, rojo, tipografía de imprenta, formularios, sellos, diagramas clínicos.
- Tono de aviso corporativo cyberpunk: sarcasmo, objetificación, exageración, humor burocrático.
- **ES + EN completos** en la landing; fundación i18n reutilizable para el resto de la app.
- Mobile-first, accesible y **rápida**: sin filtros SVG pesados, sin overlays con `mix-blend-mode`, sin `background-blend-mode`, sin grano fijo.
- Dejar el registro a un clic: formulario 07-B en el hero y cupón final, ambos llevan a `/register`.

## 3. No objetivos / anti-objetivos

- **No** se implementa la app mobile en este plan (es un proyecto separado; ya existe base PWA).
- **No** se migran las 9 áreas internas a i18n en este plan (fase posterior).
- **No** se rediseñan auth/shell/interior: siguen con Ember y sus temas.
- **No** se copian assets, logos, tipografías propietarias ni composiciones de KMFDM, Cyberpunk 2077 o Control/SCP. La ilustración es original.
- **No** se usan colores neón/cyberpunk (ácido, cyan, magenta), Anton, halftone genérico de IA ni filtros de grano.
- **No** se agregan dependencias npm/composer.

## 4. Restricciones

- Laravel 12, Inertia v2, React 19, Tailwind v4, Wayfinder, Fortify, Pest 4.
- La landing es standalone: no usa `MainLayout` ni el sidebar; el CSS se scopea bajo `.landing`.
- Idioma por defecto: **ES**. EN vía switcher o `?lang=en`; se persiste en sesión.
- La fuente de verdad visual/copy es el mockup v3 aprobado (`public/mockup/`). Se elimina recién al final.
- Sin nuevas dependencias. Sin cambios de esquema de base de datos.
- El formulario de la landing es un GET a `/register` con `name` y `email`; el register page los prefija.

## 5. Enfoques considerados

| Enfoque | Qué era | Por qué se descartó / eligió |
|---|---|---|
| **A. Póster propaganda genérico** (v1) | Hero gigante, mujer cacheteando en vector plano, crema/rojo/negro, Anton | Se sentía "AI": tipografía por defecto, badge de huella, estructura SaaS con skin de cartel. |
| **B. Panfleto de defensa civil** (v2) | Protect and Survive, manila/marrón, formularios, diagrama técnico | La dirección era correcta, pero el diagrama quedó caricaturesco ("perros") y el ácido/cyan eran cyberpunk de color, no de tono. |
| **C. Dossier de contención Control/SCP** (v3) | Placa oscura, siluetas sin rostro, barras de redacción, target rojo, expediente 07-B, tono de aviso corporativo | **Elegido.** Es específico, inquietante, legible y sostenible. El cyberpunk está en el copy, no en el neón. |

La v3 se validó con Chromium headless a 1440 y 390, en ES/EN, con el ticker, el formulario y el cupón funcionando.

## 6. Sistema visual

### Paleta

| Token | Valor | Uso |
|---|---|---|
| `--paper` | `#F2E4C8` | Fondo principal, formularios, cupón |
| `--manila` | `#E6D2AE` | Hero, procedimiento, cupón, header |
| `--ink` | `#0B0806` | Tinta, secciones oscuras, placa de la figura |
| `--red` | `#C62828` | Acento, CTA, sellos, subrayado, target |
| `--red-deep` | `#8E1B1B` | Hover / profundidad |
| `--ochre` | `#A85A1F` | Datos secundarios, avisos |
| `--ash` | `#6B5A48` | Metadata, labels |
| `--line` | `rgba(11,8,6,.28)` | Reglas y bordes |

Sin `--acid`, `--cyan`, `--noise` ni gradientes neón.

### Tipografía

- **Display:** Jost 600/700/800. Sustituye a Futura; titulares condensados en mayúsculas.
- **Cuerpo:** Libre Franklin 400/600.
- **Datos/formularios:** IBM Plex Mono 400/600.
- **Prohibido:** Anton, Instrument Serif en la landing, fuentes decorativas de "propaganda" cliché.
- Carga: Google Fonts con **6 estilos** (`Jost 600;700;800`, `Libre Franklin 400;600`, `IBM Plex Mono 400;600`). Self-hosting queda como optimización futura.

### Layout

1. **Archive strip** negro: agencia, documento desclasificado, copia/revisión, barcode.
2. **Header sticky**: sello + `MEGALOMANIAC PRO`; nav Directivas / Protocolo / Form. 07-B; ES/EN; Entrar; Alistarme.
3. **Hero**: expediente 07-B, "para distribución inmediata", asunto, titular con subrayado rojo, lede, **Formulario 07-B** y **Fig. 1 — Protocolo de contención**.
4. **Ticker** de contención: dos grupos idénticos, loop continuo, pausa offscreen.
5. **Directivas**: siete departamentos en pliego a dos columnas; métricas, protocolos, sellos; notas al margen + **lema oficial**.
6. **Live feed**: panel negro de "transmisión interna · Site-07"; terminal con chat; título observacional.
7. **Protocolo**: tres pasos (Ingrese / Registre / Obedezca) con flechas.
8. **Cupón**: formulario desprendible, serial, sello "Admitido", barcode.
9. **Footer** de archivo + legal.
10. **Sticky CTA** mobile.

### Figura (Control/SCP)

- Placa oscura dentro del marco de papel.
- Dos siluetas **sin rostro**, tipo maniquí, con pelo ocre y cuerpos crema.
- **Barras de redacción** sobre los ojos.
- **Target rojo** con mano/huella crema en el punto de impacto.
- Líneas de dimensión, medidas, líderes y labels clínicos: SUJETO A/B, VECTOR DE IMPACTO, FUERZA 9.8, CHECKLIST DE CONTENCIÓN, ARCHIVO 07-B.
- **Sin filtros SVG** ni `feTurbulence`; textura lograda con formas planas y la grilla.
- En mobile se ocultan los labels secundarios (impacto/fuerza) para evitar clipping.

### Sello

- SVG circular, doble anillo, `textPath`: **AGENCIA DE CONTENCIÓN** arriba; **SITE-07 · MMXXVI** abajo.
- M monolítica al centro + barcode.
- Rojo sobre manila; versión simplificada para favicon.
- Usos: header, footer, cupón, estampa "REDACTADO".

### Movimiento

- Solo ticker, cursor del terminal y punto "live".
- Ticker: `transform: translateX(-50%)`, `will-change: transform`, pausa con `IntersectionObserver` cuando no está en viewport.
- `prefers-reduced-motion`: desactiva ticker/blink.

### Accesibilidad

- Contraste alto tinta/papel; foco visible; labels reales en formularios; `aria-label` en sellos e íconos decorativos.
- Sin scroll horizontal a 360px.
- La figura tiene `title`/`desc`; los labels son texto seleccionable, no imagen rasterizada.
- El formulario usa `required` y checkbox de aceptación; el CTA de registro es un link real.

## 7. Léxico y tono

**Términos nuevos (reemplazan "prime"):**

| Concepto | Término |
|---|---|
| Campaña / protocolo | **Protocolo de Contención** |
| Meta / estado máximo | **Vértice** / **Cota** |
| Persona | **Activo** / **Sujeto** |
| Autoridad | **La Agencia** |
| Documento | **Expediente 07-B** |
| Lugar | **Site-07** |
| Proceso | **Contención** |
| Módulo | **Departamento / Directiva** |
| Registro | **Solicitud de ingreso** |
| CTA | **Solicitar ingreso** / **Crear expediente** |

**Regla:** la palabra `prime` no aparece en la landing. `primer` (primero) está permitido. Un test de diccionarios lo verifica con `\bprime\b`.

**Tono:** burocrático, imperativo, irónico, objetificador. Ejemplos:

- "Su vida actual es un refugio temporal."
- "La Agencia mide su cuerpo, su capital, su oficio y su cabeza. No para motivarlo. Para contenerlo."
- "Usted no es el cliente. Es el producto."
- "Su cuerpo es un activo."
- "Contención no es opcional."
- "El sistema lo está observando."
- "Activo no contenido."
- "La ironía es obligatoria."

**Humor/sobredimensión:** formularios 07-B, sellos "Redactado/Admitido", seriales, barcode, "complete el formulario y preséntelo en la oficina más cercana a su ambición".

## 8. i18n ES/EN

### Backend

- `config/app.php`: `supported_locales => ['es','en']`; `locale` por defecto **es** (`APP_LOCALE=es` en `.env.example`); `fallback_locale` **en** hasta que exista `lang/es` (Fase 2), para no devolver keys crudas.
- `app/Http/Middleware/SetLocale.php`:
  1. `?lang=` válido;
  2. sesión (`locale`);
  3. `config('app.locale')`.
  - Valida contra `supported_locales`; `App::setLocale($locale)`; guarda en sesión.
  - No usa `Accept-Language` para el default: ES está garantizado.
- Registrar `SetLocale` en `bootstrap/app.php` **antes** de `HandleInertiaRequests`.
- `HandleInertiaRequests` comparte `locale` (string) y `locales` (array).
- `resources/js/types/index.ts`: `SharedData` suma `locale: 'es' | 'en'` y `locales: Array<'es' | 'en'>`.
- Switcher: `router.get(window.location.pathname, { lang: next }, { preserveScroll: true, preserveState: false })`; el middleware persiste en sesión.
- Backend `lang/{es,en}` para validaciones/emails: fase 2; no en este plan.

### Frontend

- Diccionarios planos: `resources/js/lang/es/landing.json` y `resources/js/lang/en/landing.json`.
- `resources/js/lib/i18n.ts`:
  - `useTranslation()` usa `usePage<SharedData>().props.locale`.
  - `t(key: TranslationKey)` con fallback a ES y a la key.
  - `TranslationKey = keyof typeof es`.
- Sin `dangerouslySetInnerHTML`: el titular se divide en `hero.titleLead`, `hero.titleEm`, `hero.titleTail` y se renderiza `<em>` real.
- El sello usa `t('seal.top')`, `t('seal.bottom')`, `t('seal.label')`.
- La figura usa `t('fig.a')`, `t('fig.b')`, `t('fig.impact')`, `t('fig.force')`, `t('fig.inset')`, `t('fig.check1..3')`, `t('fig.archive')`, `t('fig.site')`.
- El ticker usa `ticker.1..6` y renderiza dos grupos idénticos.

### Fases

- **Fase 1 (este plan):** fundación i18n + landing ES/EN.
- **Fase 2 (plan aparte):** auth/shell (login, register, password, verify, sidebar/bottom nav, botones comunes).
- **Fase 3 (plan aparte):** migración módulo por módulo de las 11 áreas.

## 9. Implementación

- **CSS dedicado** `resources/css/landing.css` importado por `welcome.tsx`; todos los selectores scopeados bajo `.landing`. No se tocan los tokens globales de Ember.
- **Componentes** en `resources/js/pages/landing/`:
  - `MinistrySeal.tsx` (SVG + `textPath`).
  - `FigureOne.tsx` (placa oscura, siluetas, redacción, labels traducidos).
  - `Ticker.tsx` (dos grupos, pausa offscreen).
  - `LandingForm.tsx` (hero/cupón; GET a `register.url()`).
  - `LocaleSwitcher.tsx`.
  - `Directives.tsx`, `LiveFeed.tsx`, `Procedure.tsx`, `Coupon.tsx` (secciones).
- `welcome.tsx` compone; recibe `canRegister` como hoy.
- Formularios: `<form method="get" action={register.url()}>` con `name`, `email`, `level` (solo cupón) y checkbox `required`. Si `canRegister` es false, el CTA de registro se reemplaza por "Entrar".
- `resources/js/pages/auth/register.tsx`: prefija `name`/`email` desde `usePage().url` (query), sin cambiar el controller de Fortify.
- **Fuentes:** link de Google Fonts con 6 estilos en el `<Head>` de la landing; sin Instrument Serif.
- **Performance:** sin `filter`, `mix-blend-mode`, `background-blend-mode` ni overlays fijos; ticker compositor-only y pausado offscreen; sin imágenes rasterizadas.
- **Limpieza:** eliminar `public/mockup/` al final, cuando la landing real esté verificada.

## 10. Testing / QA

- **Pest (Feature):**
  - landing default ES, props `locale`/`locales`/`canRegister`;
  - `?lang=en` + sesión; locale inválido vuelve a ES; sesión persiste;
  - paridad de claves ES/EN, valores no vacíos, sin `\bprime\b`.
- **Tipos/build:** `npm run types`, `npm run build`.
- **Pint:** `vendor/bin/pint --dirty --format agent`.
- **Playwright/manual (360/768/1440, ES/EN):**
  - sin scroll horizontal;
  - formulario lleva a `/register?email=...` y el email queda prefijado;
  - ticker sin salto/seam y pausado al scrollear;
  - sello/figura legibles; labels mobile ocultos donde corresponde;
  - `prefers-reduced-motion` desactiva animaciones;
  - foco de teclado visible en nav/CTA/inputs.

## 11. Fuera de alcance

- App mobile (se planea después; base PWA existente).
- Migración i18n de las 9 áreas internas (Fase 3).
- Self-hosting de fuentes (optimización futura).
- Cambios de datos/esquema.
- Tests E2E automatizados nuevos (no hay framework frontend; se usa Playwright MCP manual).

## 12. Decisiones cerradas

- Estética: **v3 Control/SCP + Cold War**, no neón.
- Términos: **Contención / Vértice / Cota / Activo / Agencia / Expediente 07-B / Site-07**.
- Sello: **Agencia de Contención**, rojo sobre manila.
- Figura: **siluetas sin rostro con barras de redacción**, no retratos.
- Subrayado: **rojo, debajo de la línea base**, sin fondo que tape letras.
- Default ES; EN opcional; sesión.
- Sin dependencias nuevas.

## 13. Correcciones post-review (2026-12-09)

El review final del branch encontró un Critical real: con `locale=es` y `fallback_locale=es` sin `lang/es`, Laravel devolvía keys crudas (`auth.failed`, `validation.required`, etc.) en toda la app. Correcciones aplicadas:

- **Fallback `en`** hasta que exista `lang/es` (Fase 2); `locale` sigue siendo `es`. Test `LocaleTest` verifica que las keys de framework no salgan crudas.
- **`overflow-x: clip`** en `.landing` (no `hidden`) para que el header y las notas sticky funcionen.
- **Anchors same-page** (`#top`, `#registro`) con `<a>` nativo, no Inertia `Link`, para no resetear el scroll.
- **`FigureOne`** aplica `className="fig-labels"` al grupo de labels; las reglas mobile de tamaño/ocultamiento ahora sí aplican.
- **`footer.mock` eliminado** de ambos JSON, del componente y del CSS; test que rechaza `MOCKUP`.
- **i18n**: `nav.label`, `a11y.skip`, `live.terminal/user/sys` pasan a JSON; `<html lang>` se actualiza al cambiar idioma.
- **Chrome de la landing**: `color-scheme: light`, `theme-color` de la landing y `public/favicon.svg` con el sello (no Laravel).
- **Gates**: se agregan `npm run format` y `npm run lint` al cierre.
- **Deferred minors**: parsing del prefill del register con hash (bajo impacto), duplicación de markup en `LandingForm`, contraste de sellos pequeños rojos sobre papel. Quedan para una pasada de polish.
