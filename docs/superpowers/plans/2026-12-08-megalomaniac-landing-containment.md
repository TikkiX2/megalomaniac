# Landing de Contención + i18n ES/EN — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reemplazar la landing por el Expediente 07-B (Control/SCP + tono cyberpunk) con ES/EN completos, fundación i18n reutilizable y sin filtros/overlays pesados.

**Architecture:** La landing es un árbol React standalone (`welcome.tsx` + `pages/landing/*`) con un CSS propio scopeado bajo `.landing`. Laravel resuelve el locale con un middleware (`SetLocale`) y comparte `locale`/`locales` por Inertia. Los textos viven en JSON planos `es/en` y se leen con `useTranslation()`.

**Tech Stack:** Laravel 12, Inertia v2, React 19, Tailwind v4, Wayfinder, Fortify, Pest 4.

**Spec:** `docs/superpowers/specs/2026-12-08-megalomaniac-landing-containment-design.md`

## Global Constraints

- Idioma por defecto **ES**; EN por switcher o `?lang=en`; el locale se guarda en sesión.
- La palabra `prime` no aparece en los textos de la landing. `primer` (primero) sí.
- Sin dependencias nuevas (npm/composer) ni cambios de esquema.
- Sin `filter`, `mix-blend-mode`, `background-blend-mode`, grano fijo ni overlays animados de página completa.
- La landing no usa `MainLayout`; todos los selectores CSS van bajo `.landing`.
- La fuente de verdad visual/copy es `public/mockup/` (v3 aprobada). No borrarla hasta la Task 6.
- Comandos obligatorios: `php artisan test --compact`, `npm run types`, `npm run build`, `vendor/bin/pint --dirty --format agent`.
- Formularios: GET a `register.url()` con `name`/`email`; el register page prefija esos valores.

## Review Focus

1. **Falta una clave de traducción** → la UI muestra la key o filtra español en EN. Lo cubre `TranslationKeysTest` (paridad, valores no vacíos, required keys) en Task 2.
2. **El locale no persiste** al navegar o al usar el switcher → página en idioma mixto. Lo cubre `LocaleTest` (query, sesión, inválido) en Task 1.
3. **El formulario no lleva a registro** o llega sin email → registro roto. Lo cubre `LandingForm` + Playwright (`/register?email=...` prefijado) en Task 5/6.
4. **Overflow/clipping en mobile**: figura, labels, sticky CTA o ticker generan scroll horizontal. Lo cubre el check Playwright a 360 px en Task 6; los labels secundarios se ocultan en mobile en Task 4.
5. **Ticker con salto o animación offscreen** → loop roto y CPU de más. Lo cubre el loop de dos grupos + pausa `IntersectionObserver` en Task 4 y el check de dos ciclos en Task 6.

---

### Task 1: Fundación de locale

**Files:**
- Modify: `config/app.php`
- Modify: `.env.example`
- Create: `app/Http/Middleware/SetLocale.php`
- Modify: `bootstrap/app.php`
- Modify: `app/Http/Middleware/HandleInertiaRequests.php`
- Modify: `resources/js/types/index.ts`
- Test: `tests/Feature/LocaleTest.php`

**Interfaces:**
- Consumes: `config('app.supported_locales')`, `config('app.locale')`.
- Produces: `SetLocale::handle(Request $request, Closure $next): Response`; shared Inertia props `locale: 'es'|'en'`, `locales: Array<'es'|'en'>`; `SharedData` fields.

- [ ] **Step 1: Write the failing locale tests**

Create `tests/Feature/LocaleTest.php`:

