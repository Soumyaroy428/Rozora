# ROZORA — Frontend Recovery & Modern Product UI/UX Implementation Plan

**Document type:** Additive frontend recovery plan  
**Project:** Rozora  
**Applies to:** Employer Web, Worker Mobile, Admin Web  
**Existing checkpoint baseline:** CP-01 through CP-45 are reported complete by the project owner  
**Execution rule:** Audit first, preserve existing work, implement one checkpoint at a time, and wait for explicit approval.

---

## 1. Important decision: preserve the existing project

**Do not delete the project, restart from CP-01, recreate the backend, or replace all React code.**

The owner reports that CP-01 to CP-45 have been completed. Treat those checkpoints as **reported complete, not independently verified** until the repository, Git history, code, and test results have been inspected.

The current issue is that React pages/components exist but the expected CSS/styling and finished website experience are not visible. This is a frontend implementation and verification problem until an audit proves otherwise.

The goal of this plan is to:

1. Find the exact reason styling is missing or not loaded.
2. Preserve working routes, APIs, authentication, business logic, and components.
3. Repair the styling foundation before adding more screens.
4. Turn existing React pages into complete, polished, responsive product interfaces.
5. Complete all required screens for the three existing product surfaces using verified backend APIs.
6. Verify every visible button, link, form, filter, navigation item, and action.
7. Keep the original CP-01 to CP-124 identifiers unchanged.

**Do not mark a screen complete because JSX/TSX compiles. It is complete only when it is styled, responsive, API-connected where required, interactive, accessible, and tested.**

---

## 2. How to use this plan with the existing checkpoint guide

The existing `ROZORA_FRONTEND_CHECKPOINTS_AND_ANTIGRAVITY_GUIDE.md` remains the source for the original CP-01 to CP-124 plan.

The existing `ROZORA_MODERN_UI_UX_PHASE_ADDENDUM.md` contains useful design principles and CP-17A to CP-17N. Those checkpoints were originally positioned after CP-17. Since implementation has reportedly progressed through CP-45, do not rewind or renumber the project to insert them retroactively.

Instead:

- Preserve CP-01 to CP-45 and their recorded history.
- Run the recovery checkpoints in this document now.
- Apply the useful requirements from CP-17A to CP-17N to all screens that are repaired or built from this point onward.
- Do not claim the earlier UX checkpoints were completed unless evidence exists.
- Resume the original checkpoint sequence at CP-46 only after the owner approves the recovery work and the relevant current screen is stable.
- If the audit discovers that a previous checkpoint is incomplete or broken, record it as `NEEDS_REPAIR`; do not erase its history or silently rewrite its status.

### Status values

Use the original guide's statuses (`NOT_STARTED`, `IN_PROGRESS`, `BLOCKED`, `IMPLEMENTED`, `TESTED`, `APPROVAL_PENDING`, `APPROVED`). For historical checkpoints that need correction, add a separate audit field `NEEDS_REPAIR` without deleting the original recorded status.

---

# PHASE A — Current implementation audit (mandatory; no destructive edits)

## UI-00 — Existing project and CP-01–CP-45 verification

### Objective
Establish what actually exists before changing code.

### Inspect
- Full repository tree and workspace/package structure.
- All three frontend applications and their actual frameworks.
- All React/Next.js routes, layouts, pages, components, and navigation.
- Worker mobile screens and navigation if React Native/Expo is present.
- CSS files, CSS Modules, Tailwind configuration, PostCSS configuration, global styles, theme files, fonts, icon libraries, and styling dependencies.
- Every place where global CSS is imported.
- Root layouts and application entry points.
- Existing UI component libraries and reusable components.
- API client, hooks, query/cache layer, auth/session handling, route guards, permissions, and environment variables.
- Existing test setup, build scripts, lint/type-check scripts, and current Git status.
- Existing screenshots or visual references in project documentation.
- The actual implementation evidence for CP-01 through CP-45.

### CSS/styling diagnosis — inspect each likely failure
For every web app, determine:
- Does a global stylesheet exist?
- Is it imported by the correct root layout/entry point?
- Is the import path correct and case-sensitive?
- Does the stylesheet contain valid CSS?
- Is Tailwind configured for the installed version (v3 or v4), rather than mixing incompatible setup instructions?
- Are Tailwind content/source paths scanning the actual app, components, and shared packages?
- Are the correct Tailwind directives or CSS import conventions present for the installed version?
- Is PostCSS configured correctly for the installed Tailwind version?
- Are CSS Modules named/imported correctly?
- Are styles overridden by resets, conflicting selectors, inline styles, or component-library defaults?
- Are dynamic class names preventing utility-class generation?
- Are styles imported from a server/client boundary that the framework does not support?
- Are fonts loaded correctly and are font requests successful?
- Does the production build include the generated CSS?
- Are browser console errors, failed CSS/font requests, or hydration errors present?
- Is the browser showing stale cached output?
- Are responsive styles being overridden at the active viewport?

