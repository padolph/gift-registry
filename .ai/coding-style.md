# Coding Style & Best Practices

* **Components:** Use functional React components with hooks.
* **Typing:** Use strict TypeScript for all files, with explicit interfaces for props and payloads. Do not use `any`.
* **Styling:** Use Tailwind utility classes and the theme colors defined in `src/app/globals.css`. Design for phones first. Set `data-wrap` on a section to give it an event's wrapping paper and accent color, and reuse `buttonStyles`, `TextField` and the other shared components.
* **Accessibility:** Meet WCAG 2.2 AA: semantic HTML, labels on every control, visible focus, 44px touch targets on primary controls, and no meaning carried by color alone. Everything must fit a 320px screen and text at 200%, so let rows wrap (`flex-wrap`, `wrap-anywhere`, `grid-cols-1`). `e2e/screens.spec.ts` checks every screen, so add new ones to `e2e/family.setup.ts`.
* **Error Handling:** Handle failures gracefully with `error.tsx` and `loading.tsx`. Never show internal error details to the user.
* **Logging:** Never log secrets, invite links, session tokens or purchase details.
* **Public Repository:** Never commit real names, addresses, domains, hostnames or server details. Use `example.com` and invented names in code, tests and docs.
