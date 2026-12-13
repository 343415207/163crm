## UI Audit Report — 2026-12-13

### Score: 6.6 / 10

| Category | Score | Notes |
|---|---:|---|
| Visual Hierarchy | 7/10 | Workbench hierarchy is clear, but the gold top rule appears on every stat card and competes with the page title. |
| Typography | 6/10 | LXGW WenKai gives the brand personality, but using it for operational headings makes the interface feel editorial and less precise. Inline letter spacing is overused. |
| Depth & Layering | 7/10 | Cards have restrained shadows, but the paper texture, warm borders, and gold rules create too many simultaneous surface cues. |
| Interactive States | 6/10 | Navigation and card hover states exist. Form focus, table row focus, disabled states, and image actions need a shared visible treatment. |
| Responsiveness | 6/10 | The console has a fixed 208px sidebar and no mobile navigation strategy. Login collapses cleanly, but the working UI still needs a compact navigation pattern. |
| Accessibility | 7/10 | Semantic Ant Design controls and labels are present. Muted text and the gold accent should be checked against contrast targets. |
| Motion | 7/10 | Motion is restrained. The card lift is acceptable, but it should be reserved for clickable surfaces rather than informational cards. |

### Top 3 improvements

1. **Reduce palette competition**

   Current surfaces combine `--paper`, `--paper-card`, `--night`, cinnabar, gold, and several hardcoded status colors. Keep three neutral surfaces, one brand accent, and semantic status colors. Use gold only for a small brand detail or monetary emphasis.

   ```css
   :root {
     --surface-0: #f7f8fa;
     --surface-1: #ffffff;
     --surface-2: #f1f3f5;
     --text-1: #1f2933;
     --text-2: #66717f;
     --border: #e3e7ec;
     --brand: #9f2f27;
     --brand-hover: #84251f;
   }
   ```

2. **Separate brand typography from work typography**

   Keep LXGW WenKai for the logo and one or two login brand moments. Use a neutral sans-serif for page titles, table text, filters, and form controls. This makes dense CRM screens easier to scan and gives the logo more distinction.

   ```css
   body { font-family: Inter, "PingFang SC", "Microsoft YaHei", sans-serif; }
   .font-display { font-family: "LXGW WenKai", "Kaiti SC", serif; }
   ```

3. **Make the shell feel like an operations console**

   Replace the full-height dark decorative sidebar with a quieter graphite navigation surface, a compact brand lockup, a visible section title in the header, and a responsive drawer below `768px`. The sidebar should establish orientation, while the main content should carry the hierarchy.

   ```css
   .console-header {
     background: var(--surface-1);
     border-bottom: 1px solid var(--border);
   }
   .side-menu .ant-menu-item-selected {
     background: rgba(159, 47, 39, 0.12);
     color: var(--brand);
   }
   ```

### Specific findings

- `app/globals.css`, `lib/theme.ts`, `console-shell.tsx`, and `workbench/page.tsx` duplicate color literals. The theme cannot reliably control the UI while components still use values such as `#FFFDF8`, `#3B3630`, and `#F0EADC` inline.
- `premium-card` applies a gold top border and hover lift to informational statistic cards. Reserve the lift for links and actions. Use a quieter 1px border for passive metrics.
- `--font-display` is applied to the console title and login brand. Keep it on the brand only, and use a sans-serif for operational headings.
- The login hero has a strong visual identity, but its mountains, gold sun, paper texture, seal, and warm form panel all compete. Simplify to one hero motif and one accent treatment.
- Status colors should be semantic and tokenized. The workbench currently supplies per-card hex values directly in `STAT_DEFS`.
- Add a shared `PageHeader`, `FilterBar`, `StatCard`, and `EmptyState` pattern so each module inherits the same spacing, title, and empty/loading behavior.
- Add `prefers-reduced-motion` around hover transforms and transitions.
