# The Pattern's Place: style guide

Read this before adding or changing anything visual. If something you need isn't here, add it here first, then build it.

## Principles
1. **One of each.** One pink, one tag style, one button style, one card style. Don't introduce a near-variant.
2. **Flat and calm.** No tilt or rotation, no dashed "stitched" borders, no heavy shadows, no bouncing.
3. **Match what's already there.** Before styling something new, find the closest existing piece (product card, shop card, feedback bubble) and copy it.

## Color
| Token | Value | Use for |
|---|---|---|
| `brand` | `#FC9CAA` | Large pink **fills** only: the feedback bubble and the profile nudge (big text, white). |
| `brand-glass` | pink at 70% | See-through pink for things that float over the page (feedback bubble, profile nudge), so they feel less intrusive. |
| `brand-hover` | `#FA8396` | Hover or pressed state of a pink fill. |
| `brand-ink` | `#E11D48` | Pink **text**, links and icons on white (4.7:1, readable). |
| `brand-soft` | `#FFF1F2` | Pale pink background behind a section or soft tag. |
| `brand-line` | `#FECDD3` | Pink borders. |
| `brand-deep` | `#9F1239` | Dark pink text on a `brand-soft` background. |

- Use the tokens (`bg-brand`, `text-brand-ink`, …), never raw `rose-*` shades or hex values. `#E8A598` (salmon) and `rose-300/400/500` fills are **retired**.
- **Black is the main action color** (primary buttons). Pink is for brand moments and highlights, not every button.
- Other colors are for meaning only:
  - **amber:** Founding Designer
  - **emerald:** success, "Sewn sample"
  - **red:** errors and destructive actions
  - **difficulty colors:** difficulty tags only
- Allowed gradients:
  - the hero headline text (`rose-400 → rose-300 → rose-500`);
  - avatar placeholder circles (`rose-300 → rose-500`);
  - soft background glows and the welcome banner tint.
  Nothing else.
- **Errors are red** (`text-red-600`, `border-red-500`, `bg-red-50`), never pink.
- Dark mode keeps its `rose-950`-family tints. The tokens above are for light mode.

## Tags and badges
- Use `<Pill>` (`components/ui/pill.tsx`):
  - `rounded-full`, small text, **no tilt, no dashes, no uppercase tracking**;
  - variants: `brand`, `soft`, `neutral`, `success`, `founding`.
  - **Pink tags and badges are soft:** `bg-brand-soft text-brand-deep border-brand-line` (readable, 5.8:1+). Never small white text on `bg-brand` (2:1, too hard to read).
- An icon in a pill: 12–14px lucide icon, same color as the text.
- Status strips on cards ("Draft", "Hidden by admin") stay as full-width strips along the bottom of the photo.

## Buttons
- **Primary:** `<Button>` (black).
- **Secondary:** `<Button variant="outline">`.
- **Destructive:** `variant="destructive"`.
- Icons are 16px, left of the label. One primary button per area.

## Cards and layout
- **Cards:** `<Card>` (rounded-xl, light border). Inset previews inside a card use `rounded-xl border bg-muted/30`.
- **Spacing:** `p-5`/`p-6` in cards, `space-y-6` between sections.
- **Dashboard and settings pages:** `max-w-4xl`. **Shopping pages:** `max-w-6xl`/`7xl`.

## Type
- **Font:** Geist.
- **Page titles:** `text-3xl font-bold`.
- **Section titles:** `text-lg font-semibold`.
- **Body:** `text-sm`/`text-base`. Secondary text: `text-muted-foreground`.

## Icons and emoji
- Icons come from **lucide-react** only. Size 16px inline, 20px in headers. Pink icons use `text-brand-ink`.
- **Emoji sparingly.** Only where Alex has picked a specific one (currently 🫶🏽 at the end of the Founding Designer thank-you). Don't add others; use a lucide icon instead.

## Motion
- Subtle fades and the existing homepage tilt cards only. Nothing that moves on its own in app pages.
- Never auto-scroll or lock the page's scrolling.

## Emails
- Personal-note style: small logo, plain text, plain links (see `lib/seller-update-email.ts`).
- Emails use the same colors via `lib/brand-colors.ts` (`BRAND.fill`, `BRAND.ink`, …).