For React Native/Expo:
- Do **not** expect browser CSS files to style native screens.
- Inspect the actual styling approach used by the project (React Native `StyleSheet`, NativeWind, Tamagui, or another approved solution).
- Verify that the chosen styling library is installed and configured for the current Expo SDK.
- Check safe areas, platform-specific styling, font loading, and native component states.
- Do not add web CSS to a native app as a substitute for its supported styling system.

### Required output
Create/update:
- `docs/UI_RECOVERY_AUDIT.md`
- `docs/UI_STYLING_ROOT_CAUSE.md`
- `docs/UI_SCREEN_INVENTORY.md`
- `docs/UI_API_SCREEN_TRACEABILITY.md`
- `docs/UI_RECOVERY_PROGRESS.md`

For every existing screen, record:
- App and route/screen name.
- User role.
- Existing files.
- Existing API dependencies.
- Styling status: `STYLED`, `PARTIALLY_STYLED`, `UNSTYLED`, `BROKEN`.
- Functional status: `WORKING`, `PARTIAL`, `BROKEN`, `NOT_VERIFIED`.
- Responsive status.
- Missing UI states.
- Screenshot/test evidence.
- Recommended repair.

### Strict limits
- Do not delete files.
- Do not replace the project structure.
- Do not rewrite backend code or API contracts.
- Do not install a new UI framework before checking the existing dependencies.
- Do not start styling implementation during this audit.
- Do not guess that a feature or API exists.

### Acceptance criteria
- A concrete root cause or evidence-based list of likely causes for missing CSS is documented.
- All current routes/screens are inventoried.
- Existing working code and uncommitted changes are preserved.
- CP-01–CP-45 are classified based on evidence, not assumptions.
- Antigravity reports the smallest safe repair plan and waits for approval.

**STOP and request approval.**

---

# PHASE B — Restore a working styling foundation

## UI-01 — Fix CSS/styling pipeline

### Objective
Make styles load reliably in every applicable application before redesigning screens.

### Employer Web and Admin Web
- Repair the existing global stylesheet and its root import.
- Repair Tailwind/PostCSS configuration only according to the installed major version.
- Confirm source/content scanning includes all relevant application and shared component directories.
- Confirm CSS Modules and component styles are imported correctly.
- Confirm theme variables and font files load.
- Remove only proven conflicting or obsolete rules; preserve intentional existing styles.
- Add a small, deliberate base layer for box sizing, body defaults, typography, form controls, focus visibility, and media responsiveness.
- Confirm CSS is present in both development and production builds.

### Worker Mobile
- Repair the currently approved native styling system.
- Confirm native theme tokens, fonts, safe-area layout, and component styles work on the target device/simulator.
- Do not migrate styling libraries without a documented reason and owner approval.

### Required tests
- Start each app using its documented command.
- Open representative routes.
- Confirm computed styles are applied.
- Confirm CSS/font assets return successfully.
- Run production build.
- Check browser console and network errors.
- Capture before/after screenshots.

### Acceptance criteria
- The correct stylesheet is loaded by every web app.
- A test page/component visibly demonstrates typography, spacing, colours, buttons, inputs, cards, and responsive layout.
- Worker native styles visibly work on a supported simulator/device.
- No unrelated API, auth, or business logic has been changed.

**STOP and request approval.**

## UI-02 — Rozora design system implementation

Use an existing owner-approved brand system if one is present. Never replace it without approval.

If no approved brand tokens exist, propose this baseline for owner approval:
- Primary: `#4F46E5`
- Deep primary: `#312E81`
- Success: `#10B981`
- Warning: `#F59E0B`
- Danger: `#EF4444`
- Background: `#F8FAFC`
- Main text: `#0F172A`
- Surface: `#FFFFFF`
- Neutral text, border, muted surface, and disabled colours: accessible documented shades.

Typography proposal:
- Headings: Plus Jakarta Sans.
- Body and UI: Inter.
- Use system fallbacks and avoid blocking page rendering while fonts load.

Define semantic tokens for:
- Colour roles.
- Typography sizes, weights, and line heights.
- Spacing scale.
- Border widths and radii.
- Shadows/elevation.
- Breakpoints and content widths.
- Focus rings.
- Layer/z-index levels.
- Motion durations and easing.
- Status states such as pending, verified, rejected, active, inactive, paid, failed, and disputed — only where these states exist in the backend.

