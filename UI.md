# UI Design System

Permanent design language and token specification for this project, based on measured interface values.

> **Usage Note:** Apply these color roles, typography scale, spacing scale, and component specs consistently across all screens—including loading, empty, and error states. Do not copy Mito Health's logo, imagery, or wording.

---

## 1. Design Principles (At a Glance)

- **Look & Feel:** Warm light surface (`#F6F5F2`), high-contrast neutral primary actions (`#242321`) with no color accent, and crisp `1px` `#D8D7D2` borders.
- **Depth:** Flat, shadowless surfaces (`box-shadow: none`); hierarchy is achieved through surface contrast (`#F6F5F2` vs `#F0EFEC`) and `1px` borders.
- **Typography:** `SeasonMix` for headings (`400` weight); `AktivGrotesk` for body (`400`) and interactive labels (`500`).
- **Spacing:** `8px` base grid (`4, 6, 8, 12, 16, 24, 48, 80`).
- **Layout:** `108px` sticky top bar; sparse density (~12 interactive controls per screen).

---

## 2. Colors

### Semantic Palette

| Role | Hex | Usage |
| --- | --- | --- |
| **Background** | `#F6F5F2` | Page canvas behind all content |
| **Surface** | `#F0EFEC` | Cards, panels, table rows |
| **Text** | `#242321` | Primary text and headings |
| **Muted text** | `#3E3D39` | Captions, labels, helper text |
| **Accent** | `#242321` | Primary buttons (neutral, not a color accent) |
| **On accent** | `#FFFFFF` | Text/icons on primary actions |
| **Border** | `#D8D7D2` | Dividers, outlines, input and secondary button borders |

**Additional observed neutrals/tones:** `#415235`, `#5C5B57`

### CSS Custom Properties

```css
:root {
  --color-background: #F6F5F2;
  --color-surface: #F0EFEC;
  --color-text: #242321;
  --color-muted-text: #3E3D39;
  --color-accent: #242321;
  --color-on-accent: #FFFFFF;
  --color-border: #D8D7D2;

  /* Secondary observed tones */
  --color-olive-muted: #415235;
  --color-text-secondary: #5C5B57;

  /* Shape & borders */
  --radius-card: 8px;
  --radius-lg: 12px;
  --border-default: 1px solid #D8D7D2;

  /* Layout */
  --topbar-height: 108px;
  --icon-size: 16px;
}
```

---

## 3. Typography

### Type Roles

| Role | Font Family | Size | Line Height | Weight | Case |
| --- | --- | --- | --- | --- | --- |
| **Heading 1** | `SeasonMix` | `48px` | `52.8px` | `400` | As written |
| **Heading 2** | `SeasonMix` | `42px` | `46.2px` | `400` | As written |
| **Heading 3** | `SeasonMix` | `30px` | `36px` | `400` | As written |
| **Body** | `AktivGrotesk` | `14px` | `20px` | `400` | As written |
| **Button** | `AktivGrotesk` | `14px` | `20px` | `500` | As written |

### Type Scale Distribution

Measured `size/weight` pairs and their share of on-screen text:
- `42/400` (3%)
- `18/500` (1%) · `18/400` (6%)
- `16/500` (9%) · `16/400` (13%)
- `14/500` (8%) · `14/400` (37%)
- `12/400` (18%)

---

## 4. Shape, Borders & Spacing

- **Corner Radius Scale:** `0px` (square), `8px` (cards), `12px` — use **one consistent corner radius per component type**.
- **Borders:** `1px solid #D8D7D2`
- **Shadows:** `none` (use borders and `#F0EFEC` surface shifts for separation)
- **Spacing Scale (`8px` base):** `4px`, `6px`, `8px`, `12px`, `16px`, `24px`, `48px`, `80px`

---

## 5. Layout

- **Top Bar:** `108px` height, `position: sticky` (remains visible on scroll).
- **Icons:** `16px × 16px`
- **Density:** Sparse (~12 interactive controls per screen). Avoid crowding cards or toolbars.