```php
<?php

use Inertia\Testing\AssertableInertia;

beforeEach(function () {
    $this->withoutVite();
});

it('defaults to spanish', function () {
    $this->get(route('home'))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('welcome')
            ->where('locale', 'es')
            ->where('locales', ['es', 'en'])
            ->has('canRegister'));
});

it('switches locale via query and persists it in session', function () {
    $this->get('/?lang=en')->assertSessionHas('locale', 'en');

    $this->get(route('home'))
        ->assertInertia(fn (AssertableInertia $page) => $page->where('locale', 'en'));
});

it('ignores unsupported locales', function () {
    $this->get('/?lang=fr')->assertSessionHas('locale', 'es');

    $this->get(route('home'))
        ->assertInertia(fn (AssertableInertia $page) => $page->where('locale', 'es'));
});

it('uses the locale stored in session', function () {
    $this->withSession(['locale' => 'en'])->get(route('home'))
        ->assertInertia(fn (AssertableInertia $page) => $page->where('locale', 'en'));
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `php artisan test --compact --filter=LocaleTest`

Expected: FAIL — falta `locale` en los props compartidos / el middleware no existe.

- [ ] **Step 3: Implement the locale foundation**

In `config/app.php`, set:

```php
'locale' => env('APP_LOCALE', 'es'),
'fallback_locale' => env('APP_FALLBACK_LOCALE', 'en'),
'supported_locales' => ['es', 'en'],
```

In `.env.example`, set:

```dotenv
APP_LOCALE=es
APP_FALLBACK_LOCALE=es
```

Create `app/Http/Middleware/SetLocale.php`:

```php
<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\App;
use Symfony\Component\HttpFoundation\Response;

class SetLocale
{
    /**
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        /** @var array<int, string> $supported */
        $supported = config('app.supported_locales', ['es', 'en']);

        $query = $request->query('lang');
        $session = $request->session()->get('locale');

        $locale = in_array($query, $supported, true)
            ? $query
            : (in_array($session, $supported, true) ? $session : config('app.locale'));

        $request->session()->put('locale', $locale);
        App::setLocale($locale);

        return $next($request);
    }
}
```

In `bootstrap/app.php`, import `SetLocale` and append it **before** `HandleInertiaRequests`:

```php
use App\Http\Middleware\SetLocale;

// ...
$middleware->web(append: [
    HandleAppearance::class,
    SetLocale::class,
    HandleInertiaRequests::class,
]);
```

In `HandleInertiaRequests::share()`, add:

```php
'locale' => app()->getLocale(),
'locales' => config('app.supported_locales', ['es', 'en']),
```

In `resources/js/types/index.ts`, add to `SharedData`:

```ts
locale: 'es' | 'en';
locales: Array<'es' | 'en'>;
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `php artisan test --compact --filter=LocaleTest`

Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add config/app.php .env.example app/Http/Middleware/SetLocale.php bootstrap/app.php app/Http/Middleware/HandleInertiaRequests.php resources/js/types/index.ts tests/Feature/LocaleTest.php
git commit -m "feat(i18n): add locale foundation"
```

---

### Task 2: Diccionarios ES/EN + hook de traducción

**Files:**
- Create: `resources/js/lang/es/landing.json`
- Create: `resources/js/lang/en/landing.json`
- Create: `resources/js/lib/i18n.ts`
- Modify: `tsconfig.json`
- Test: `tests/Feature/TranslationKeysTest.php`

**Interfaces:**
- Consumes: `SharedData.locale` (Task 1).
- Produces: `useTranslation(): { t: (key: TranslationKey) => string; locale: 'es'|'en' }`; `TranslationKey = keyof typeof es`.

- [ ] **Step 1: Write the failing translation tests**

Create `tests/Feature/TranslationKeysTest.php`:

```php
<?php

function landingTranslations(string $locale): array
{
    $path = base_path("resources/js/lang/{$locale}/landing.json");

    return json_decode(file_get_contents($path), true, 512, JSON_THROW_ON_ERROR);
}

it('has the same keys in spanish and english', function () {
    $es = array_keys(landingTranslations('es'));
    $en = array_keys(landingTranslations('en'));

    sort($es);
    sort($en);

    expect($es)->toBe($en);
});

it('has non-empty string values', function () {
    foreach (['es', 'en'] as $locale) {
        foreach (landingTranslations($locale) as $key => $value) {
            expect($value)->toBeString("{$locale}.{$key} must be a string")
                ->not->toBe('', "{$locale}.{$key} must not be empty");
        }
    }
});