Use tabular numerals for currency, pay, dates, distances, counts, and timers.

Create/update `docs/ROZORA_UI_DESIGN_SYSTEM.md`.

### Acceptance
- Tokens are implemented in the real styling system, not merely documented.
- All three apps use a coherent visual identity while respecting web/native platform differences.
- No arbitrary one-off colours or spacing values without a reason.

**STOP and request approval.**

## UI-03 — Reusable production-quality component system

Build on the current component library. Do not create duplicate components if an equivalent approved component already exists.

### Required components, where relevant
- Primary, secondary, outline, ghost, destructive, and link buttons.
- Icon buttons with accessible labels.
- Text inputs, password/OTP inputs, text areas, selects, checkboxes, radio groups, switches.
- Date/time and location controls where supported.
- Search input and filter controls.
- Tabs and segmented controls.
- Cards and metric/KPI surfaces.
- Tables, mobile data lists, pagination.
- Status badges with text/icon as well as colour.
- Breadcrumbs and page headers.
- Dropdown menus, tooltips, popovers.
- Dialogs and drawers.
- Toasts/alerts and inline feedback.
- Loading skeletons and progress indicators.
- Empty, error, permission-denied, offline, and retry states.
- File upload and document preview where required.
- Confirmation dialogs for destructive or high-impact actions.

### Button rules
Every button must have:
- A clear action label.
- A correct semantic type (`button`, `submit`, etc.).
- Default, hover, focus-visible, pressed, disabled, and loading states.
- A visible focus indicator.
- A loading state that prevents duplicate submission.
- A success/error result after the real action completes.
- An accessible name; icon-only buttons require an accessible label.
- A real callback/action. No dead buttons or decorative controls pretending to work.

Do not use `href="#"` as a fake link. Use a real route, real external URL, or a non-interactive text element.

### Form rules
- Labels must remain visible and programmatically associated with fields.
- Show required/optional status clearly.
- Validate on the client for usability and on the server for authority.
- Display field-level errors and API-level errors.
- Preserve user input after recoverable errors.
- Prevent duplicate submissions.
- Show success only after server confirmation.

### Acceptance
- Shared components are documented and used consistently.
- Interaction states are verified with keyboard and touch.
- No visible control is inert.

**STOP and request approval.**

---

# PHASE C — Build the actual product experience

## UI-04 — Navigation, route structure, and application shells

Build the real application shells using the existing routes and approved architecture.

### Employer Web shell
- Responsive desktop sidebar.
- Mobile navigation pattern appropriate to the current app.
- Top bar with page context, notifications if supported, and account menu.
- Breadcrumbs where useful.
- Clear active navigation.
- Consistent content width and page header.
- Role/permission-aware menu items.
- Loading and session-expired handling.

### Worker Mobile shell
- Native-feeling bottom tabs or approved navigation.
- Safe-area support.
- Clear current-tab state.
- Thumb-friendly touch targets.
- Consistent screen headers and back behaviour.
- No desktop-style dense sidebar/table patterns.

### Admin Web shell
- Responsive admin navigation.
- Search/filter access where appropriate.
- Clear operational context.
- User/role menu.
- Breadcrumbs and page title.
- High information density without clutter.
- Permission-aware actions and navigation.

### Acceptance
- Every implemented route can be reached through appropriate navigation.
- No orphan page, broken link, incorrect active state, or wrong-role navigation.
- Deep links and browser back behaviour work where applicable.

**STOP and request approval.**

## UI-05 — Public landing pages and marketing entry points

Build a genuine public-facing landing experience for the Employer Web application using only approved product claims.

### Employer landing page sections
1. Professional navigation with Rozora logo/brand, relevant links, and clear sign-in/get-started actions.
2. Hero section explaining the verified employer value proposition.
3. Primary and secondary CTA buttons with real destinations.
4. Trust/value section using approved, supportable claims only.
5. How it works: clear steps for the employer workflow.
6. Product feature sections tied to actual implemented capabilities.
7. Operational clarity section for shifts, staffing, attendance, and payments only where supported.
8. FAQ section using approved product information.
9. Final CTA.
10. Complete footer with real navigation, contact/legal links if supplied.

### Visual requirements
- Strong headline hierarchy and readable body copy.
- Professional layout with balanced whitespace.
- Real product screenshots only if available and approved; never invent dashboard screenshots.
- Purposeful illustrations only where they improve understanding.
- Consistent buttons and responsive navigation.
- High-quality mobile layout, not a squeezed desktop layout.
- Good metadata, page title, description, and social preview metadata.

