# __DISPLAY__

An Orky module made with `orky module create`.

```bash
npm install
npm test
orky module dev .     # registers this folder, rebuilds on change, reloads it in Orky
```

- `src/server.ts` runs inside Orky's server: routes, actions, jobs and events, through the `ctx` Orky passes in.
- `src/view.tsx` is the page in Orky's sidebar. Orky's UnoCSS does not see this bundle, so style with inline
  `style` and the theme tokens (`var(--card)`, `var(--ink-2)`…) plus `@forge-dev/ui` components.
- Declare in `forge-module.json` every permission the server half needs (`network`, `fs:read`, `fs:write`, `shell`, `pty`).
  Orky refuses calls outside them.
- `npm run build`, then `orky module install .` (or `npm publish` and `orky module install <name>`).
