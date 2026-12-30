# Contributing

## Setup
You need Node.js 24.

```bash
npm ci
npm run dev
```

Then open http://localhost:3000.

## Workflow
1. Branch off the latest `main`, named by type, such as `feat/event-list` or `fix/price-rounding`.
2. Write the tests first, then the code.
3. Run `npm run lint`, `npm run typecheck` and `npm test`.
4. For browser tests, run `npm run build` and then `npm run test:e2e`. The first time, also run `npx playwright install chromium webkit`.
5. If you changed a screen that's in the README's user guide, run `npm run build` and then `npm run screenshots` to retake the pictures.
6. Open a pull request titled as a [Conventional Commit](https://www.conventionalcommits.org/en/v1.0.0/). It becomes the commit message when squash merged.

The project rules are in [`.ai/`](.ai/). Read the visibility rules in the
[specification](.ai/app-specification.md) before changing anything that touches items or purchases.

Never commit real names, domains or server details.