### Other entry points
- Worker welcome/onboarding should explain the worker value proposition and lead to real registration/login.
- Admin should normally use a secure login entry screen, not a public marketing landing page, unless the product owner has explicitly approved one.

### Acceptance
- All CTA buttons and footer/navigation links work.
- No unsupported claims, fake testimonials, fake ratings, or fabricated partner logos.
- Mobile, tablet, and desktop screenshots are reviewed.

**STOP and request approval.**

## UI-06 — Home pages and dashboards for each role

### Employer home/dashboard
Include only supported data and actions:
- Welcome/page context.
- Important operational summary/KPIs from backend.
- Current and upcoming shifts.
- Staffing/application status.
- Attendance/QR shortcut where supported.
- Wallet/transaction summary where supported.
- Recent activity/notifications where supported.
- Clear quick actions such as create shift, view shifts, manage applicants, and view transactions.
- Helpful empty state for a new employer with a clear next step.

### Worker home
- Profile/KYC completion status from backend.
- Nearby/recommended shifts from the verified search API.
- Upcoming shift and next action.
- Check-in/check-out action only when eligible and supported.
- Earnings summary from backend.
- Notifications and helpful shortcuts.
- Location permission and location-unavailable states.
- First-time empty state with a route to discover shifts.

### Admin home
- Operational overview from actual admin APIs.
- Pending employer/worker reviews if supported.
- Active shifts and attendance exceptions if supported.
- Payment/reconciliation alerts if supported.
- Recent audit/operational activity if supported.
- Quick links to review queues.
- Clear data freshness timestamp where applicable.

### Dashboard rules
- No fake KPIs or decorative charts.
- Each chart must answer a real question and use verified backend data.
- Show units, date range, and source context.
- Do not calculate authoritative wallet or ledger balances in the browser.
- Every dashboard widget has loading, empty, error, and permission states.

### Acceptance
- Each role lands on the correct home/dashboard.
- Data is fetched from verified endpoints.
- All dashboard actions navigate or execute correctly.
- Responsive layouts are tested.

**STOP and request approval.**

---

# PHASE D — Complete every required API-backed screen

## UI-07 — Employer Web screen completion

Audit and complete the screens below against the existing CP-18 to CP-50 scope. Reuse existing pages where possible.

### Public/authentication/onboarding
- Public landing page.
- Registration.
- OTP login and resend states.
- Session restore, logout, and protected routes.
- Employer onboarding.
- Business profile view/edit.
- Verification status and missing-information states.

### Store/outlet management
- Outlet list.
- Create outlet.
- Outlet details.
- Edit outlet.
- Empty/loading/error states.

### Shift operations
- Employer dashboard.
- Create shift.
- Save draft and publish.
- Shift list, filters, search, sorting, pagination.
- Shift detail and edit.
- Duplicate/repeat shift only if supported.
- Applicant/application list.
- Applicant/worker preview.
- Accept/reject/assign actions only if supported.
- Shift roster.
- Worker arrival/status view.
- Employer attendance QR screen.
- QR fullscreen/display mode.
- Attendance records.
- Attendance correction/dispute request only if supported.

### Finance and communication
- Wallet overview.
- Wallet top-up.
- Transactions/ledger.
- Shift checkout/charges.
- Invoices/GST documents if supported.
- Notifications.
- Settings/team access if supported.

### Employer screen acceptance
For every screen:
- Verify its route and role.
- Verify every displayed field against API response data.
- Verify API method/path and request/response schema.
- Verify loading, empty, error, unauthorized, and success states as applicable.
- Verify all buttons and forms.
- Verify mobile/tablet/desktop layouts.
- Verify no fake payment, attendance, verification, or ledger state.
- Attach screenshots and test evidence.

**STOP after the agreed employer screen batch and request approval.**

## UI-08 — Worker Mobile screen completion

Audit and complete the existing CP-51 to CP-81 scope using the current React Native/Expo architecture.

### Onboarding and account
- Welcome/onboarding.
- Phone registration/login and OTP.
- Secure session restore/logout.
- Worker profile.
- KYC status.
- Identity document submission.
- DigiLocker/PAN handoff only if an actual approved provider/backend flow exists.
- UPI/bank verification only if supported.

### Discovery and booking
- Worker home.
- Location permission explanation and states.
- Nearby shifts feed.
- Filters and sorting.
- Shift details.
- Shift instructions/micro-SOP.
- Apply/book shift.
- My shifts.
- Cancel/withdraw only for backend-supported transitions.
- Map/navigation handoff using verified location data.

