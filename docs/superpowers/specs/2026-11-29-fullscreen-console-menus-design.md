# Menús de consola a pantalla completa — Diseño

> Fecha: 2026-11-29 · Estado: aprobado · Alcance: shells PS3/XMB, Wii y Metro

## Intención

Los tres temas de consola dejan de mostrar navegación y contenido a la vez. El
menú pasa a ser **la pantalla de inicio**: ocupa todo el viewport, se anima como
su consola y desde ahí se abre una página. El contenido conserva una barra
mínima con el botón de inicio, reloj, usuario y ajustes. Ember no cambia.

## Decisiones

- **Menú primero con estado local**, sin rutas nuevas. `sessionStorage` recuerda
  si el menú ya se vio por tema. Se abre en la primera entrada de la sesión, al
  cambiar de tema y al loguearse. Después, un deep link o reload muestra el
  contenido con el botón de inicio visible.
- **Diálogo full-screen de Radix** (`Dialog` + contenido a pantalla completa):
  focus trap, `aria-modal`, Escape, bloqueo de scroll y restauración de foco.
  Sin dependencias nuevas.
- **Contenido full-width**: desaparece el rail, la columna, el panel y el strip
  persistentes. La barra superior queda slim y temática.
- **Sección Sistema** en los tres menús: Apariencia (`/settings/appearance`),
  Perfil (`/settings/profile`) y Cerrar sesión (`POST /logout`).
- **Sin copias de assets, logos o sonidos** de Sony, Nintendo o Microsoft; todo
  es CSS + Lucide.
- **Animaciones** de 200–420 ms, solo `transform`/`opacity`, con
  `prefers-reduced-motion` desactivándolas.

## Los tres menús

### PS3 / XMB

- Oleada a sangre (`Ps3Wave`), 12 categorías horizontales (11 áreas + Sistema) y
  la lista vertical de páginas de la categoría enfocada, alineada bajo su icono.
- Foco de categoría = preview de sus páginas. ←→ cambia de categoría, ↓ entra a
  la lista, ↑↓ recorre, Enter abre, Esc cierra.
- Entrada: fade/zoom de 380 ms. Cambio de categoría: la lista entra con un
  desplazamiento corto. Al abrir una página el menú se cierra y el contenido
  queda visible.
- La oleada usa gradientes suaves sin `filter: blur` y una sola capa animada.
  Las capas borrosas de 140vmax bajaban el menú a ~4 fps en hardware lento.
- Móvil: categorías en scroll horizontal y lista vertical debajo.

### Wii Menu

- Grilla 4×3 a pantalla completa (2 columnas en móvil) con las 11 áreas +
  Ajustes. Al elegir un canal se abre la **página del área**: sus páginas como
  canales y un botón Volver; al elegir una página el menú hace zoom y navega.
- El canal Ajustes abre la página **Sistema** (Apariencia, Perfil, Cerrar
  sesión).
- Home/Esc vuelve a la grilla; en la grilla Esc cierra.
- Entrada: zoom suave de 300 ms; cambio de vista: fade/zoom corto.
- Foco inicial en el canal del área activa; flechas recorren la grilla según las
  columnas visibles.

### Metro

- Start a sangre: grupos horizontales por área (11 + Sistema) con tiles de
  tamaños curados (1×1, 2×1, 1×2, 2×2), pan con rueda/trackpad/arrastre y
  flechas, press/tilt sutil y slide al abrir.
- Foco inicial en el tile activo o el primero; Home/End van al primer/último
  tile; Esc cierra.
- Móvil: grupos verticales con tiles de 2 columnas y scroll vertical.
- Entrada: slide/fade de 300 ms y stagger de tiles de 18 ms.

## Barra de contenido

Cada tema mantiene su identidad: PS3 translúcida, Wii blanca redondeada, Metro
negra plana. Contiene:

- Botón de inicio (XMB / Wii Menu / Start) que reabre el menú y recupera el foco
  al cerrarlo.
- Reloj, menú de usuario y acceso a Ajustes.
- Skip link a `#theme-content`.
- El contenido usa todo el ancho; `/settings/*` no marca área activa.

## Accesibilidad y responsive

- Teclado completo en los tres menús; foco visible por tema; `aria-current` en
  área y página activas; targets ≥44 px.
- `DialogTitle`/`DialogDescription` ocultos para lectores de pantalla; Escape
  cierra; el foco vuelve al botón de inicio.
- Cada menú muestra un botón de cierre visible (además de Escape) para uso
  táctil.
- 390 px sin overflow horizontal; el menú también es full-screen en móvil.
- Contraste AA conservado en Wii (tema claro).

## Alcance técnico

- Nuevos: `themes/use-console-menu.ts` (bandera de sesión + foco),
  `themes/console-menu.tsx` (diálogo full-screen compartido),
  `themes/system-items.ts` (Sistema), y `menu.tsx` por tema.
- `components/ui/dialog.tsx`: se agrega `DialogFullscreenContent` sin botón de
  cierre flotante.
- `themes/theme-provider.tsx`: al cambiar de tema se limpia la bandera del tema
  destino para que el menú se abra.
- Se reescriben los tres shells (barra + contenido + menú) y se retiran
  `ps3/nav.tsx`, `wii/channels.tsx`, `metro/panorama.tsx`.
- CSS de los tres temas: fondo de menú, animaciones y stagger.
- **Sin rutas, backend, migraciones ni dependencias nuevas.** Las 108 páginas no
  se rediseñan.

## Criterios de aceptación

- Menú full-screen en PS3, Wii y Metro; sin navegación persistente.
- Se abre en primera entrada, cambio de tema y login; se reabre con el botón de
  inicio y devuelve el foco al cerrar.
- Las 11 áreas, todas sus páginas y Sistema son alcanzables; área y página
  activas marcadas en rutas profundas.
- Escape/cierre correcto con focus trap; teclado completo.
- Animaciones por tema y `prefers-reduced-motion`; móvil 390 sin overflow.
- `npm run types`, `npm run build` y eslint pasan; QA visual de los tres temas;
  Ember intacto.