---

## 6. Component Specifications

### Primary Button
- **Background:** `#242321`
- **Text:** `#FFFFFF`, `14px` (`20px` line-height), weight `500`
- **Height:** `32px`
- **Horizontal Padding:** `14px`
- **Border / Shadow:** None

### Secondary Button
- **Background:** `transparent`
- **Text:** `#242321`, `14px` (`20px` line-height), weight `500`
- **Height:** `38px`
- **Horizontal Padding:** `16px`
- **Border:** `1px solid #D8D7D2`

### Text Input
- **Background:** `transparent`
- **Text:** `#242321`, `14px`
- **Height:** `38px`
- **Horizontal Padding:** `44px` (accommodates leading/trailing icon or action affordance)
- **Border:** `1px solid #D8D7D2`

### Card / Panel
- **Background:** `#F0EFEC`
- **Corner Radius:** `8px`
- **Shadow:** `none`

### System States (Loading, Empty, Error)
Design all loading, empty, and error states using the same tokens:
- Use `#F0EFEC` surfaces with `8px` radius and `1px solid #D8D7D2` borders.
- Keep copy in `AktivGrotesk` `14px/20px` (`#242321` primary, `#3E3D39` secondary).
- Avoid introducing unmeasured bright accent colors unless explicitly required by a future status token extension.

---

## 7. Reference Patterns & Screens

Captured layout patterns for structural reference only:

1. **Stay ahead of your health** (Navigation, Hero, Testimonials) — [screenshot](https://media.uizze.com/web-captures/athena-v2-c9418965/20261206T114259320Z/image-384e3fd602783a2feecf5156.webp)
2. **Every test at our cost** (Navigation, Catalog cards) — [screenshot](https://media.uizze.com/web-captures/athena-v2-c9418965/20261206T114259320Z/image-0184c997ebdd7c45d5dede54.webp)
3. **Low costs. Honest pricing. Never more than you need.** (Navigation, Pricing comparison) — [screenshot](https://media.uizze.com/web-captures/athena-v2-c9418965/20261206T114259320Z/image-a6f06e4ded2af4445d8a7b69.webp)
4. **Browse by concern** (Navigation, Concern-based catalog) — [screenshot](https://media.uizze.com/web-captures/athena-v2-c9418965/20261206T114259320Z/image-d006e596248d6c562ae59850.webp)
5. **Clinician curated panels** (Navigation, Curated merchandising) — [screenshot](https://media.uizze.com/web-captures/athena-v2-c9418965/20261206T114259320Z/image-e1c4de35a6ebccdca29988aa.webp)
6. **Navigation / Membership Tiers** (Navigation) — [screenshot](https://media.uizze.com/web-captures/athena-v2-c9418965/20261206T114259320Z/image-f59ac14bab2b121b3c149bf5.webp)
7. **How it works** (Navigation, Step-by-step flow) — [screenshot](https://media.uizze.com/web-captures/athena-v2-c9418965/20261206T114259320Z/image-7b47676be3c71086dbd30211.webp)
8. **Find a testing location near you** (Navigation, Location search & membership) — [screenshot](https://media.uizze.com/web-captures/athena-v2-c9418965/20261206T114259320Z/image-331172f84f964c3759f3bd46.webp)

### Source Metadata
- **Reference Site:** https://mitohealth.com/ (captured `2026-12-06T11:42:59.320Z`)
- **Uizze Pack:** https://uizze.com/packs/c9418965-7c87-4ce9-9254-b8eca64bdefe
- **Library Index JSON:** https://media.uizze.com/web-captures/athena-v2-c9418965/20261206T114259320Z/library-index-d772d46a7943ec5bb948.json
- **CSS/Layout Bundle JSON:** https://media.uizze.com/web-captures/athena-v2-c9418965/20261206T114259320Z/bundle-76640343e36b780f1cbd.json
