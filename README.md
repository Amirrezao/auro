# Auro Fine Jewellery — Concept Jewellery Store

A concept e-commerce website for a fictional fine-jewellery house, designed and built by **Amirreza Ashab** as a portfolio piece.

🔗 **Live demo:** https://amirrezao.github.io/auro/

## Overview
Most jewellery sites look like a catalogue. Auro is designed as a quiet gallery instead: each stone opens its own full-screen colour room, and the jewellery is the only thing that shines.

## Highlights
- **Colour rooms** for emerald, ruby and sapphire that open as you scroll
- **Rough to ring**: one scroll follows a single emerald from crystal to finished ring, driven by CSS scroll timelines
- **Stones in 3D**: a light-tracing gem material (three.js, WebGPU or WebGL 2) with measured refractive indices, dispersion and metals, a studio lit entirely in code, and a poster frame that shows first
- **Product page** with a daylight / candlelight switch, a loupe, a 3D view of the centre stone, metal and size options and a live engraving preview
- **Ring size finder** calibrated on screen with any bank card; AR "true size" view on iPhone and iPad
- **Bespoke builder** in 3D with a price shown part by part; gift finder; birthstone guide; journal; atelier visit booking
- **Bag, saved pieces and a three-step demo checkout** with field-by-field help (demo promo code `AURO10`; nothing is for sale and no payment is taken)
- Dark mode, three currencies, English and French, sound made in code, works offline

## Pages
Home · Collection · Piece (12) · Bespoke · Gifts · Birthstones · Journal (3 articles) · Atelier · Saved · Bag · Checkout · Order confirmation · Offline · 404

## Built with
- TypeScript in strict mode, split into small modules, with no framework; Vite 8 builds it; GitHub Actions type-checks, builds and publishes to GitHub Pages
- Every page is its own HTML file, written at build time from one typed list of routes (`src/site/routes.ts`) with its own title, description and structured data (shop, products, articles), so it can be read and shared without running any code
- Moving between pages is an ordinary page load, animated by cross-document view transitions and sped up by speculation rules; a service worker keeps visited pages for offline use
- The bag, saved pieces, currency, language and checkout progress follow the visitor; filters, gift answers, birthstone month and bespoke designs live in the address, so every view can be shared
- three.js r187 with WebGPURenderer and TSL shaders; a worker builds the light studios and cut geometry; quality adapts to the device
- Wide-gamut colour (oklch, Display P3), self-hosted fonts, AVIF and WebP pictures in several sizes, CSS logical properties throughout
- Accessibility checked against WCAG 2.2 AA (see Checking); motion and sound respect the visitor's settings
- A content security policy and referrer policy on every page (as meta tags, since GitHub Pages cannot send headers)

## Project structure
```
src/
  main.ts         starts every feature in order
  types.ts        shared data shapes
  core/           state, rendering, events, links, language
  data/           collection, birthstones, journal, gift finder, visits, checkout rules
  art/            gem and jewellery drawings (SVG)
  site/           routes, page shell, head, shopping markup, speculation rules, page transitions
  views/          one module per page
  ui/             overlays, menu, back link
  fx/             light, sound, haptics, reveal, text and cursor effects
  features/       lighting, ring size finder, 3D views, visit booking, checkout form
  three/          the 3D stones: cuts, gem optics, metals, light studios, quality, AR
  i18n/           the translator and the French dictionary
  sw/             the service worker
  styles/         stylesheet in eight cascade layers (see below)
tests/
  flows/          walks through the site as a visitor, one file per feature
  audit/          accessibility, Lighthouse and device measurements
  visual/         screenshots, baselines and a style-by-style comparison between builds
  budget/         size and speed limits
  baseline/       saved measurements from the start of the upgrade
build/            build plugins: pages and sitemap, pictures, service worker, security policy, icon
public/           fonts, icon and files copied as they are
```

## Checking
All source files are formatted with Prettier (`npm run format`; pull requests run `npm run format:check`).

After `npm run build`:
- `npm run budget:files` and `npm run budget`: sizes, requests and speed of every page
- `npm run test:a11y`: WCAG 2.2 AA audit (axe-core rules on every page and state, plus target size, focus, keyboard, text spacing, dragging and redundant entry checks that axe cannot make). Automated checks find only part of real problems; a person with a screen reader should still try the site
- `npm run test:matrix` (eleven devices), `npm run test:baselines` (approved pictures), `npm run test:polish` (security policy, links, metadata), `npm run test:structured` (shopping markup)
- one `test:*` script per feature: pages, dialogs, offline, speculation, transitions, fonts, colors, type, motion, facet, controls, sound, scroll, pointer, text, gem, product, home, bespoke, collection, gifts, visit, journal, checkout, i18n

