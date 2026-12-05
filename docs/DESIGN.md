# Design notes — Trufynd · Natural / Olive theme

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

The chosen direction is a **warm editorial trust layer**: the calm of a property brochure,
the rigour of a research report, and a colour language that still works in black and white.

---

## 2. Research and references

The layout was researched on **Mobbin** across property, travel, wellness and home-goods
products. The useful references were:

| Reference | What we borrowed | What we did differently |
|---|---|---|
| [Zillow — search results](https://mobbin.com/screens/91f97642-5e78-4f1f-9b36-fd034bfe2f8e) | Price-first cards, gallery-forward imagery, map toggle | Added a band + score on the image itself, so trust is visible before the price |
| [Zillow — listing detail](https://mobbin.com/screens/d5f8bb0a-fa13-4584-8ab1-b690aea56262) | Photo collage, sticky facts, contact panel | Replaced the mortgage/agent blocks with one dominant trust report |
| [1Password Watchtower](https://mobbin.com/screens/01399ac0-e9ac-43e8-a94a-90b04f813f74) | A single score with a gauge and a plain-language “very good” | Expanded the gauge into five explainable factors with evidence |
| [Stripe Radar](https://mobbin.com/screens/63b47007-2529-42d0-8701-6ef4ff10342e) | Calm presentation of fraud data; cards and bands | Removed dashboard density; one listing at a time |
| [Upwork — Account health](https://mobbin.com/screens/5b29e613-f074-4e52-b913-e286d5772d61) | Trust language that protects the user being judged | Added the seller-verification path and fairness copy |
| [Airbnb — wishlists](https://mobbin.com/screens/49fdf6ba-372f-45d8-abe0-1a80ae7f1015) | Saved items as a personal, visual collection | Saved cards carry live price-change state |
| [Faire — olive storefront](https://mobbin.com/screens/f6352ef8-0262-4a31-9a20-c0f2383d7f91) | Olive header, warm cream cards, a rust block as the one accent | Kept one calm primary and used clay only where attention is earned |
| [Hims — sand cards](https://mobbin.com/screens/502a37d5-2047-439a-893b-60190dde51e4) | Soft sand surfaces and generous product photography | Applied the same warmth to a data-heavy trust report |
| [lululemon — natural tones](https://mobbin.com/screens/834fb566-5c77-4870-b8b4-62ec90a4776a) | Sage, stone and skin-warm neutrals | Used them as functional surfaces, not just imagery |
| [Open — moss and sunlight](https://mobbin.com/screens/084d5db1-92f7-45dd-8fde-76e63893d492) | A deeper, botanical mood for the dark panels | Kept the dark surface to the one block that needs concentration |

The overall composition (editorial headline, asymmetrical hero, oversized serif price) is
deliberately closer to a **magazine feature** than to a SaaS dashboard.

---

## 3. Colour research

The first version used a deep forest green and saffron gold. It was saved on the
`theme/forest-v1` branch and in `docs/themes/forest-v1/`. The current version moves to a
warmer, more botanical palette: **olive, oatmeal, sage and clay**.

### 3.1 The palette

| Token | Hex | Role | Why |
|---|---|---|---|
| **Olive** | `#4A5638` | Primary brand, buttons, dark trust panel | A natural, leafy green that feels grown rather than corporate. It is quieter than Zameen's bright green and stronger than a pastel sage, so it can carry buttons and small labels. 7.3:1 on cream. |
| **Bark** | `#333C26` | Footer, dark surfaces | A brown-green that feels like walnut and moss; depth without a cold black. |
| **Oat** | `#F2EEE2` | Page background | The colour of unbleached paper and limestone. It lowers the visual temperature and lets property photography feel like a printed brochure. |
| **Cream** | `#FAF7EE` | Cards and sheets | A soft step above oat; enough separation for shadowless cards. |
| **Clay** | `#D89A6E` | Accent on dark surfaces, verified marks, decorative rules | A sun-baked terracotta. Used sparingly, it brings warmth and a South Asian material feel without becoming a loud orange. |
| **Clay deep** | `#8E4F31` | Accent text on light, accent buttons | A darker fired-clay tone for AA text and button backgrounds. 5.9:1 on cream. |
| **Sage** | `#DDE4CE` / `#EFF3E7` | Positive surfaces, selected states | A green-tinted neutral so “safe” surfaces do not shout. |
| **Safe** | `#4C7A4B` on `#E5F0DF` | Safe band | A moss green: natural, but distinct from the olive brand colour. |
| **Caution** | `#B07C2C` on `#F8EDD8` | Caution band | Ochre and straw; readable on paper and distinct from clay decoration. |
| **High risk** | `#B1503E` on `#F7E5DF` | High-risk band | A brick red rather than fire-engine red. Serious, not alarmist. |
| **Ink** | `#2A2E22` | Body and headings | A warm olive-black; softer than `#000` and cohesive with the page. |
| **Muted** | `#6B6A59` | Secondary text | 5.1:1 on cream, so supporting copy stays AA at small sizes. |

### 3.2 Contrast checks

| Pair | Ratio | AA small text |
|---|---:|---|
| Olive on cream | 7.32:1 | ✅ |
| Ink on oat | 11.97:1 | ✅ |
| Safe text on safe background | 6.13:1 | ✅ |
| Caution text on caution background | 5.88:1 | ✅ |
| High-risk text on high-risk background | 7.27:1 | ✅ |
| Muted text on cream | 5.12:1 | ✅ |
| Clay on bark | 4.83:1 | ✅ (large/UI) |
| Clay-deep on clay-soft | 4.92:1 | ✅ |
| Cream on olive | 7.32:1 | ✅ |

The **band is never colour-only**. Every score appears with:

- the word **Safe / Caution / High risk**,
- an icon (shield-check / triangle / shield-alert),
- the numeric score,

so the page survives colour blindness, greyscale printing and screenshots.

### 3.3 What we avoided

- **A generic fintech blue.** It would signal “bank”, not “Pakistani property”.
- **Zameen green.** The product reads Zameen but must not look like Zameen — otherwise the
  buyer cannot tell whether they are on the marketplace or the trust layer.
- **Traffic-light saturation.** Pure red/green creates alarm and stigmas honest sellers.
- **Purple gradients / glassmorphism.** Trendy, but it weakens the documentary feel of a report.
- **All-beige minimalism.** Without a strong olive and a clay accent, the report stops feeling
  trustworthy and starts feeling like a lifestyle blog.

---

## 4. Typography

- **Fraunces** (display, optical size 9–144) for headlines, prices and scores.
  It has the authority of a newspaper and a softness that keeps the safety message human.
  The italic is used for the emotional phrase (“before you *pay*”, “actually *read*”).
- **Manrope** for UI. Tall x-height, open counters and tabular numerals make dense filters,
  evidence chips and prices legible at 10–14 px.
- Prices are set in the display face because price is the first thing a buyer scans.
- Small labels use uppercase, 0.14–0.2 em tracking, and 10–11 px — a report-style rhythm.

---

## 5. Layout language

- **Asymmetric hero.** Copy on the left, a tall editorial photo with floating evidence cards
  on the right. The floating cards (photo reuse, price vs. market) preview the product's value
  before the user searches.
- **Cards as documents.** 28 px radius, warm border, soft shadow, image on top, price in the
  serif, then a single “why” strip. The trust badge is on the image, not buried in metadata.
- **One dark surface per page.** The trust report is the only dark block. It draws the eye
  exactly where the decision happens and makes the evidence feel like a stamped report.
- **Filters as a quiet rail.** The filter panel is cream on paper, 268 px wide, with pill
  selections. It never competes with the listings.
- **Sticky sidebars** on listing detail keep the seller and safety checklist in view while
  the buyer reads the long report.
- **Editorial numbers.** Stats are large serif numbers with tiny uppercase labels, not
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

- Skip-to-content link, visible focus ring (`3px` clay at 75% opacity), keyboard-operable modal
  and gallery (arrow keys / Escape).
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
--shadow-soft: 0 1px 2px rgba(42,46,34,.05), 0 10px 30px -18px rgba(42,46,34,.2);
--shadow-card: 0 2px 4px rgba(42,46,34,.04), 0 20px 45px -28px rgba(42,46,34,.3);
--shadow-lift: 0 4px 8px rgba(42,46,34,.05), 0 30px 60px -30px rgba(42,46,34,.38);
```

The goal is a product that looks like it belongs in a design portfolio, but still feels
credible to a buyer standing on a site in Islamabad with a phone in one hand.

---

## 9. Theme history

| Version | Name | Status |
|---|---|---|
| v1 | Forest + saffron gold | Saved on `theme/forest-v1` and in `docs/themes/forest-v1/` |
| v2 | Olive + oatmeal + clay | **Current** |

To return to v1:

```bash
git checkout theme/forest-v1
# or copy the two files from docs/themes/forest-v1/
```