### Attendance and earnings
- Check-in screen.
- QR scanner.
- Evidence/selfie capture only if approved and supported.
- Server-confirmed check-in result.
- Check-out.
- Attendance history.
- Earnings overview.
- Payout details/history.
- Notifications.
- Offline/low-bandwidth experience.

### Native UX acceptance
- Correct native navigation and safe areas.
- Touch targets approximately 48x48 dp where practical.
- No horizontal overflow.
- Keyboard does not obscure required form actions.
- Camera/location permissions explain their purpose.
- Loading, denied permission, upload failure, offline, retry, and success states are implemented.
- Test on an available Android device/emulator; report iOS testing only if actually performed.

**STOP after the agreed worker screen batch and request approval.**

## UI-09 — Admin Web screen completion

Audit and complete the existing CP-82 to CP-108 scope.

### Admin access and operations
- Secure admin login.
- Session handling and protected routes.
- Permission-aware navigation.
- Admin dashboard shell.
- Operations dashboard.
- Live operations overview.
- City/area map only if approved map provider and usable backend location data exist.

### Review and management
- Employer list.
- Employer details/review.
- Employer verification decisions supported by backend.
- Worker list.
- Worker profile/KYC review.
- Worker verification decisions supported by backend.
- Shift list.
- Shift detail/intervention only where supported.
- Attendance monitoring.
- Attendance dispute review only where supported.

### Finance, risk, audit, settings
- Payment operations overview.
- Wallet/ledger explorer.
- Reconciliation view.
- Refund/adjustment actions only where supported.
- Fraud/risk review queue using backend-generated data only.
- Admin audit log.
- Admin notifications.
- Admin settings/configuration only where approved.
- User/role management only if supported.

### Admin UX acceptance
- High information density remains readable.
- Search/filter controls work.
- Detail pages show status, history, evidence, and permitted next actions.
- Sensitive fields/documents are access-controlled.
- Sensitive actions require confirmation/reason where policy/API requires it.
- Audit records are not editable/deletable from the UI.
- All routes, API states, and responsive layouts are tested.

**STOP after the agreed admin screen batch and request approval.**

---

# PHASE E — Cross-application finish and quality gates

## UI-10 — API-to-screen completeness audit

Create a traceability matrix with one row per screen/action:

| Field | Required value |
|---|---|
| App | Employer Web / Worker Mobile / Admin Web |
| Route/screen | Actual route or native screen |
| Role | Required role |
| User task | What the user is trying to do |
| API | Verified method and path |
| Source | Backend file/controller/route location |
| Request | Required parameters/body |
| Response | Fields rendered by UI |
| Permission | Required permission/role |
| States | Loading/empty/error/success/denied/etc. |
| Action | Exact user action |
| Test | Automated/manual test |
| Status | Implemented/tested/blocked |

Rules:
- Every API-backed screen must be mapped to a verified API.
- Every required API must have a consuming screen or be explicitly documented as backend-only.
- Do not invent endpoint paths or request/response fields.
- If the backend has no endpoint, mark the relevant UI feature `BLOCKED` or `NOT_AVAILABLE`; do not simulate success.
- Respect pagination, sorting, filters, rate limits, idempotency, and server state transitions.

## UI-11 — Functional interaction audit

Click/test every visible:
- Navigation item.
- Logo/home link.
- Primary and secondary CTA.
- Button and icon button.
- Form submit/cancel/reset.
- Search field.
- Filter and sort.
- Tab.
- Dropdown.
- Dialog/drawer open/close.
- Pagination control.
- File upload/download.
- Notification action.
- QR/camera/location action.
- Payment/top-up action.
- Logout action.

For each control, record:
- Expected behaviour.
- Actual behaviour.
- API or route invoked.
- Loading/disabled state.
- Success feedback.
- Error feedback.
- Test result.

**A button that only looks correct but has no real behaviour fails this checkpoint.**

## UI-12 — Responsive and visual QA

Test representative viewport sizes, adjusted to the actual supported devices:
- Narrow mobile: approximately 360px wide.
- Large mobile: approximately 390–430px wide.
- Tablet: approximately 768px wide.
- Laptop: approximately 1366px wide.
- Wide desktop: approximately 1440px or wider.

Check:
- No unintended horizontal scrolling.
- No clipped text or overlapping controls.
- Navigation transforms correctly.
- Tables become usable mobile layouts or scroll safely within their own container.
- Dialogs fit small screens.
- Forms remain readable and usable.
- Cards use a sensible responsive grid.
- Typography hierarchy remains consistent.
- Images have correct aspect ratios and do not cause layout shifts.
- Touch targets are usable.
- Sticky elements do not cover content.
- Loading/empty/error states match the visual system.

