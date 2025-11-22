# ZKEncrypt AI Dashboard - Design Guidelines

## Design Approach
**Cyberpunk Web3 Aesthetic** - This is a production-grade blockchain dashboard requiring a dark-first, terminal-inspired interface with sharp, technical precision. Drawing inspiration from modern crypto platforms like Phantom, MetaMask, and Solana Explorer, combined with cyberpunk visual language.

---

## Color System (STRICT - Use ONLY These)

**Primary Palette:**
- Neon Green: `#D2FD84` (HSL: 81 97% 76%) - CTAs, highlights, active states, success indicators
- Background Black: `#000000` - Main background, card backgrounds
- White: `#FFFFFF` - Primary text, headings
- White 60%: `rgba(255,255,255,0.6)` - Secondary text, descriptions, labels
- Primary 20%: `rgba(210,253,132,0.2)` - Subtle backgrounds, borders, hover states, glassmorphism
- Primary 10%: `rgba(210,253,132,0.1)` - Card backgrounds, dividers, subtle separators

**Usage Rules:**
- Always white text on black backgrounds
- Neon green for interactive elements, badges, and emphasis
- Never use colors outside this palette
- Maintain high contrast (WCAG AAA compliance)

---

## Typography System

**Orbitron** (Google Fonts) - Headings, logos, accent text, technical labels:
- Black 900: Hero text, main logo, page headers
- Bold 700: Section titles, important CTAs
- Medium 500: Subsection headings, card titles
- Regular 400: Small headings, navigation items

**Share Tech Mono** (Google Fonts) - Body text, code, technical content:
- Regular 400: All body text, tables, forms, code blocks, addresses, hashes, timestamps

**Hierarchy Example:**
- H1 (Hero): Orbitron Black 900, 3.5rem (56px)
- H2 (Page): Orbitron Bold 700, 2.5rem (40px)
- H3 (Section): Orbitron Medium 500, 1.75rem (28px)
- H4 (Card): Orbitron Regular 400, 1.25rem (20px)
- Body: Share Tech Mono Regular 400, 1rem (16px)
- Small/Caption: Share Tech Mono Regular 400, 0.875rem (14px)

---

## Layout & Spacing

**Tailwind Spacing Primitives:**
- Micro spacing: `p-2, m-2, gap-2` (8px) - tight element spacing
- Standard spacing: `p-4, m-4, gap-4` (16px) - default component padding
- Section spacing: `p-8, m-8, gap-8` (32px) - between major sections
- Page spacing: `py-12, py-16, py-20` - vertical rhythm for dashboard sections

**Container System:**
- Max width: `max-w-7xl` (1280px) for main content
- Full width: `w-full` for headers, sidebars
- Card max: `max-w-2xl` (672px) for forms, modals

---

## Component Design Principles

**Glassmorphism Cards:**
- Background: `bg-black` with `border border-[rgba(210,253,132,0.2)]`
- Backdrop blur: `backdrop-blur-sm` on overlays
- Subtle shadow: `shadow-lg shadow-[rgba(210,253,132,0.1)]`
- Rounded corners: `rounded-lg` (8px) for consistency

**Buttons:**
- Primary: Neon green background, black text, bold Orbitron font
- Secondary: Black background, neon green border, white text
- Ghost: Transparent with white text, neon green hover
- All buttons: `rounded-md` with `transition-all duration-200`

**Badges & Status Indicators:**
- Verified: Green background with checkmark icon
- Pending: Yellow/amber with spinner icon
- Failed: Red with X icon
- Chain badges: Color-coded (SOL: purple, STRK: blue, ZEC: orange) with 20% opacity backgrounds

**Form Inputs:**
- Dark background with subtle neon green border
- Share Tech Mono font for input text
- Floating labels or left-aligned labels in white 60%
- Focus state: brighter neon green border with glow effect

**Data Display:**
- Monospace font for addresses, hashes, amounts
- Truncation pattern: `did:zk:ab7h...x6k` (first 4 + last 4 characters)
- Copy button: small icon button with neon green on hover
- Explorer links: external link icon in neon green

---

## Dashboard Layout Structure

**Sidebar Navigation (Left):**
- Fixed width: 280px on desktop
- Logo at top (Orbitron Black, neon green accent)
- Navigation items with icons (Lucide React)
- Active state: neon green background with 10% opacity
- Collapsible on mobile (hamburger menu)

**Main Content Area:**
- Full height with scroll
- Header bar: breadcrumbs, wallet selector, user menu
- Grid layouts: `grid-cols-1 md:grid-cols-2 lg:grid-cols-3` for cards
- Spacing between sections: `space-y-8`

**Cards & Panels:**
- Wallet cards: Chain icon, address (truncated), balance, last activity
- Transfer mode cards: Icon, title, description, privacy stars (1-5), cost comparison, "Select" button
- Proof cards: Hash, type badge, status indicator, timestamp, action buttons

---

## Animations (Minimal, Strategic)

**Subtle Transitions:**
- Button hover: `scale-105` with neon green glow
- Card hover: subtle lift with `shadow-xl` in neon green
- Status changes: fade in/out for badges
- Loading states: pulse animation on skeletons

**NO heavy animations** - keep interface responsive and professional

---

## Visual Patterns

**Terminal-Inspired Elements:**
- Code blocks with Share Tech Mono
- Blinking cursor for active inputs
- Monospace tables for transaction history
- ASCII-style dividers: `━━━━━━━━━━`

**Blockchain Visual Language:**
- Chain logos prominently displayed
- Address/hash display with copy functionality
- Transaction status with real-time updates
- Explorer link icons (external link)

**Data Visualization:**
- Balance charts: Line charts with neon green stroke
- Portfolio pie charts: neon green segments with black backgrounds
- Activity timelines: vertical with neon green connector lines

---

## Images

**No Hero Images** - This is a functional dashboard, not a marketing site. Focus on data visualization and UI components.

**Chain Icons:** Use official blockchain logos (Solana, Starknet, Zcash) at 24px-32px size

**Wallet Type Icons:** OpenZeppelin, ArgentX logos for Starknet account types

**Empty States:** Simple illustrations in neon green line art style (no complex graphics)