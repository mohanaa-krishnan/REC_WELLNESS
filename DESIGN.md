# REC Student Wellness — Design System (`DESIGN.md`)

Unified **Operate-mode** institutional UI system shared across the Next.js Admin Portal (**Super Admin** / **HOD**) and Expo Mobile & Web App (**Student / Mentee**, **Faculty Mentor**, **Counsellor**).

---

## 1. Visual Direction & Physical Scene

- **Usage scene:** Campus daylight in classrooms, corridors, and department offices (8:00 AM – 5:00 PM IST) on mobile phones and office desktops.
- **Mode:** **Operate** — scanability, role clarity, tabular precision, and tactile matte structure over visual noise.
- **Brand anchor:** Sampled directly from the **Rajalakshmi Engineering College (REC)** official emblem — **REC Royal Purple (`#681C98`)** paired with **REC Torch Gold (`#EAB938`)**.
- **Surface language:** Warm linen canvas (`#F5F2EA`), flat matte ivory bento panels (`#FCFBF8`, `20–22px` radii, crisp `1px` warm stone borders), high-contrast obsidian floating rail (`#16151A`) on desktop web, and opaque matte pastel summary tiles. **Zero glassmorphism (`backdrop-filter` / blur), zero gradients, zero neon glows.**

---

## 2. Color Tokens

| Role | Hex | CSS Variable (`admin-web`) | Mobile Token (`apps/mobile/src/theme.ts`) |
|---|---|---|---|
| Canvas ground (Warm Linen) | `#F5F2EA` | `--background: 43 29% 94%` | `palette.bg` |
| Bento panel surface (Matte Ivory) | `#FCFBF8` | `--card: 45 43% 99%` | `palette.surface` |
| Recessed neutral (chips, table heads) | `#EFECE4` | `--secondary: 42 25% 91%` | `palette.surfaceSubtle` |
| Floating desktop rail (Obsidian) | `#16151A` | `--rail-bg: #16151A` | `palette.obsidian` |
| Hairline border | `#E6E1D6` | `--border: 41 21% 87%` | `palette.border` |
| Input border | `#D3CCB9` | `--input: 41 18% 80%` | `palette.borderStrong` |
| Primary ink | `#18171C` | `--foreground: 252 10% 10%` | `palette.ink` |
| Secondary ink | `#5C5866` | `--muted-foreground: 257 8% 37%` | `palette.inkSecondary` |
| REC Primary Purple | `#681C98` | `--primary: 277 69% 35%` | `palette.primary` |
| REC Primary Hover | `#521579` | `--rec-purple-hover: #521579` | `palette.primaryHover` |
| REC Soft Lavender | `#EFE6F8` | `--accent: 274 56% 94%` | `palette.primarySoft` |
| REC Torch Gold | `#EAB938` | `--rec-gold: #EAB938` | `palette.gold` |

### Matte Pastel KPI Summary Tiles (Opaque Flat Fills)
- **Lavender** (`Meeting Completion`, `Completed`, `Active Mentees`): `#EAE0F7` fill, `#D7C4EF` border, `#2B1042` ink
- **Sage** (`Attendance Rate`, `Attended`): `#DCEEE2` fill, `#B8DEC4` border, `#123A22` ink
- **Torch Sand** (`Sessions Completed`, `Pending`): `#F5E6C4` fill, `#E6CE97` border, `#422C05` ink
- **Blush Coral** (`Pending Reschedules`, `Attention`): `#F6DDD8` fill, `#E8BCB3` border, `#591610` ink
- **Powder Blue** (`Missing Remarks`): `#DDE8F6` fill, `#C0D4EE` border, `#152C4A` ink

### Semantic Status Pills (Full Bordered, High Contrast)
- **Success** (`ATTENDED`, `AVAILABLE`, `APPROVED`, `ACTIVE`, `COMPLETED`): `#14472A` ink on `#DCEEE2` (`#B8DEC4` border)
- **Warning** (`PENDING`, `RESCHEDULED`, `ON_DUTY`, `IN_PROGRESS`): `#664506` ink on `#F5E6C4` (`#E6CE97` border)
- **Danger** (`ABSENT`, `UNAVAILABLE`, `REJECTED`, `CANCELLED`, `SUSPENDED`): `#7A1E15` ink on `#F6DDD8` (`#E8BCB3` border)
- **Info** (`ONLINE`, `LEAVE`, `SCHEDULED`, `SUPER_ADMIN`, `COUNSELLOR`): `#4B1370` ink on `#EFE6F8` (`#D7C4EF` border)
- **Neutral** (`INVITED`, `IN_PERSON`, `INACTIVE`, `Ended`): `#45414F` ink on `#EFECE4` (`#DDD7CA` border)

---

## 3. Typography & Layout Rules

- **Web & Expo Web font:** `Inter` (`--font-inter`) with `tabular-nums` on counts, dates, roll numbers, and table metrics.
- **Admin shell:** Full-height flush obsidian left rail (`#16151A`, edge-to-edge, no floating margins) collapsing into a flush slide-over drawer below `lg`, paired with a full-width top header bar and an edge-to-edge workspace (`w-full`, full length and breadth, zero floating boxes or `max-w-*` containment) structured with `1px` architectural hairlines and full-bleed matte KPI bands.
- **Mobile / Expo Web layout:** Warm linen canvas (`PageScroll`) that stays full-bleed on phones and expands into a responsive 2-column bento (`maxWidth: 1040`) on wide desktop web screens.
- **Hard guardrails:**
  - Zero glassmorphism (`backdrop-blur`, translucent glass cards, or blurred overlays).
  - Zero gradient text, glowing halos, or nested cards inside cards.
  - No eyebrows/kickers above headings.
  - Keep `AvailabilityStatus` and `AttendanceStatus` visually distinct on every screen.
  - Format all UTC timestamps in IST (`Asia/Kolkata`).
  - Use `lucide-react` (web) and `MaterialCommunityIcons` (mobile) consistently.