Capture screenshots for all major routes at desktop and mobile widths. Store them under a documented path such as `docs/ui-evidence/` if the repository's conventions permit.

## UI-13 — Accessibility and interaction quality

Target WCAG 2.2 AA for web where applicable.

Verify:
- Semantic HTML and correct heading order.
- Keyboard navigation.
- Visible focus.
- Labels and accessible names.
- Accessible dialogs and menus.
- Form error announcements.
- Colour contrast.
- Status is not communicated by colour alone.
- Icon-only controls have accessible labels.
- Reduced-motion preference.
- Text scaling and touch targets.
- Screen-reader spot checks where tools/devices are available.

## UI-14 — Performance and production build verification

- Run lint and type checking.
- Run component/unit/integration tests available in the repository.
- Run browser E2E tests for critical web journeys where configured.
- Run native build/start checks for Worker Mobile.
- Run production builds for all web apps.
- Inspect CSS bundle output and confirm styles are included.
- Check console errors and failed network requests.
- Check route loading, image/font optimisation, and unnecessary client components.
- Do not claim a check passed unless the command actually ran and passed.
- Record unavailable environments/tools as untested, not passed.

## UI-15 — Final visual acceptance review

Produce `docs/ROZORA_FRONTEND_VISUAL_ACCEPTANCE_REPORT.md` containing:
- Screen inventory and route list.
- Screenshots for each major route.
- Styling root cause and fix.
- Design-system implementation status.
- Employer/Worker/Admin completion matrix.
- API traceability summary.
- Functional button/action audit.
- Responsive test results.
- Accessibility results.
- Lint/type-check/test/build results.
- Known defects and blocked features.
- Remaining work mapped to original CP-46 onward.
- Explicit owner approval status.

A screen is not accepted merely because it renders. It must be visually complete, functional, responsive, API-correct, accessible, and tested.

---

# 3. Mandatory visual quality standard

Use the following as quality references for clarity and craft, not as templates to copy:
- Linear: clear hierarchy and focused interaction.
- Stripe: readable forms, trustworthy finance UI, and clear feedback.
- Vercel: restrained visual system and clean navigation.
- Uber: task-oriented operational flows and status clarity.

Rozora must have its own product identity.

### Visual direction
- Modern, clean, professional workforce SaaS.
- Consistent spacing and alignment.
- Strong but restrained typography.
- Clear primary action per screen.
- Calm neutral surfaces with intentional brand accents.
- Consistent icon family.
- Real content hierarchy instead of a wall of cards.
- Charts only when they communicate real information.
- Subtle motion only when it explains state changes.
- No excessive gradients, glassmorphism, giant empty hero areas, random shadows, or decorative widgets.
- Avoid generic template appearance.

### Landing page standard
- Clear value proposition above the fold.
- One obvious primary CTA.
- Secondary CTA only when useful.
- Navigation works on mobile.
- Feature sections explain actual capabilities.
- Product visuals are genuine or clearly labelled illustrations.
- Footer links work.
- No fake reviews, metrics, partner logos, or unsupported claims.

### Dashboard standard
- Page title and context.
- Primary next action.
- Relevant KPI/summary only.
- Clear operational lists.
- Filters and search where needed.
- Useful empty states.
- Real backend data.
- No decorative or fabricated charts.

### Form standard
- Clear title and explanation.
- Group related fields.
- Visible labels and helper text.
- Inline validation.
- API error handling.
- Disabled/loading submit state.
- Success confirmation.
- Responsive layout.

---

# 4. Technical implementation rules

1. Reuse current framework versions and package manager.
2. Do not migrate React/Next.js/Expo or Tailwind major versions just for appearance.
3. Do not add a component library before checking what already exists.
4. Use TypeScript types consistent with backend contracts.
5. Keep server state, local UI state, and persisted preferences separate.
6. Use server components/server-side fetching where appropriate in Next.js.
7. Use client components only when interaction/state requires them.
8. Do not put secrets in client bundles or public environment variables.
9. Never use frontend route guards as the only authorization layer.
10. Do not hardcode production data.
11. Do not create fake API responses or success states.
12. Do not calculate authoritative wallet/ledger/payment balances in the browser.
13. Avoid unnecessary global state and unnecessary dependencies.
14. Do not remove existing features simply because they are difficult to style.
15. Do not change backend schemas, routes, or business rules without explicit approval.
16. Do not silently change the product brand or copy.
17. Do not commit, push, or deploy without separate explicit approval.