## Styles
`src/styles/index.css` declares the cascade order once: `reset, tokens, base, layout, components, pages, responsive, effects`. Each partial is imported into its layer, so a later layer wins over an earlier one whatever the selector weight. Tokens hold colour and type, components are shared pieces (buttons, cards, overlays), pages hold the rules of one page each, and effects hold motion and performance rules.

## Measuring
```
npm run audit            # Lighthouse (phone and laptop) and a seven-device matrix, saved in tests/baseline/
npm run shots -- name    # full-page screenshots of every page at three widths
node tests/visual/css-compare.ts <old build> <new build>   # proves a stylesheet rewrite changed nothing
```
These need Chrome on the machine (set `CHROME_PATH` if it is not in the default place) and a finished `npm run build`.

## Running locally
```
npm install
npm run dev       # local server with live reload
npm run build     # type-check, write every page and build into dist/
node tests/flows/pages.ts   # visitor walk-through against the build
```

## Credits
- Fonts: Instrument Serif and Geist via Google Fonts

## Note
Auro is a fictional brand created for demonstration purposes only. It is not a real business. The bag and saved pieces are kept in the browser's localStorage.

## License
© 2026 Amirreza Ashab. All rights reserved. See [LICENSE](LICENSE).

## Fonts

Instrument Serif (regular and italic) and Geist (weights 400 to 600) are served from `public/fonts` as Latin WOFF2 subsets, preloaded on every page.
`src/styles/fonts.css` declares them with `font-display: swap` and two matched stand-in faces (`Instrument Serif Fallback`, `Geist Fallback`) sized so text does not move when the real fonts arrive.
Line lengths are in `em`, not `ch`, for the same reason. `npm run test:fonts` checks this on five pages at phone and desktop width.

## Images

Put pictures (PNG, JPEG or WebP, any size) in `assets/img`. The build writes each one as AVIF and WebP at several widths into `dist/img`, never larger than the original,
and records their sizes in `src/data/image-manifest.ts`. Markup comes from `picture(id, { size })` in `src/ui/picture.ts`; `size` names the layout slot so the browser picks a file of the right width.
Encoded files are cached in `node_modules/.cache/auro-img`. `npm run audit:images` lists which file each picture on each page and screen uses.

## Page transitions

Every page opts in to cross-document view transitions (`src/styles/effects/transitions.css`, only when the visitor has not asked for less motion).
`src/site/page-transitions.ts` is written into each page's `<head>` as a small plain script, because `pagereveal` fires before the first paint.
It tags each move as `deeper`, `up` (also the Back button), `across` or `morph`, and the CSS plays a different animation for each.
Clicking a card or a home-page room picture flies that picture into the piece page, and leaving a piece page flies it back to its card when one is on screen.
`<link rel="expect" href="#main" blocking="render">` makes the new page wait until its content is parsed before it is captured.
`node tests/flows/transitions.ts` checks the kinds of move and the flights, and saves a frame from the middle of one.

## Performance budget

`tests/budget/budgets.ts` says what each kind of page may cost, in kilobytes over the wire (text counted as gzip, as GitHub Pages sends it), requests, largest paint, layout shift and blocking time.
`npm run budget:files` checks the built folder with no browser (script, stylesheet, font and picture files, every document, the folder as a whole) and runs before every deploy.
`npm run budget` also opens every page on a 390 px phone with a 3x screen and a cold cache, and fails on any over-budget number or any request that errors. The same check runs on every pull request, together with the visitor flows.
The limits sit about a quarter above where the pages are now. Scripts that load later (the 3D view) are named `lazy-*` and follow their own limit.

## Fetching ahead

Every page carries speculation rules (`src/site/speculation.ts`): nothing starts while a page is loading. Once the pointer rests on a link (or, on a touch screen, scrolling stops) the page is fetched and drawn in the background, so it is ready when the click comes.
The bag and saved pages are fetched but not drawn, because they show one visitor's own state; checkout and the confirmation are left alone. Links are chosen by address only.
A page drawn in the background runs its scripts before anyone has arrived, so anything that writes to storage waits for `prerenderingchange` (`src/core/prerender.ts`): the trail behind the back link, the viewed-pieces list and the opening moment.
On arrival the page compares its stored state with the browser's and redraws if the bag, theme or currency changed in the meantime.
`npm run test:speculation` checks which links are eligible and then lets Chrome really draw a piece page in the background, opens it, and checks all of the above, including the page transition.
Browsers without speculation rules (Firefox, for now) ignore the tag and load pages as usual.

