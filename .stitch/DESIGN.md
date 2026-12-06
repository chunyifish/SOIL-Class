# SOIL Class Design System

## Visual Identity & Atmosphere
**SOIL Class** is an organic minimalist interactive presentation & classroom response application under the **SOIL** brand. Inspired by the SOIL brand mark (deep forest green serif typography with fresh sprout leaves and organic earth roots on a clean ivory canvas), the UI prioritizes serene whitespace, effortless readability on classroom projectors, hairline borders, and calm botanical accents. Zero visual noise, zero neon glow, zero dark heavy chrome.

## Color System
- **Primary Brand (Forest Green)**: `#0E6135` (Hover `#0A4A28`) — Primary CTAs, active indicators, QR foreground, primary progress bars.
- **Secondary Accent (Sprout Leaf Green)**: `#7CB33B` (Soft Surface `#EEF6E3`, Border `#CDE3B2`) — Live status dots, correct answer highlights, subtle badges.
- **Earth Neutral Text (Root Brown)**:
  - Primary Ink: `#2E1F14`
  - Secondary Text: `#6E6258`
  - Muted Caption: `#9B8E83`
- **Surfaces**:
  - Canvas Background (Warm Ivory Paper): `#FAF9F5`
  - Elevated Card Surface (Pure White): `#FFFFFF`
  - Subtle Tinted Container: `#F3F1EA`
  - Hairline Border: `#E6E3D8`

## Typography
- **Headlines**: Clean modern serif/editorial accent paired with `Noto Sans TC` / `Inter` (`font-weight: 600`, tight tracking).
- **Body & Controls**: `Noto Sans TC` / `Inter`, crisp legibility at 14px–16px on desktop and mobile.
- **Numeric & Room Codes**: Monospace (`JetBrains Mono` / system mono) with generous letter-spacing for 4-digit classroom join codes and countdown timers.

## Shape & Elevation
- **Cards & Modals**: Rounded `16px–24px` (`ROUND_TWELVE`), `1px solid #E6E3D8` hairline borders, soft diffused shadow only on floating overlay elements.
- **Buttons & Pills**: Full pill radius (`9999px`) for primary actions, tabs, and floating toolbar controls.
- **Overlay Surface**: Frosted translucent ivory-white glass (`rgba(255, 255, 255, 0.94)` + `backdrop-filter: blur(16px)`) so floating widgets stay crisp and unobtrusive above PowerPoint slides.
