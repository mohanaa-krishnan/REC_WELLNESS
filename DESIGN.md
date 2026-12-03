# REC Student Wellness — Design System (`DESIGN.md`)

Unified **Operate-mode** institutional UI system shared across the Next.js Admin Portal (**Super Admin** / **HOD**) and Expo Mobile & Web App (**Student / Mentee**, **Faculty Mentor**, **Counsellor**).

---

## 1. Visual Direction & Physical Scene

- **Usage scene:** Campus daylight in classrooms, corridors, and department offices (8:00 AM – 5:00 PM IST) on mobile phones and office desktops.
- **Mode:** **Operate** — scanability, role clarity, tabular precision, and restraint over visual noise.
- **Color strategy:** **Restrained** — warm alabaster canvas, crisp white elevated surfaces, warm neutral secondary chrome, and one institutional accent (**Deep Academic Teal**).

---

## 2. Color Tokens

| Role | Hex | CSS Variable (`admin-web`) | Mobile Token (`apps/mobile/src/theme.ts`) |
|---|---|---|---|
| Canvas ground | `#F8F7F4` | `--background: 40 20% 97%` | `palette.bg` |
| Elevated surface | `#FFFFFF` | `--card: 0 0% 100%` | `palette.surface` |
| Secondary neutral (sidebar, headers) | `#F2EFE9` | `--secondary: 39 20% 93%` | `palette.surfaceSubtle` |
| Hairline border | `#E5E1D8` | `--border: 38 16% 88%` | `palette.border` |
| Input border | `#D4CFC3` | `--input: 38 14% 82%` | `palette.borderStrong` |
| Primary ink | `#171A1F` | `--foreground: 220 15% 11%` | `palette.ink` |
| Secondary ink | `#5A606B` | `--muted-foreground: 220 9% 40%` | `palette.inkSecondary` |
| Institutional accent | `#0F5C5B` | `--primary: 179 72% 21%` | `palette.primary` |
| Accent soft tint | `#E8F3F2` | `--accent: 178 38% 93%` | `palette.primarySoft` |

### Semantic Status Pills (Full Bordered, High Contrast)
- **Success** (`ATTENDED`, `AVAILABLE`, `APPROVED`, `ACTIVE`, `COMPLETED`): `#166534` ink on `#ECFDF3` (`#BBF7D0` border)
- **Warning** (`PENDING`, `RESCHEDULED`, `ON_DUTY`, `IN_PROGRESS`): `#92400E` ink on `#FFFBEB` (`#FDE68A` border)
- **Danger** (`ABSENT`, `UNAVAILABLE`, `REJECTED`, `CANCELLED`, `SUSPENDED`): `#991B1B` ink on `#FEF2F2` (`#FECACA` border)
- **Info** (`ONLINE`, `LEAVE`, `SCHEDULED`, `SUPER_ADMIN`, `COUNSELLOR`): `#1E40AF` ink on `#EFF6FF` (`#BFDBFE` border)
- **Neutral** (`INVITED`, `IN_PERSON`, `INACTIVE`, `Ended`): `#475569` ink on `#F3F4F6` (`#E2E8F0` border)

---

## 3. Typography & Layout Rules

- **Web font:** `Inter` via `next/font/google` (`--font-inter`) with `tabular-nums` on counts, dates, roll numbers, and table metrics.
- **Mobile layout:** Warm alabaster canvas (`PageScroll`) that is full-bleed on phones and centered at `maxWidth: 680px` on wide desktop web previews.
- **Admin layout:** Responsive sidebar (`bg-secondary/55`) that collapses into a mobile slide-over drawer below `lg`, sticky top bar with role & department scope indicator, `max-w-6xl` content width.
- **Consistency guardrails:**
  - Never nest cards inside cards.
  - Use skeleton loading blocks instead of centered spinners.
  - Keep `AvailabilityStatus` and `AttendanceStatus` visually distinct on every screen.
  - Format all UTC timestamps in IST (`Asia/Kolkata`).
  - Use `lucide-react` (web) and `MaterialCommunityIcons` (mobile) rather than raw Unicode arrows or emojis.