---

# 5. Required Antigravity checkpoint execution format

For each UI checkpoint:

1. Read this document and the original checkpoint guide.
2. Inspect the relevant current code before editing.
3. State the exact scope and files expected to change.
4. Implement only the current checkpoint.
5. Run relevant tests and fix regressions introduced by the change.
6. Update `docs/UI_RECOVERY_PROGRESS.md` and relevant traceability documents.
7. Provide:
   - Checkpoint ID and status.
   - Root cause or feature being addressed.
   - Files created/modified.
   - Existing files reused.
   - APIs/routes used, with verified source locations.
   - Commands executed and actual results.
   - Screenshots at relevant viewport sizes.
   - Known limitations and blockers.
8. Set status to `APPROVAL_PENDING`.
9. Ask: **“Do you approve UI-XX and want me to proceed to UI-YY?”**
10. Stop. Do not continue without explicit approval.

Do not batch all checkpoints into one implementation. Do not claim completion without evidence.

---

# 6. Copy-paste master prompt for Antigravity

Use this prompt together with this Markdown file and the existing original checkpoint guide.

```text
Act as a senior frontend architect, UI/UX engineer, React/Next.js engineer,
React Native/Expo engineer, accessibility specialist, and QA engineer.

PROJECT: ROZORA

IMPORTANT PROJECT HISTORY:
The project owner reports that original checkpoints CP-01 through CP-45 are
complete. Do not restart from CP-01 and do not delete existing work. These
statuses must be verified from the actual repository, progress documents,
Git history, code, and test evidence. Preserve all working backend and
frontend implementation.

MAIN PROBLEM:
React pages/components have been written, but the expected CSS/styling and
finished modern website experience are not appearing. Diagnose the exact
cause before redesigning or adding pages. Do not assume React JSX alone
creates a styled website.

READ THESE DOCUMENTS FIRST:
1. ROZORA_FRONTEND_CHECKPOINTS_AND_ANTIGRAVITY_GUIDE.md
2. ROZORA_MODERN_UI_UX_PHASE_ADDENDUM.md
3. ROZORA_FRONTEND_RECOVERY_AND_MODERN_UI_UX_IMPLEMENTATION.md
4. All existing Rozora product/API/architecture documentation available
   in the workspace.

SOURCE OF TRUTH:
1. Actual backend source and verified runtime behaviour.
2. Owner-approved architecture and decisions.
3. Existing project documentation.
4. New proposals only after owner approval.

NON-NEGOTIABLE RULES:
- Never delete the project or restart all implementation.
- Never reset/clean Git or overwrite uncommitted user work.
- Never rebuild or rewrite the backend.
- Never invent endpoints, request/response fields, roles, permissions,
  business rules, or successful API outcomes.
- Never replace existing working pages just to use a new template.
- Never install/migrate major dependencies without proving the need and
  obtaining approval.
- Preserve existing routes, API contracts, auth/session flows, and
  business logic.
- No fake production data, fake metrics, fake charts, fake payments,
  fake attendance, fake verification, or dead buttons.
- Do not commit, push, or deploy.
- Work on ONE checkpoint only, then stop for owner approval.

FIRST TASK — UI-00 ONLY:
Perform a read-only audit. Do not edit application code yet.

Inspect:
- Complete repository tree and Git status.
- All employer web, worker mobile, and admin web applications.
- Existing React/Next.js routes, layouts, pages, and components.
- Global CSS imports, CSS Modules, Tailwind version/configuration,
  PostCSS, fonts, theme tokens, and styling dependencies.
- Worker app's actual native styling system. Do not expect browser CSS
  to style React Native screens.
- API clients, hooks, auth/session, permissions, and backend route sources.
- Existing tests, scripts, builds, and previous checkpoint evidence.

Find the precise reason CSS is not visible. Check at least:
- Missing global stylesheet.
- Missing/wrong root layout or entry-point import.
- Incorrect import path/casing.
- Tailwind v3/v4 configuration mismatch.
- Incorrect Tailwind source/content scanning paths.
- Incorrect PostCSS plugin/configuration.
- CSS Modules not imported or wrong class names.
- Dynamic utility classes not generated.
- CSS specificity/reset/inline-style conflicts.
- Font loading failures.
- Production CSS extraction/build problems.
- Browser console/network errors and stale cache.
- React Native styling configuration and Expo compatibility.

Create/update:
- docs/UI_RECOVERY_AUDIT.md
- docs/UI_STYLING_ROOT_CAUSE.md
- docs/UI_SCREEN_INVENTORY.md
- docs/UI_API_SCREEN_TRACEABILITY.md
- docs/UI_RECOVERY_PROGRESS.md

For CP-01 to CP-45, record evidence-based status. Do not automatically
mark them all complete or incomplete. Identify what is working, partial,
missing, broken, or unverified.

Report:
1. Actual frontend architecture.
2. All existing app routes/screens.
3. Exact CSS/native styling root cause with file paths and evidence.
4. Existing APIs and which screens use them.
5. Existing work that must be preserved.
6. Missing pages and broken interactions.
7. Smallest safe repair plan.
8. Exact files likely to change in UI-01.

Do not write CSS or modify app code in UI-00.
Stop and ask for approval.

AFTER UI-00:
Follow the checkpoints in
ROZORA_FRONTEND_RECOVERY_AND_MODERN_UI_UX_IMPLEMENTATION.md in order:
UI-01 styling pipeline repair;
UI-02 design system;
UI-03 reusable components and button/form states;
UI-04 app shells/navigation;
UI-05 employer public landing and role entry screens;
UI-06 employer, worker, and admin home/dashboard;
UI-07 employer screens;
UI-08 worker mobile screens;
UI-09 admin screens;
UI-10 API-to-screen traceability;
UI-11 functional interaction audit;
UI-12 responsive visual QA;
UI-13 accessibility;
UI-14 performance/build verification;
UI-15 final visual acceptance.

IMPORTANT SCREEN REQUIREMENT:
Build real product pages, not only isolated React components:
- A polished employer public landing page with navigation, hero,
  real CTAs, product explanation, feature sections, FAQ, and footer.
- A complete employer application shell, home/dashboard, and all
  backend-supported employer pages.
- A native-feeling worker welcome/onboarding, home, shift discovery,
  shift details, booking, attendance, earnings, profile, and other
  backend-supported pages.
- A secure admin login, admin shell, operations dashboard, review
  queues, details, finance/audit/settings pages where supported.
- Every route must have proper layout, typography, spacing, responsive
  styling, loading/empty/error/permission states, and real navigation.

BUTTON AND API REQUIREMENT:
Every visible button, link, form, filter, tab, menu, upload, and action
must work. Connect it to a real route or verified API. Show loading and
disabled states, prevent duplicate submissions, handle API errors, and
show success only after server confirmation. No href="#", no fake click
handlers, no decorative charts, no placeholder success messages.

VISUAL QUALITY:
Create a coherent modern Rozora product, not a generic dashboard template.
Use the approved brand system. If none exists, propose tokens for approval.
Use consistent typography, spacing, colours, radii, borders, shadows,
icons, and motion. Design responsive mobile/tablet/laptop/desktop layouts.
Use real product data and actual API state. Make accessibility part of
implementation. Do not use excessive gradients or glassmorphism.

SCREEN-BY-SCREEN GATE:
Before coding each screen, state:
- User and task.
- Primary action.
- Important information.
- Verified API and permission.
- Loading/empty/error/success/denied states.
- Mobile/tablet/desktop behaviour.
- Keyboard/touch/accessibility needs.
- Test and screenshot evidence required.

ACCEPTANCE:
A screen is not complete merely because it renders or compiles. It must:
- Look like a finished modern application.
- Have correct CSS/native styling visibly applied.
- Have working buttons and navigation.
- Use real verified APIs where data/actions are required.
- Have responsive layouts.
- Handle loading, empty, error, and permission states.
- Have no unintended overflow or clipped content.
- Have no console/build errors caused by the implementation.
- Include screenshots and test evidence.

At the end of each checkpoint, report actual changed files, reused files,
APIs, test commands/results, screenshots, blockers, and status.
Set APPROVAL_PENDING and ask for approval. STOP.

Do not proceed to the next checkpoint until the owner explicitly approves.
```

---

# 7. Final instruction to the project owner

Recommended execution order:

1. Keep the current repository and make a backup/commit locally if you choose; do not ask Antigravity to delete or reset anything.
2. Add this file and the existing checkpoint/UI UX documents to the Antigravity workspace.
3. Give Antigravity the master prompt above.
4. Allow **UI-00 read-only audit only**.
5. Review the CSS root-cause report before approving UI-01.
6. Repair the styling pipeline first.
7. Approve each subsequent checkpoint individually.
8. Continue the original CP-46 onward sequence after the recovery phase is stable.

**Do not start by deleting everything. Start by finding why the existing React app is not styled. Preserve what works, repair what is broken, and build the complete Rozora product on top of the verified implementation.**