## Working offline

`src/sw/sw.ts` is a small service worker (built to `sw.js` by `build/sw.ts`, which writes in the file list and a version taken from the files themselves). It is registered once the browser is idle after the first load.
Pages come from the network first, so a visitor always gets the current page; a page they have opened before is the fallback, then `offline/`, which lists what is stored on the device. Stylesheet, script and fonts are stored at install; pictures are shown from storage and refreshed in the background. A new build stores its own files and removes the old ones when the visitor's next page opens.
`npm run test:offline` stops the server for real and checks each of these.

## Menus and dialogs

The menu, search, bag drawer and quick-view windows are one native `<dialog>` (`#ov`) opened with `showModal()`: the browser keeps focus inside, closes it on Escape, makes the page behind inert and puts it above everything else. The header buttons are invokers (`command="show-modal" commandfor="ov"`); `src/ui/invokers.ts` fills the dialog for the button pressed. Browsers without invoker support use the same buttons through a click handler. The toast is a manual popover, so it stays visible above an open dialog.
`npm run test:dialogs` covers opening, Escape, focus, the dim area, the toast and the fallback.

## Colour

Every colour lives in `src/styles/tokens.css` and is written in OKLCH, so lightness steps are even and a light and a dark value that look balanced stay balanced. There are no hex, rgb() or hsl() values anywhere in the stylesheets (`npm run test:colors` fails if one appears, and checks the contrast of the text pairs in both themes). Picture frames, filter dots and birthstone glows take the stone's hue from its data, turned into an OKLCH hue in code (`src/data/hue.ts`). The SVG drawings of pieces and gems (`src/art`) compute their own fills in code and are not part of the stylesheets. The dark theme is one override block under `body.dark`.
On a screen that shows more than sRGB (`@media (color-gamut: p3)`) the warm colours (gold, the saved heart, the candle ember, the error red) get extra chroma at the same lightness; neutrals are unchanged. `light-dark()` is not used: the build tool rewrites it for older browsers so that it follows only the system setting, which would break the theme button.
`npm run shots take <folder>` and `npm run shots compare <before> <after>` photograph eight pages in both themes on a phone and a laptop and compare them pixel by pixel; the colour change was checked this way and came out identical.

## Type

Font sizes are written in rem, so they follow the reader's own text-size setting (`npm run test:type` sets the root size to 200% and checks that body text doubles and no page scrolls sideways). Fluid sizes use `clamp()` and stay within a 2.5x range, except the very large display wordmarks (never smaller than 72 px).
Headings use `text-wrap: balance`, running text uses `text-wrap: pretty` (on a phone, paragraphs ending in a lone word went from 5 to 1 across the key pages), articles hyphenate long words, and `font-synthesis: none` stops the browser inventing a bold or italic the display font does not have.

## Shape

Shapes: picture frames and cards have soft rounded corners in three sizes (`--round-s/-m/-l` in `src/styles/components/facet.css`), pill controls keep round ends and circles stay round, so every browser draws the same shapes. `npm run test:facet` checks it.

## Motion

All timing comes from `src/styles/motion.css`: six durations (`--dur-1` to `--dur-6`), three easings (`--ease`, `--ease-out`, `--ease-in-out`) and two springs written as `linear()` curves (`--spring`, `--spring-soft`, with a plain fallback). Only scenes longer than 1.25 s keep their own numbers. With reduced motion, loops and slides stop and fades shrink to about 0.12 s. Check with `npm run test:motion`.

## Form controls

Switches are `<input type="checkbox" switch role="switch">`: Safari draws a native switch, every other browser gets the same switch drawn in `src/styles/components/controls.css` (track, thumb with a spring, round ends, focus ring, forced-colours support). Selects use `appearance: base-select` (`src/styles/effects/select.css`) only with a mouse or trackpad, so phones keep the system picker; the open list is a sheet with bevelled corners and a check beside the chosen option. Check with `npm run test:controls`.

## Touch feedback

