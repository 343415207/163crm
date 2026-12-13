# Design System

## Stack
- framework: Next.js 15 + React 19
- styling: Ant Design theme tokens plus CSS custom properties
- components: Ant Design v5 and local UI helpers
- animation: CSS transitions
- icons: @ant-design/icons

## Tokens
- brand: cinnabar red, currently `#A93226`
- bg-base: warm paper, currently `#F5F0E4`
- text-primary: warm ink, currently `#3B3630`
- radius: 6px
- shadow: layered warm shadows

## Decisions
- 2026-12-13 — audit: the current visual language is Chinese ink-and-paper themed, with cinnabar and gold accents. The next polish pass should prioritize a quieter operational surface and consolidate all colors into shared tokens.
- 2026-12-13 — owner review: keep the warm ink-and-paper palette (rejected the audit's cold-neutral palette to preserve the MHXY brand identity), adopt the audit's craft items only — single-source tokens (`lib/ui/tokens.ts`), no hover lift on non-interactive cards, AA-contrast tertiary text, `prefers-reduced-motion`, shared PageHeader/FilterBar/StatCard/EmptyState, mobile drawer navigation below 768px, simplified login hero, and display font (LXGW WenKai) restricted to brand moments (sidebar logo, login, workbench title).
- 2026-12-13 — sidebar rework: the deep-ink sidebar (#26221D) caused a simultaneous-contrast effect (made the cream content area look yellower/older) plus a hard 13%→93% lightness jump that let navigation outweigh content. Sidebar is now paper-one-shade-deeper (#F0E9D9) with a hairline separator; selection state is cinnabar; the deep ink token stays for accents only.

## Components
- ConsoleShell: persistent navigation and user menu
- Workbench stat cards, lead list, product ledger
- Login hero and form

## Non-Goals
- No change to business data or API contracts during visual polish.
- No decorative illustration system beyond the existing login hero.