it('does not use the old prime term', function () {
    foreach (['es', 'en'] as $locale) {
        foreach (landingTranslations($locale) as $key => $value) {
            expect($value)->not->toMatch('/\bprime\b/i', "{$locale}.{$key} contains prime");
        }
    }
});

it('contains the required landing keys', function () {
    $required = [
        'meta.title', 'meta.description',
        'seal.label', 'seal.top', 'seal.bottom',
        'nav.directives', 'nav.procedure', 'nav.form', 'nav.login', 'nav.enlist',
        'hero.titleLead', 'hero.titleEm', 'hero.titleTail', 'hero.lede',
        'hero.form.title', 'hero.form.button', 'hero.form.note',
        'hero.figure.title', 'hero.figure.sub', 'hero.figure.stamp', 'hero.figure.note',
        'fig.a', 'fig.b', 'fig.impact', 'fig.force', 'fig.inset',
        'fig.check1', 'fig.check2', 'fig.check3', 'fig.archive', 'fig.site',
        'ticker.label', 'ticker.1', 'ticker.2', 'ticker.3', 'ticker.4', 'ticker.5', 'ticker.6',
        'directives.kicker', 'directives.title', 'directives.lede',
        'directives.note', 'directives.warning', 'directives.signature',
        'live.kicker', 'live.title', 'live.body', 'live.status',
        'procedure.kicker', 'procedure.title', 'procedure.lede',
        'procedure.s1t', 'procedure.s2t', 'procedure.s3t',
        'coupon.kicker', 'coupon.title', 'coupon.button', 'coupon.note',
        'footer.tagline', 'footer.legal', 'sticky.cta',
    ];

    foreach (['es', 'en'] as $locale) {
        $dictionary = landingTranslations($locale);

        foreach ($required as $key) {
            expect($dictionary)->toHaveKey($key, "{$locale} is missing {$key}");
        }
    }
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `php artisan test --compact --filter=TranslationKeysTest`

Expected: FAIL — los JSON no existen.

- [ ] **Step 3: Create the dictionaries and hook**

Port the approved copy from `public/mockup/app.js` to `resources/js/lang/es/landing.json` and `resources/js/lang/en/landing.json`:

- Keep flat keys exactly as in the mockup (`seal.*`, `strip.*`, `nav.*`, `hero.*`, `fig.*`, `ticker.*`, `directives.*`, `d1.*`…`d7.*`, `live.*`, `procedure.*`, `coupon.*`, `footer.*`, `sticky.*`).
- Split `hero.title` into three keys:

```json
{
  "hero.titleLead": "SU VIDA ACTUAL ES UN REFUGIO",
  "hero.titleEm": "TEMPORAL",
  "hero.titleTail": "."
}
```

English:

```json
{
  "hero.titleLead": "YOUR CURRENT LIFE IS A TEMPORARY",
  "hero.titleEm": "SHELTER",
  "hero.titleTail": "."
}
```

- Add `meta.title` / `meta.description`:
  - ES: `"Megalomaniac Pro — Expediente 07-B"` / `"Expediente 07-B de la Agencia de Contención. La Agencia mide su cuerpo, su capital y su cabeza. No para motivarlo. Para contenerlo."`
  - EN: `"Megalomaniac Pro — File 07-B"` / `"File 07-B of the Containment Agency. The Agency measures your body, your capital and your head. Not to motivate you. To contain you."`
- No HTML inside values; no `\bprime\b`.

In `tsconfig.json`, enable JSON imports:

```json
"resolveJsonModule": true,
```

Create `resources/js/lib/i18n.ts`:

```ts
import { usePage } from '@inertiajs/react';
import es from '@/lang/es/landing.json';
import en from '@/lang/en/landing.json';
import type { SharedData } from '@/types';

const dictionaries = { es, en } as const;

export type TranslationKey = keyof typeof es;

export function useTranslation() {
    const { locale } = usePage<SharedData>().props;
    const active: 'es' | 'en' = locale === 'en' ? 'en' : 'es';
    const dictionary = dictionaries[active] as Record<TranslationKey, string>;

    const t = (key: TranslationKey): string =>
        dictionary[key] ?? (dictionaries.es as Record<TranslationKey, string>)[key] ?? key;

    return { t, locale: active };
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `php artisan test --compact --filter=TranslationKeysTest`

Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add resources/js/lang/es/landing.json resources/js/lang/en/landing.json resources/js/lib/i18n.ts tsconfig.json tests/Feature/TranslationKeysTest.php
git commit -m "feat(i18n): add landing dictionaries and translation hook"
```

---

### Task 3: Shell de la landing, CSS, sello y switcher

**Files:**
- Create: `resources/css/landing.css`
- Create: `resources/js/pages/landing/MinistrySeal.tsx`
- Create: `resources/js/pages/landing/LocaleSwitcher.tsx`
- Modify: `resources/js/pages/welcome.tsx`
- Test: `tests/Feature/LandingPageTest.php`

**Interfaces:**
- Consumes: `useTranslation()` (Task 2), shared `locale`/`locales` (Task 1).
- Produces: `MinistrySeal({ size?: number; className?: string })`; `LocaleSwitcher()`; landing root `.landing`.

- [ ] **Step 1: Write the failing landing test**

Create `tests/Feature/LandingPageTest.php`:

```php
<?php

use Inertia\Testing\AssertableInertia;

beforeEach(function () {
    $this->withoutVite();
});

it('renders the containment landing in spanish', function () {
    $this->get(route('home'))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('welcome')
            ->where('canRegister', true)
            ->where('locale', 'es')
            ->where('locales', ['es', 'en']));
});

it('renders the containment landing in english via query', function () {
    $this->get('/?lang=en')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('welcome')
            ->where('locale', 'en'));
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `php artisan test --compact --filter=LandingPageTest`

Expected: FAIL — la página actual no expone el nuevo root/estructura (el test de props puede pasar, pero el componente todavía no es el nuevo; se verifica con el build/visual). Si el test pasa por los props existentes, continuar; el gate real de esta task es `npm run types`/`npm run build`.

- [ ] **Step 3: Port the CSS and build the shell**

Copy the approved CSS from `public/mockup/styles.css` to `resources/css/landing.css` and scope it:

- Replace `:root` with `.landing`.
- Prefix every selector with `.landing `; replace `body` with `.landing`.
- Keep the final v3 tokens: `--paper #F2E4C8`, `--manila #E6D2AE`, `--ink #0B0806`, `--red #C62828`, `--red-deep #8E1B1B`, `--ochre #A85A1F`, `--ash #6B5A48`.
- Remove `.grain`, `.svg-defs`, `.misreg`, `filter`, `mix-blend-mode`, `background-blend-mode`, `var(--noise)`.
- Ensure `.landing { min-height: 100vh; background-color: var(--paper); color: var(--ink); font-family: var(--font-body); overflow-x: clip; color-scheme: light; }`.
- Scope `::selection` and `:focus-visible` under `.landing`.
- Keep the ticker pause rules and the mobile label hiding.

Create `MinistrySeal.tsx`:

- `useId()` for a unique arc id; `useTranslation()`.
- Inline the seal SVG from the mockup (double ring, M, barcode, `textPath`).
- `aria-label={t('seal.label')}`; top text `t('seal.top')`; bottom `t('seal.bottom')`.
- Props `size = 54`, `className = ''`; use `style={{ width: size, height: size }}`.

Create `LocaleSwitcher.tsx`:

- `useTranslation()` for `locale`.
- On click: build the current URL, set `lang`, call `router.get(url.pathname + url.search, {}, { preserveScroll: true, preserveState: false })`.
- Render `ES / EN` with `aria-pressed` and `.is-active`.

Rewrite `welcome.tsx`:

- `import '../../css/landing.css';`
- `import { Head, Link } from '@inertiajs/react';`
- `import { useTranslation } from '@/lib/i18n';`
- `import MinistrySeal from '@/pages/landing/MinistrySeal';`
- `import LocaleSwitcher from '@/pages/landing/LocaleSwitcher';`
- `import { login, register } from '@/routes';`
- `<Head title={t('meta.title')}>` with the trimmed Google Fonts link (6 styles).
- `.landing` root; archive strip; header with seal + wordmark + nav + `LocaleSwitcher` + login/enlist; hero with bulletin head, subject, title split (`t('hero.titleLead')` + `<em>{t('hero.titleEm')}</em>` + `t('hero.titleTail')`), lede, hero form markup (name/email/checkbox/button), meta.
- If `canRegister` is false, render a `Link` to `login.url()` instead of the register form/CTA.
- Use `register.url()` as the form action; `login.url()` for links.
- Leave `Ticker`, `FigureOne`, and the lower sections for Task 4/5; the shell/hero must render.

- [ ] **Step 4: Run the type/build gate**

Run: `npm run types && npm run build`

Expected: PASS. Fix any missing key/type errors.

Run: `php artisan test --compact --filter=LandingPageTest`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add resources/css/landing.css resources/js/pages/landing/MinistrySeal.tsx resources/js/pages/landing/LocaleSwitcher.tsx resources/js/pages/welcome.tsx tests/Feature/LandingPageTest.php
git commit -m "feat(landing): add containment shell, seal and locale switcher"
```

---

### Task 4: Figura de contención + ticker

**Files:**
- Create: `resources/js/pages/landing/FigureOne.tsx`
- Create: `resources/js/pages/landing/Ticker.tsx`
- Modify: `resources/js/pages/welcome.tsx`
- Modify: `resources/css/landing.css` (only if the ported CSS needs the ticker pause/figure rules)

**Interfaces:**
- Consumes: `useTranslation()` (Task 2).
- Produces: `FigureOne()`; `Ticker()`.

- [ ] **Step 1: Add the failing type/build check**

Run: `npm run types`

Expected: FAIL — `FigureOne`/`Ticker` aún no existen si se importan en `welcome.tsx` (agregar los imports primero).

- [ ] **Step 2: Implement `FigureOne`**

- Port the inline SVG from `public/mockup/index.html` (the dark containment plate).
- Use `useId()` for `figTitle`/`figDesc`.
- Replace each label with `t('fig.a')`, `t('fig.b')`, `t('fig.impact')`, `t('fig.force')`, `t('fig.inset')`, `t('fig.check1')`, `t('fig.check2')`, `t('fig.check3')`, `t('fig.archive')`, `t('fig.site')`.
- Include the frame head/foot with `t('hero.figure.title')`, `t('hero.figure.sub')`, `t('hero.figure.stamp')`, `t('hero.figure.note')`.
- No `filter`, no `feTurbulence`; all shapes flat.
- Mobile CSS hides `fig.impact`/`fig.force` labels.

- [ ] **Step 3: Implement `Ticker`**

- Items: `t('ticker.1')` … `t('ticker.6')`, separated by `◆`.
- Render two identical groups inside `.ticker__viewport > .ticker__track`; the second group `aria-hidden`.
- `useRef` on the ticker root; `useEffect` with `IntersectionObserver` toggles `is-paused` when not intersecting.
- The root: `.ticker`; label `t('ticker.label')`; live dot.
- CSS uses `translateX(-50%)`, `will-change: transform`, and `animation-play-state: paused` when `.is-paused`.

- [ ] **Step 4: Wire into `welcome.tsx`**

- Place `<FigureOne />` inside the hero figure column.
- Place `<Ticker />` after the hero.
- Keep imports ordered per project conventions.

- [ ] **Step 5: Run the gate**

Run: `npm run types && npm run build`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add resources/js/pages/landing/FigureOne.tsx resources/js/pages/landing/Ticker.tsx resources/js/pages/welcome.tsx resources/css/landing.css
git commit -m "feat(landing): add containment figure and ticker"
```

---

### Task 5: Directivas, live, protocolo, cupón y formularios

**Files:**
- Create: `resources/js/pages/landing/Directives.tsx`
- Create: `resources/js/pages/landing/LiveFeed.tsx`
- Create: `resources/js/pages/landing/Procedure.tsx`
- Create: `resources/js/pages/landing/Coupon.tsx`
- Create: `resources/js/pages/landing/LandingForm.tsx`
- Modify: `resources/js/pages/welcome.tsx`
- Modify: `resources/js/pages/auth/register.tsx`

**Interfaces:**
- Consumes: `useTranslation()`, `register.url()`, `login.url()`.
- Produces: `LandingForm({ variant: 'hero' | 'coupon'; canRegister: boolean })`; section components.

- [ ] **Step 1: Add the failing type/build check**

Run: `npm run types`

Expected: FAIL — los componentes de sección aún no existen si se importan en `welcome.tsx`.

- [ ] **Step 2: Implement `LandingForm`**

- Props: `variant: 'hero' | 'coupon'`, `canRegister: boolean`.
- If `!canRegister`, return a `Link href={login.url()}` with the login CTA.
- `<form method="get" action={register.url()}>`:
  - `name` input (`name="name"`), `email` input (`name="email"`, required), optional `level` input for coupon (`name="level"`, `value={t('coupon.field3v')}`, readOnly).
  - Checkbox required.
  - Submit button: `t('hero.form.button')` or `t('coupon.button')`.
  - Header: `t('hero.form.title')` or `t('coupon.title')`.
  - Note: `t('hero.form.note')` or `t('coupon.note')`.
  - Serial: `07-11-2026` for hero; `t('coupon.serial')` for coupon.
- Use `variant` to select the keys; no duplicated markup.

- [ ] **Step 3: Implement the four sections**

- `Directives`: data array of 7 items with keys `d1.*`…`d7.*`; render `.pamphlet`, `.directives`, margin notes, quote `t('directives.quote')`, signature `t('directives.signature')`.
- `LiveFeed`: `.live` section; terminal with chat `live.chat1..4`; status; button to `#registro`; `is-paused` via IntersectionObserver on `.live` (optional, mirror Ticker).
- `Procedure`: `.procedure`; three steps with `procedure.s1t/s1d` … `s3t/s3d`; note.
- `Coupon`: `.coupon`; `<LandingForm variant="coupon" canRegister={canRegister} />`; stamp `t('coupon.stamp')`; signature/serial.

- [ ] **Step 4: Wire into `welcome.tsx`**

- Replace the inline hero form with `<LandingForm variant="hero" canRegister={canRegister} />`.
- Add `<Directives />`, `<LiveFeed />`, `<Procedure />`, `<Coupon canRegister={canRegister} />` in order.
- Keep the footer and sticky CTA; the sticky CTA links to `#registro`.

- [ ] **Step 5: Prefill the register page**

In `resources/js/pages/auth/register.tsx`:

- Import `usePage` from `@inertiajs/react`.
- Parse the query once:

```tsx
const { url } = usePage();
const query = new URLSearchParams(url.split('?')[1] ?? '');
const defaultName = query.get('name') ?? '';
const defaultEmail = query.get('email') ?? '';
```

- Add `defaultValue={defaultName}` to the name `Input` and `defaultValue={defaultEmail}` to the email `Input`.
- Do not change the Fortify controller or the auth layout strings (Phase 2).

- [ ] **Step 6: Run the gate**

Run: `npm run types && npm run build`

Expected: PASS.

Run the existing auth tests:

Run: `php artisan test --compact --filter=RegistrationTest`

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add resources/js/pages/landing/Directives.tsx resources/js/pages/landing/LiveFeed.tsx resources/js/pages/landing/Procedure.tsx resources/js/pages/landing/Coupon.tsx resources/js/pages/landing/LandingForm.tsx resources/js/pages/welcome.tsx resources/js/pages/auth/register.tsx
git commit -m "feat(landing): add directives, live feed, procedure and registration coupon"
```

---

### Task 6: QA final, limpieza del mockup y verificación

**Files:**
- Delete: `public/mockup/` (solo después de verificar la landing real)
- Modify: `docs/superpowers/specs/2026-12-08-megalomaniac-landing-containment-design.md` only if a real finding requires an addendum.

- [ ] **Step 1: Run the full programmatic gate**

```bash
php artisan test --compact
npm run types
npm run build
vendor/bin/pint --dirty --format agent
```

Expected: all pass; Pint reports no changes needed after formatting.

- [ ] **Step 2: Run the Playwright/manual QA**

Use the Playwright MCP at `:8010` (per `AGENTS.md`) or a local browser. At **360, 768, 1440** and in **ES/EN**:

- `document.documentElement.scrollWidth <= window.innerWidth` (sin scroll horizontal).
- El titular tiene el subrayado rojo debajo de "TEMPORAL"/"SHELTER", sin tapar letras.
- El sello dice AGENCIA DE CONTENCIÓN / CONTAINMENT AGENCY; la figura es la placa oscura con siluetas sin rostro y barras de redacción.
- El ticker observa 2 ciclos completos: no hay salto en el seam; al scrollear fuera del viewport, el track queda `is-paused`.
- El formulario del hero: completar nombre/email, submit → `/register?name=...&email=...`; los inputs del register están prefijados.
- El cupón: mismo flujo; el nivel dice ACTIVO NO CONTENIDO / NON-CONTAINED ASSET.
- El switcher ES/EN cambia el idioma y persiste al recargar/navegar.
- `prefers-reduced-motion`: ticker y blink detenidos.
- Foco de teclado visible en nav, switcher, inputs y CTAs.
- Mobile: sticky CTA no tapa el formulario; labels secundarios de la figura ocultos.

- [ ] **Step 3: Remove the temporary mockup**

```bash
rm -rf public/mockup
```

Verify `https://megalomaniac.tikkix2.space/mockup/index.html` no longer exists (404) or is no longer referenced anywhere:

```bash
grep -R "public/mockup\|/mockup/" -n . --exclude-dir=node_modules --exclude-dir=vendor --exclude-dir=.git || true
```

Expected: no references.

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "chore: remove approved landing mockup"
```

---

### Self-Review (para el implementador)

- **Spec coverage:** Tasks 1–6 cubren locale, diccionarios, shell/seal, figura/ticker, secciones/formularios, QA/limpieza.
- **Tipos:** `SharedData.locale`/`locales` (Task 1) → `useTranslation()` (Task 2) → componentes (Tasks 3–5). `register.url()`/`login.url()` se usan consistentemente.
- **Review Focus:** 1 → `TranslationKeysTest`; 2 → `LocaleTest`; 3 → `LandingForm` + Playwright; 4 → Playwright 360; 5 → `Ticker` + Playwright 2 ciclos.
- **Proporción:** el plan no transcribe el CSS/SVG; referencia el mockup aprobado y fija interfaces y tests.

---

## Addendum post-review (2026-12-09)

El review final encontró:

- **Critical:** `locale=es` + `fallback_locale=es` sin `lang/es` → keys crudas en toda la app. Se cambió el fallback a `en` (hasta Fase 2 backend lang) y se agregó test en `LocaleTest`.
- **Important:** `.landing { overflow-x: clip }` (sticky header/notes); anchors same-page con `<a>` (no Inertia `Link`); `FigureOne` con `className="fig-labels"`; `footer.mock` eliminado + test anti-`MOCKUP`.
- **Re-gradados por efecto:** strings hardcodeados de terminal/nav a JSON; `<html lang>` en el switch; `color-scheme: light`, `theme-color` y `favicon.svg` del sello; contraste de footer/subject/CTAs; `npm run format`/`lint` como gates.
- **Deferred minors:** parsing del prefill con hash, duplicación de markup en `LandingForm`, contraste de sellos pequeños.