`src/fx/haptics.ts` plays a short vibration pattern for choosing (10 ms), switching, adding to the bag and stepping, through `navigator.vibrate` where it exists (Android). It runs only after a real tap or key press, never with reduced motion, and the visitor can turn it off with the switch in the menu (shown only where vibration exists, remembered in `auro.haptics`). iPhones have no Vibration API; their native switches tick by themselves when toggled. The hidden-switch trick that fires ticks from script is not used: it needs a user tap in current Safari and was closed in iOS 26.5.

## Sound

Every sound is made in code with the Web Audio API in `src/fx/sound.ts`; there are no audio files. Sound is off until the visitor turns it on, and the engine is only created after that click. The palette: a struck-crystal bell (each stone has its own note on an A major pentatonic scale), a small tick for choices, two rising notes for adding to the bag, a two-tone switch sound, and a breath of filtered noise when a panel opens or closes. Everything runs through a gentle compressor and a short room reverb generated in code. On iPhone and iPad the page asks for an `ambient` audio session, so sounds mix with the visitor's music and follow the silent switch. The engine pauses while the tab is hidden, and repeated clicks are thinned out. Check with `npm run test:sound`.

## Scroll stories

Motion tied to scrolling is CSS (`src/styles/effects/scroll.css`), using scroll-driven animations (Baseline since Firefox 159): the drifting headings, the header hairline, the reading bar on journal articles, and the Rough to ring journey, where each stage of text has a named view timeline that its picture reads through `timeline-scope`. On a phone the reading line is moved below the sticky picture with a view-timeline inset. Browsers without support and visitors who ask for less motion get the script version of the journey and the header line. The colour rooms open once, watched by an IntersectionObserver on an empty marker above each room (a clipped room has no area to observe). Check with `npm run test:scroll`.

## Pointer and touch

`src/fx/cursor.ts` has two halves. With a mouse (hover and fine pointer only) a round label follows the pointer over pictures, and buttons lean up to 7 px toward it, drawn with the individual `translate` property so the hover lift still works; they settle back with the spring token. The native cursor is never hidden. Visitors who ask for less motion get no lean. On a phone nothing follows a finger: `src/styles/effects/touch.css` makes a pressed control sink and spring back, and removes the double-tap wait with `touch-action: manipulation`. Run `npm run test:pointer`.

## Text effects

`src/fx/split.ts` splits an element into letters or words for CSS to animate. The real text stays in a visually hidden copy (`.sr`) and the pieces are hidden from readers; letters are whole graphemes (`Intl.Segmenter`); scripts whose letters join (Arabic, Indic, Thai, Khmer, Myanmar) are split into words only. Room names rise letter by letter, and the statement on the home page lights up word by word from a CSS view timeline (`effects/scroll.css`), plain and fully visible with reduced motion or without support. Run `npm run test:text`.

## 3D stone

The turning stone on the atelier page uses three.js `WebGPURenderer` (`src/three/gem-view.ts`): WebGPU where the browser has it, WebGL 2 otherwise, with one material written in TSL that three.js compiles to WGSL or GLSL. The material follows light through the stone facet by facet (refraction, total internal reflection, dispersion at the exit) against a light studio made in code. three.js is a separate part (`assets/lazy-*.js`, about 223 KB compressed) fetched only when the stone comes within 400 px of the screen, never with reduced motion, and never on other pages; the drawing stays until the 3D stone is ready. On start, WebGPU draws one small frame off screen and reads it back; if nothing arrives, the view restarts on WebGL 2 with a fresh canvas.

The cuts are built in code (`src/three/cuts.ts`): each cut is a list of facet planes and the stone is a box clipped by every plane. Round brilliant with Tolkowsky proportions and the 57 named facets; oval, cushion and pear with the same layout on their own outline; emerald as a step cut with a keel. Every shape is scaled to the same volume, because a carat is a weight. The material is physically based (`src/three/gems.ts`): refractive index per colour from each stone's measured index and B–G dispersion (diamond checked against its Sellmeier curve), exact unpolarised Fresnel at every facet, total internal reflection past the critical angle, body colour as absorption along the path (Beer–Lambert). Computers with a fine pointer and at least 8 cores follow red, green and blue along separate paths (`?spectral` / `?fast` to force); others follow one path and split the colours where light leaves. The Cut grade changes the pavilion angle itself (a Fair stone is cut shallow and leaks light). Output is tone mapped with Khronos PBR Neutral (left untouched on HDR screens).

