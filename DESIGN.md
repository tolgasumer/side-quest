# Side Quest design system — Cartridge + Field Card

The docs pages (landing, field card and duel) are built from two physical
objects: a **handheld game cartridge** and a **collectible field card**.

- The cartridge is dark plum plastic: flat ink panels, paper keylines, hard
  offset shadows, chunky gold buttons and a dark inset screen for game moments.
- The field card is warm card stock: cream paper, espresso ink, ochre numbers
  and rarity accents. It is the one light object on an otherwise dark page.

Three directions were compared on the same real screen (hero, field card and
one fight): **Cartridge + Field Card**, **Work Log / Workbench** (warm paper
journal) and **Arcade Marquee** (bulb-lit neon sign). Cartridge + Field Card
won because it keeps Side Quest' midnight pixel-RPG identity while replacing
the generic dark-SaaS habits: gradient cards, glows, blur, tracked uppercase
eyebrows and rows of version pills.

## Tokens

These tokens are declared in each template (`tools/docs/template.html`,
`tools/docs/card-template.html`, `tools/docs/duel-template.html`). The output is
static single-file HTML, so keep the values in sync when editing.

```css
/* ink & surfaces — plum cartridge plastic */
--bg: #15111e;
--bg-2: #1c1628;
--panel: #251d35;
--panel-2: #2e2440;
--screen: #0f0c16;
--keyline: #0a0711;
--hair: rgba(248,241,228,.13);

/* type on dark */
--ink: #f8f1e4;
--muted: #b9acc9;
--faint: #9587a9;

/* accents */
--gold: #ffcf5c;       /* primary action, outcome numbers */
--gold-deep: #a86f10;  /* pressed edge under gold buttons */
--coral: #ff8a99;
--mint: #93e6ad;
--sky: #93c9ff;

/* card stock — the light object */
--paper: #f6eedb;
--paper-2: #ece0c6;
--paper-ink: #2b2130;
--paper-muted: #6f6179;
--ochre: #9a5600;      /* power number and mythic accent on paper */
```

**Type**

- Jersey 15 (400 only) — display: headings, power numbers, buttons, wordmark.
  Never synthesize bold; `* { font-synthesis: none; }` is required.
- Atkinson Hyperlegible (400 / 700) — every piece of reading copy.
- System monospace — code, commands, pre blocks and terminal logs.
- Fonts are bundled locally in `docs/fonts/` with their OFL 1.1 licenses:
  `OFL-Jersey15.txt` and `OFL-AtkinsonHyperlegible.txt`.

**Shape & depth**

- Radii: 4–10px for stamps, buttons and small tiles; 10–14px for panels;
  16–18px for hero cards. No larger soft-radius blobs.
- Borders: 2px solid `--keyline` on interactive panels and objects; 1px
  `--hair` or dashed rules only for inner dividers.
- Shadows: hard offsets only — `4px 4px 0 var(--keyline)` on panels,
  `8px 8px 0 #090610` on hero objects, `0 4px 0 var(--gold-deep)` under the
  primary button. No blur, no layered drop shadows.
- Mottled paper comes from a tiny dotted pattern, not a gradient wash.

**Motion**

- Motion is reserved for game feedback: reel roll and settle, hit and miss
  reactions, damage pops, replay, and the small button press.
- No fade-up or slide-in animation on static page sections.
- `prefers-reduced-motion` turns all animation off.

## Rules

- **One loud moment per screen.** The landing hero fight screen, the cream
  field card, the duel's solid gold result banner. Everything else is calm.
- **Gold earns attention.** Gold marks the primary action and outcome numbers.
  Rarity colours appear only on charms, ribbons and medals. Cycle colours
  appear only on the boss tile accent.
- **One cream object per screen.** The card page is all cream card stock. On
  the landing and duel pages the card is the only cream surface; the small
  charm examples reuse the same stock.
- **Plain sentence case for labels.** Section tags are bold body text, not
  tracked uppercase eyebrows. Uppercase is kept only for real game data and
  stamps (`RARE CHARM`, `MYTHIC`, `BOSS DOWN`, `SPIN 2/2`).
- **Vary the structure by content.** Steps are numbered manual entries, forms
  are a divided strip, the fight is a dark screen inside a cartridge frame,
  the changelog and status checks are ruled ledgers, the commands are terminal
  panels, and cards are flat printed rectangles.
- **Real content first.** Every sample uses the real pet, boss, charm and
  fight copy. Test long names, empty links, all rarities and the 380px layout
  before shipping.

## Prohibitions

- No indigo/purple gradients, glow blobs, glass blur or radial background
  washes on UI surfaces. The only gradients are the small rarity ribbons and
  the faint mythic foil sheen on the field card.
- No tracked all-caps eyebrow labels above sections, cards or hero content.
- No pill-badge rows for version, tests, license or checks in the hero. Build
  facts live in one small footer build stamp.
- No repeated identical soft-radius gradient card grid for every section.
- No default system/Inter body stack and no synthetic bold on Jersey 15.
- No emoji as decorative UI icons; pixel art comes from the bundled sprites,
  and emoji stay only where real game text or glyphs use them.
- No fade-up animations on static page sections and no continuous animated
  glows or pulsing rings. Game moments may animate: reel stops, pops, the card
  entrance, staggered record chips and one mythic shimmer pass.
- No more than two shadow levels, and no blurred shadows on panels.

## Review checklist

1. Squint or desaturate the screen: is the first thing you see the pet, the
   card or the result — not a badge row?
2. Does every uppercase word represent real game data?
3. At 380px: no sideways scroll, no clipped title, ribbon or button.
4. Card page: check rare, epic, mythic, no-charm, champion, empty and invalid
   links, the entrance and one mythic shimmer. Duel page: check replay, skip,
   battle log, CLASH!, PHOTO FINISH, empty link and both fighter cards.
5. Keep the game rules untouched: one pet, one charm slot, one boss cycle,
   three reels, no death, no network.

## Files

- `tools/docs/template.html` — landing page.
- `tools/docs/card-template.html` — field card page.
- `tools/docs/duel-template.html` — duel replay page.
- `docs/fonts/` — bundled Jersey 15 and Atkinson Hyperlegible files + licenses.
- `tools/build_docs.mjs` — builds `docs/index.html`, `docs/card.html` and
  `docs/duel.html` from the templates.
