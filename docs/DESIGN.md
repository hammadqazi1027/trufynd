# Design notes — Trufynd · Modern Cobalt theme

## 1. The brief behind the look

Trufynd is used at a tense moment: someone has found a deal, the price feels a little too
good, and they are about to send a token payment. The interface has to do two jobs at once:

1. **Slow the buyer down** long enough to read the evidence.
2. **Stay on the seller's side** — a low score is a set of signals, not an accusation.

That rules out two common directions:

- **A loud marketplace clone** (dense cards, red “SALE” stickers, promotional gradients). It
  would feel like the places where scams already happen.
- **A cold security dashboard** (blue-grey, threat-red, terminal typography). It would make an
  ordinary buyer feel judged before they understand the report.

The chosen direction is a **modern trust product**: generous white space, a clear cobalt
primary, one warm signal-orange accent, and a contemporary sans-serif voice. It feels closer
to a product people trust with money than to a property portal.

---

## 2. Research and references

The layout was researched on **Mobbin** across property, travel, security and marketplace
products. The useful references were:

| Reference | What we borrowed | What we did differently |
|---|---|---|
| [Zillow — search results](https://mobbin.com/screens/91f97642-5e78-4f1f-9b36-fd034bfe2f8e) | Price-first cards, gallery-forward imagery, map toggle | Added a band + score on the image itself, so trust is visible before the price |
| [Zillow — listing detail](https://mobbin.com/screens/d5f8bb0a-fa13-4584-8ab1-b690aea56262) | Photo collage, sticky facts, contact panel | Replaced the mortgage/agent blocks with one dominant trust report |
| [1Password Watchtower](https://mobbin.com/screens/01399ac0-e9ac-43e8-a94a-90b04f813f74) | A single score with a gauge and a plain-language “very good” | Expanded the gauge into five explainable factors with evidence |
| [Stripe Radar](https://mobbin.com/screens/63b47007-2529-42d0-8701-6ef4ff10342e) | Calm presentation of fraud data; cards and bands | Removed dashboard density; one listing at a time |
| [Upwork — Account health](https://mobbin.com/screens/5b29e613-f074-4e52-b913-e286d5772d61) | Trust language that protects the user being judged | Added the seller-verification path and fairness copy |
| [Airbnb — wishlists](https://mobbin.com/screens/49fdf6ba-372f-45d8-abe0-1a80ae7f1015) | Saved items as a personal, visual collection | Saved cards carry live price-change state |

The composition (asymmetrical hero, gallery-first listing page, one dark report block) is
unchanged from the earlier versions. Only the visual language changed.

---

## 3. Colour research

The current palette is built around **cobalt, ink, white and signal orange**. Blue is the
universal “safe / verified / financial” colour without being a bank; orange gives the
interface one warm, human accent so it does not become a cold dashboard.

### 3.1 The palette

| Token | Hex | Role | Why |
|---|---|---|---|
| **Cobalt** | `#1D4ED8` | Primary brand, buttons, links, active states | Clear, confident, and strongly associated with trust and technology. 6.7:1 on white, so it works for text as well as large UI. |
| **Navy** | `#0B1B3A` | Footer, dark panels | A deep blue-black that gives the report a serious, evidence-led surface. |
| **Paper** | `#F4F6F8` | Page background | A cool, quiet grey-white. It keeps long result pages calm and makes white cards read as documents. |
| **White** | `#FFFFFF` | Cards, inputs, sheets | Crisp separation without heavy shadows. |
| **Signal orange** | `#FB923C` / `#C2410C` | Verified marks, emphasis, one CTA, focus accents | A warm human counterpoint to the blue. The deeper tone is used for text and buttons at AA contrast. |
| **Blue wash** | `#DCE7FF` / `#EDF3FF` | Selected states, positive-blue surfaces | Keeps selection and “checked” states quiet but visible. |
| **Safe** | `#16A34A` on `#DCFCE7` | Safe band | A true positive green, separated from the cobalt brand colour. |
| **Caution** | `#D97706` on `#FEF3C7` | Caution band | Amber, readable and distinct from the orange accent. |
| **High risk** | `#DC2626` on `#FEE2E2` | High-risk band | A serious red that still reads as information, not alarm. |
| **Ink** | `#0B1220` | Body and headings | A blue-black; modern, calm and higher contrast than pure grey. |
| **Muted** | `#5B6472` | Secondary text | 5.98:1 on white, so supporting copy stays AA. |

### 3.2 Contrast checks

| Pair | Ratio | AA small text |
|---|---:|---|
| Cobalt on white | 6.70:1 | ✅ |
| White on cobalt | 6.70:1 | ✅ |
| Ink on paper | 17.28:1 | ✅ |
| Muted on white | 5.98:1 | ✅ |
| Safe text on safe background | 6.49:1 | ✅ |
| Caution text on caution background | 6.37:1 | ✅ |
| High-risk text on high-risk background | 6.80:1 | ✅ |
| Orange on navy | 5.93:1 | ✅ |
| Orange-deep on white | 5.18:1 | ✅ |

The **band is never colour-only**. Every score appears with:

- the word **Safe / Caution / High risk**,
- an icon (shield-check / triangle / shield-alert),
- the numeric score,

so the page survives colour blindness, greyscale printing and screenshots.

### 3.3 What we avoided

- **Another earthy palette.** Forest and olive both made the product feel like a lifestyle
  brochure; the trust report needs to feel like a product, not a magazine.
- **A serif display face.** It made the interface editorial and slower to scan. The new
  typography is intentionally contemporary.
- **Zameen green.** The product reads Zameen but must not look like Zameen — otherwise the
  buyer cannot tell whether they are on the marketplace or the trust layer.
- **Traffic-light saturation.** Pure red/green creates alarm and stigmas honest sellers.
- **Glassmorphism and purple gradients.** Trendy, but they weaken the documentary feel of a
  report.

---

## 4. Typography

- **Sora** for headlines, prices, scores and stat numbers. It is geometric, modern and has a
  technical edge that suits a fraud-checking product. It also gives prices a strong, scannable
  shape without the old-fashioned signal of a serif.
- **Inter** for UI. Tall x-height, open counters and tabular numerals make dense filters,
  evidence chips and prices legible at 10–14 px.
- No italics. Emphasis comes from **colour and weight** instead of a slanted serif, which keeps
  the interface crisp on mobile.
- Small labels use uppercase, 0.14–0.2 em tracking, and 10–11 px for a clear information rhythm.

---

## 5. Layout language

- **Asymmetric hero.** Copy on the left, a tall editorial photo with floating evidence cards
  on the right. The floating cards (photo reuse, price vs. market) preview the product's value
  before the user searches.
- **Cards as documents.** 28 px radius, warm border, soft shadow, image on top, price in Sora,
  then a single “why” strip. The trust badge is on the image, not buried in metadata.
- **One dark surface per page.** The trust report is the only dark block. It draws the eye
  exactly where the decision happens and makes the evidence feel like a stamped report.
- **Filters as a quiet rail.** The filter panel is white on paper, 268 px wide, with pill
  selections. It never competes with the listings.
- **Sticky sidebars** on listing detail keep the seller and safety checklist in view while
  the buyer reads the long report.
- **Product numbers.** Stats are large sans-serif numbers with tiny uppercase labels, not
  dashboard gauges.

---

## 6. Motion

Motion is used to explain, not to decorate:

- Hero elements fade up with a 70 ms stagger on first paint.
- Listing images scale 1.04 on hover; cards lift 4 px.
- Score rings animate from 0 to the real value over 1.1 s.
- Factor bars fill once on mount.
- Floating evidence cards drift 10 px over 7 s (disabled by `prefers-reduced-motion`).
- Toasts slide up from the bottom; the report modal fades and rises.

Everything respects `prefers-reduced-motion: reduce`.

---

## 7. Accessibility & mobile

- Skip-to-content link, visible focus ring (`3px` cobalt at 65% opacity), keyboard-operable
  modal and gallery (arrow keys / Escape).
- Form fields have labels, errors have `role="alert"`, toasts have `role="status"`.
- Touch targets are at least 36–44 px.
- Layout tested at **390 px** and **1440 px**; no horizontal scroll at 360 px.
- On mobile the hero search becomes a stacked card, the gallery becomes a single swipeable
  image, filters become a right-side sheet, and the map/list toggle keeps both views usable.

---

## 8. Implementation tokens

The design tokens live in two places:

- `web/tailwind.config.js` — colour, font, shadow, radius and animation scales.
- `web/src/index.css` — base body, `.btn-*`, `.card`, `.field`, `.chip`, `.surface-dark`,
  `.skeleton`, Leaflet overrides and reduced-motion rules.

Key shadows:

```css
--shadow-soft: 0 1px 2px rgba(11,18,32,.05), 0 10px 30px -18px rgba(11,18,32,.18);
--shadow-card: 0 2px 4px rgba(11,18,32,.04), 0 20px 45px -28px rgba(11,18,32,.28);
--shadow-lift: 0 4px 8px rgba(11,18,32,.05), 0 30px 60px -30px rgba(11,18,32,.35);
```

---

## 9. Theme history

| Version | Name | Status |
|---|---|---|
| v1 | Forest + saffron gold, Fraunces/Manrope | Saved on `theme/forest-v1` and `docs/themes/forest-v1/` |
| v2 | Olive + oatmeal + clay, Fraunces/Manrope | Saved on `theme/olive-v2` and `docs/themes/olive-v2/` |
| v3 | Cobalt + white + signal orange, Sora/Inter | **Current** |

Restore an earlier version:

```bash
git fetch origin
git checkout theme/forest-v1   # or theme/olive-v2
```

Or copy the saved token files from `docs/themes/<version>/` onto the current code.