The light around the stone (`src/three/studio.ts`) is a high-dynamic-range panorama built in code like a jewellery photographer's studio: a light tent with panels and dark seams, an overhead panel, two strip boxes, black cards and a dark lens gap beside the camera for contrast, and small bright points for fire. Candlelight is a dark warm room lit by small flames. The visitor chooses between them on the atelier page.

Metals (`src/three/metals.ts`) are drawn from each element's complex refractive index (n + ik) with the exact conductor Fresnel equations; 18ct alloys mix their metals by weight and were checked against ISO 8654 (yellow on 3N, rose near 4N); white gold is rhodium plated, as sold. A four-claw solitaire is built in code around whichever cut is chosen (`src/three/setting.ts`): a tapered band in size UK L, claws at 45° that bend over the crown, a basket rail under the girdle. Polish adds a little of a softened copy of the studio.

After the picture (`RenderPipeline`): a soft bloom on light far brighter than white and a fine four-point star filter on the brightest points, both in linear light before tone mapping, fed with light capped at 24× white so flames do not wash the stone (`?nopost` turns them off).

Poster first: `build/bake-poster.ts` (`npm run poster`, after a build) drives the built site in headless Chrome and saves the stone's very first frame, at the angle the live view starts from, as `assets/img/gem-poster.webp` (transparent, 1000 px). The page shows it at once; the 3D view starts unseen, draws its first frame on the same pixels, and the poster fades across. The square poster is fitted to the drawing area's height, because the camera keeps a fixed vertical view. If a slider moves before the 3D stone is ready, or it cannot start, the drawing (which follows the sliders) comes back. Visitors who ask for less motion get the drawing and never download the poster. Bake again whenever the stone's look changes.

Share card: `build/og-image.ts` (`npm run og-image`) draws `public/og-image.jpg`, the 1200 x 630 card shown when a link to the site is shared, in headless Chrome with the site's own fonts and the Solenne photo. Run it again whenever the name, the line or that photo changes.

Worker and adaptive quality: the light panoramas and the cuts are built in a module worker (`src/three/gem-worker.ts`, `gem-data.ts`) and handed over as transferred buffers, with the main thread as fallback; shaders compile before the first frame (`compileAsync`). `src/three/quality.ts` has five levels (each colour traced or one shared path, bounces, pixel density, glow) and a governor: it starts from what the device suggests, steps down when frames run late over a 45-frame window, now and then tries one step up when frames keep pace with the screen, and when that fails goes back and waits, twice as long after each failure. `?q=0`…`?q=4` fixes a level.

Product page: pieces with a single centre stone offer "Centre stone in 3D" (`src/features/piece3d.ts`): the same renderer, fed with the piece's cut, stone and weight, fitted to the frame and nearly face up, in claws of the page's chosen metal only where the piece really is set in four claws (halos and collets are shown loose, never invented). The page's metal and light switches drive it. Coloured stones get a steeper pavilion (beryl and quartz sit near diamond's pavilion angle for their critical angle) and a front-lit studio, as they are photographed. The spec gives the stone's size in millimetres from its weight and density (`src/data/stone-size.ts`). On phones a buy bar follows once the main button has scrolled away, driven by that button's view timeline in CSS. Run `npm run test:product`.

AR: on iPhone and iPad (where `rel="ar"` is supported) the atelier offers "See it at true size": the chosen solitaire is built at real scale in metres (`src/three/ar.ts`), exported as USDZ in the browser and opened in AR Quick Look with scaling off. Quick Look draws it with standard materials, so size and shape are exact and the sparkle approximate. Android is not offered: Scene Viewer needs a file at a public address, not one made in the page.

Home page: straight after the hero, one tile for each kind of piece (rings, necklaces, earrings, bracelets) with its count and starting price, each opening the whole collection of that kind (`?type=`), so a first visit sees the full range before three rooms of rings. The hero ring links to its piece. A returning visitor finds the pieces they looked at next. Run `npm run test:home`.

Bespoke studio: the design is drawn in 3D as it is chosen (`src/features/bespoke3d.ts`): a ring is the four-claw solitaire on its band, framed whole; a pendant or drop shows the stone in its claws; the halo adds twenty small diamonds following the stone's outline (`src/three/setting.ts`), drawn as faceted reflectors rather than traced one by one. It opens by itself on a computer, on request on a phone or when less motion is asked for, and is kept across the page's redraws, following every choice without starting again. The price is shown part by part and always adds up; the weight shows the stone's size in millimetres; the design lives in the address, so "Share this design" (the system share sheet, or the clipboard) and a reload both bring it back. Run `npm run test:bespoke`.

Collection: every filter choice shows how many pieces it gives and is switched off when it would give none; the applied filters are listed and each can be taken off; an empty result says what blocks it and offers the way back (raise the price limit, or clear). The count is announced to screen readers, and coming back from a piece returns to the same place in the list. Run `npm run test:collection`.

Gift finder and birthstones: the four answers live in the address (`?who=…&occ=…&budget=…&col=…`), so the picks survive a reload, the Back button and sharing, and the same answers always give the same pieces (ties go to the lower price). Each result can be added to the bag directly, three more can be shown, and a ring for someone else says it can be resized free. The birthstone page keeps the chosen month in the address (`?month=june`), names the other stones the trade list accepts for months that have more than one (Jewelers of America), and links to the gift finder in the stone's colour. Run `npm run test:gifts`.

Journal: each article has a short summary of its key points before the text, a contents list made from its headings (beside the text and sticky on a computer, a row of links on a phone), a reading time worked out from the words, a line length of 50 to 75 characters, a share button, and the next article at the end; the structured data carries the date, section and reading time. The article words live in `src/data/journal-text.ts`, apart from the short descriptions, and are fetched only when a journal page must be redrawn. Run `npm run test:journal`.

Visits to the atelier: the atelier page has a booking section (`#visit`, also linked from the footer). What it is for, the day and the time are real radio groups; errors are written beside the fields and focus moves to the first one. Days are Tuesday to Saturday for the next four weeks; a fixed pattern marks about a quarter of the times as taken (`src/data/visit.ts`). Times are UK time, with summer time worked out in code. Nothing is sent: the booking is kept in this browser, shown with a reference, can be added to a calendar (an .ics file made in the page), changed or cancelled, and says plainly that this is a concept store. The form (`src/features/visit.ts`) is fetched only when its section is near. Run `npm run test:visit`.

Run `npm run test:gem` (`?nogpu` forces WebGL 2).

Bag, checkout and saved pieces: every field says what is wrong in its own words (`src/data/pay-rules.ts`), shown beside the field when it is left and in a summary that links to each field on submit. Card numbers and expiry are written as printed on the card; only the last four digits are kept, in this tab. Removing a piece or moving it to saved can be undone from the message. A list of saved pieces can be shared as a link (`?items=`) and saved by whoever opens it. The order page can be printed. Run `npm run test:checkout`.

Languages: the pages are written in English. A visitor can choose French in the footer or the menu; the choice is kept in the browser and applied before the first paint. `src/i18n/translate.ts` (fetched only for a non-English choice) replaces interface text from `src/i18n/fr.ts`, builds phrases such as "Back to {0}", and writes dates and numbers in the language's form. Product and journal copy is not translated. To add a language, add a dictionary file with the same keys, list it in `src/core/lang.ts`, and run `npm run test:i18n`. The stylesheets use logical properties only (checked by the test), so a right-to-left language mirrors without a second stylesheet.

Shopping markup: `src/site/merchant.ts` writes the shop (Organization with its return policy) on the home page and, on each piece page, a Product with its offer (price in pounds, stock, condition), delivery time (made in three weeks, courier 2 to 4 working days, free) and return policy (60 days, free, full refund), plus an ItemList on the collection page. The wording and numbers come from the pages, and `npm run test:structured` compares markup and page. The site is a concept store, so `OFFERS` at the top of that file can be set to false to leave out price, delivery and returns. The markup has not been run through Google's Rich Results Test (it needs a public address).

Devices and visual baselines: `npm run test:matrix` opens the site on eleven emulated devices (a 320 px phone, five phones and tablets from the audit, a phone on its side, an upright tablet, a laptop, a desktop and a 2560 px screen; every page on four of them, the key pages on the rest) and checks that nothing scrolls sideways, there are no script errors or failed requests, each page has one heading and one main area, pictures load, and no label is cut off. These are Chrome emulations (screen size, density, touch), not real phones, and not Safari or Firefox. `npm run test:baselines` compares 36 pictures of the key pages (phone and laptop, light and dark) with the approved ones in `tests/visual/baselines`; a difference writes an image of the changed pixels to `tests/visual/diff` for review. After a change that was meant to look different, look at that image and then run `npm run baselines:update`. The baselines are tied to the Chrome version stored beside them.
