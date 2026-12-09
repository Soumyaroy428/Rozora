# ROZORA — Frontend Execution Checkpoints & Antigravity Operating Guide

**Version:** 1.0  
**Purpose:** Guide Antigravity to inspect the existing Rozora repository and backend first, then implement the frontend in small, reviewable checkpoints.  
**Execution model:** One checkpoint at a time. No bulk generation. No automatic progression.

---

## 1. Non-negotiable project rules

1. **Preserve existing work.** Inspect the repository before changing anything. Reuse existing apps, components, routes, services, configuration, tests, and documentation wherever possible.
2. **Do not assume the documentation equals the implementation.** The 45-file documentation ZIP describes intended product behaviour. The actual repository and backend code determine what is implemented.
3. **Do not rebuild the backend.** Backend code is considered existing work. Do not rewrite it, restructure it, change business logic, modify database schemas, or change API contracts unless the user explicitly approves.
4. **Do not invent APIs.** Verify each endpoint, method, authentication requirement, role permission, request/response schema, error response, and event against the actual backend source.
5. **No fake production functionality.** No hardcoded dashboard metrics, fake successful payments, fake verification, pretend attendance, placeholder API success, or non-functional buttons presented as complete.
6. **Keep the three product surfaces distinct:**
   - Employer web application — Next.js, if confirmed by the existing repository and approved architecture.
   - Worker application — React Native + Expo, if confirmed by the existing repository and approved architecture.
   - Admin operations web application — Next.js, if confirmed by the existing repository and approved architecture.
   - Backend API and background workers remain existing backend services.
   - An internal MCP/operations service is not automatically a fourth user-facing console.
7. **Respect MVP/V2 scope.** Do not implement optional or V2 features as MVP without confirmation.
8. **Security first.** Enforce role-aware UI, but never treat frontend route guards as backend authorization. Do not expose secrets. Do not store sensitive tokens in localStorage.
9. **Test every checkpoint.** Run relevant lint, type-check, unit, integration, build, or E2E checks. Report commands and actual results.
10. **One checkpoint only.** Do not start the next checkpoint until the user explicitly approves the current one.
11. **Git and deployment are separate approvals.** Never commit/push without explicit approval. Never deploy without a separate explicit approval.
12. **Be honest about blockers.** If an API or required decision is missing, mark the checkpoint `BLOCKED`, explain why, and ask what to do. Do not work around it with fabricated behaviour.

### Checkpoint status vocabulary

Use only:
- `NOT_STARTED`
- `IN_PROGRESS`
- `BLOCKED`
- `IMPLEMENTED`
- `TESTED`
- `APPROVAL_PENDING`
- `APPROVED`

A checkpoint is not approved until the user explicitly says so.

### Source-of-truth order

For implementation details:
1. Actual backend source code and verified runtime behaviour.
2. Explicit user-approved architecture and decision records.
3. Existing project documentation.
4. New proposals, only after user approval.

If two sources conflict, report the conflict; do not silently choose one.

---

# 2. Checkpoint execution protocol

For every checkpoint, Antigravity must:

1. Read the checkpoint and its dependencies.
2. Inspect the relevant existing files before editing.
3. State the intended change and exact files likely to be affected.
4. Implement only the scope of that checkpoint.
5. Run the relevant checks and fix regressions introduced by the work.
6. Update progress and traceability documentation.
7. Report:
   - checkpoint ID and status;
   - what was implemented;
   - files created/modified;
   - backend APIs/events used (with verified source locations);
   - tests/commands executed and their real results;
   - known limitations and blockers;
   - screenshots or a short screen recording for UI work, where practical.
8. Set status to `APPROVAL_PENDING`.
9. Ask: **“Do you approve CP-XX and want me to proceed to CP-XX+1?”**
10. Stop. Do not continue until the user approves.

Do not interpret silence, a new unrelated message, or a request for explanation as approval.

---

# 3. Checkpoint plan

## Phase 0 — Existing repository and backend audit

### CP-01 — Repository and backend audit (FIRST TASK)
- Inspect the complete repository tree, including all apps, packages, services, backend modules, tests, environment examples, lockfiles, and scripts.
- Identify the actual frontend apps already present, if any.
- Identify backend framework, route registration, controllers/handlers, services, DTOs/schemas, auth middleware, roles/permissions, database models, sockets/events, background jobs, file uploads, and payment/KYC integrations.
- Read the supplied Rozora documentation, including all 45 Markdown files if available in the workspace.
- Identify what is already implemented, partially implemented, missing, duplicated, stale, or conflicting.
- Inspect Git status and current branch. Do not reset, checkout, clean, or overwrite user changes.
- Do not create frontend pages or modify application code in CP-01.
- Create/update:
  - `docs/FRONTEND_AUDIT.md`
  - `docs/FRONTEND_API_MAPPING.md`
  - `docs/FRONTEND_GAPS_AND_DECISIONS.md`
  - `docs/FRONTEND_PROGRESS.md`
- Report the actual architecture and recommend the next smallest checkpoint.
- **Acceptance:** audit is evidence-based; existing work is preserved; no application code has been changed.
- **Stop for approval.**

### CP-02 — Documentation review and product scope
- Review all available product, architecture, design, API, auth, feature, lifecycle, and checkpoint documents.
- Separate MVP, V2, optional, and unresolved features.
- Record contradictions without resolving them independently.
- Update `docs/FRONTEND_DOCUMENTATION_REVIEW.md`.
- **Acceptance:** each requirement has a scope/status and source reference.

### CP-03 — Verified API-to-screen mapping
- Map verified backend endpoints to the correct application, role, screen, and user action.
- Record method, path, auth, permission, request schema, response schema, error states, pagination, and realtime dependencies.
- Do not list unverified endpoints as implemented.
- Update `docs/FRONTEND_API_MAPPING.md`.
- **Acceptance:** every mapped API is traceable to backend source.

### CP-04 — Requirements traceability
- Map in-scope requirements to app, screen, API, checkpoint, and test.
- Mark missing APIs and ambiguous rules as `BLOCKED` or `OPEN`.
- Create/update `docs/FRONTEND_REQUIREMENTS_TRACEABILITY.md`.
- **Acceptance:** every planned screen and action has a requirement reference.

### CP-05 — Gap and decision register
- Record missing backend capabilities, unclear role permissions, inconsistent state transitions, integration gaps, and unresolved commercial/legal rules.
- Explicitly verify QR expiry/rotation, attendance evidence, KYC status, payments, refunds, payout timing, fees, and optional features against source code and approved decisions.
- Do not invent policy.
- Update `docs/FRONTEND_GAPS_AND_DECISIONS.md`.
- **Acceptance:** each issue has evidence, impact, status, and a required decision/owner.

### CP-06 — Frontend architecture proposal
- Recommend the minimum app structure that fits the existing repository.
- Confirm whether employer web, worker mobile, and admin web already exist or need creation.
- Reuse the existing framework, package manager, and workspace conventions.
- Do not create duplicate applications.
- Update `docs/FRONTEND_ARCHITECTURE.md`.
- **Acceptance:** architecture proposal includes folder map, app boundaries, shared-code strategy, and run commands.
- **Stop for explicit approval if new apps or structural changes are needed.**

## Phase 1 — Shared frontend foundation

### CP-07 — Workspace and package verification
- Verify package manager, workspace definitions, lockfile, scripts, and app boundaries.
- Fix only necessary configuration issues.
- Test install and workspace commands.

### CP-08 — TypeScript and code quality baseline
- Verify TypeScript strictness, lint, formatting, aliases, and build scripts.
- Avoid unnecessary `any`, unsafe casts, and blanket lint suppressions.
- Run baseline checks and record pre-existing failures.

### CP-09 — Design tokens and theme
- Apply documented Rozora colours where still approved: primary `#4F46E5`, dark `#312E81`, success `#10B981`, warning `#F59E0B`, danger `#EF4444`, background `#F8FAFC`, text `#0F172A`.
- Preserve any existing approved brand system if it supersedes these tokens.
- Test theme use across web and mobile.

### CP-10 — Typography and global styles
- Apply documented Plus Jakarta Sans headings and Inter body text where practical.
- Use tabular numerals for money, distance, and countdown values.
- Implement responsive base styles, focus visibility, and reduced-motion support.

### CP-11 — Shared form controls
- Implement or refine buttons, text fields, selects, checkboxes, radios, date/time controls, and validation messages.
- Include disabled, loading, invalid, focus, and read-only states.
- Test keyboard and screen-reader behaviour.

### CP-12 — Shared layout primitives
- Implement cards, tables, drawers, dialogs, menus, tabs, badges, and pagination.
- Ensure mobile overflow and focus management are handled.
- Avoid duplicate primitives where the project already has a design system.

### CP-13 — Feedback and state components
- Implement loading skeletons, empty states, error states, retry controls, toasts, and persistent critical-action feedback.
- Test offline, slow, empty, and failed-request cases.

### CP-14 — API client
- Configure environment-based API base URL.
- Implement typed request/response handling, cancellation, consistent errors, and safe logging.
- Keep server-only secrets out of client bundles.
- Test 2xx, validation, 401, 403, 404, 409, 429, 5xx, timeout, and offline behaviour as relevant.

### CP-15 — Authentication/session utilities
- Follow actual backend login, refresh, logout, and cookie/token design.
- Use secure platform storage for mobile secrets.
- Never store sensitive tokens in localStorage.
- Test session restore, expiry, refresh failure, logout, and concurrent requests.

### CP-16 — Validation and domain types
- Derive types and validation from actual backend contracts.
- Keep frontend validation aligned with backend but do not replace server validation.
- Test required fields, boundaries, malformed input, and server validation errors.

### CP-17 — Shared application shell
- Implement shared navigation/layout only where it is genuinely reusable.
- Keep employer, worker, and admin navigation and permissions separate.
- Test responsive shell and role-aware navigation.

## Phase 2 — Employer web application

### CP-18 — Employer public landing page
- Build responsive employer-facing landing page using approved product claims.
- Include navigation, value proposition, CTA, and footer.
- Test links, metadata, mobile layout, and accessibility.

### CP-19 — Employer registration
- Implement registration using verified backend fields and flow.
- Include validation and server errors.
- Test success and rejection paths.

### CP-20 — Employer OTP login
- Implement phone/OTP login using verified backend contract.
- Respect server resend/rate-limit rules.
- Test invalid, expired, rate-limited, and successful states.

### CP-21 — Employer session and protected routes
- Implement session bootstrap, protected layouts, logout, and role checks.
- Backend remains authorization authority.
- Test unauthenticated and wrong-role access.

### CP-22 — Employer onboarding
- Build onboarding from actual backend-required business information and verification states.
- Support interrupted onboarding only if backend supports it.
- Test progress, validation, and resume behaviour.

### CP-23 — Employer profile
- View/edit supported business profile fields.
- Show verified, pending, rejected, or locked states only when supplied by backend.
- Test update and permission boundaries.

### CP-24 — Store/outlet list
- Display employer-owned outlets.
- Add filters/search/pagination only where supported.
- Test tenant isolation and empty states.

### CP-25 — Store/outlet creation
- Build creation form from actual schema.
- Test required fields and server validation.

### CP-26 — Store/outlet details and edit
- Implement details and permitted updates.
- Respect immutable fields and backend state rules.
- Test update conflicts and unauthorized access.

### CP-27 — Employer dashboard shell
- Build responsive sidebar, header, account menu, and mobile navigation.
- Show only authorized navigation items.
- Test keyboard and small-screen behaviour.

### CP-28 — Employer dashboard overview
- Connect cards and charts to real backend data.
- No hardcoded production metrics.
- Test loading, empty, and error states.

### CP-29 — Create-shift form
- Implement shift creation using verified schema and rules.
- Include only supported fields such as role, date/time, location, headcount, pay, and instructions.
- Test validation and boundary values.

### CP-30 — Shift draft and publish
- Connect draft/publish actions to actual backend transitions.
- Confirm high-impact actions and prevent duplicate submissions.
- Test success and rejected transitions.

### CP-31 — Shift list and filters
- Display employer shifts with supported statuses, search, sort, and pagination.
- Test query state and reset.

### CP-32 — Shift details and editing
- Display details and edit only fields allowed in current shift state.
- Test conflict and locked-state handling.

### CP-33 — Repeat/duplicate shift
- Implement only if backend supports it.
- Never duplicate IDs, attendance, applicants, or payment records.
- Test the resulting new shift.

### CP-34 — Applicant/worker applications list
- Display applicants or worker assignments according to actual domain model.
- Respect visibility and privacy rules.
- Test pagination and status changes.

### CP-35 — Applicant/worker profile preview
- Display only employer-authorized fields.
- Mask sensitive personal information.
- Test permission boundaries.

### CP-36 — Selection and assignment actions
- Connect accept/reject/assign actions only where backend supports them.
- Reflect valid state transitions and reasons.
- Test race conditions and stale data.

### CP-37 — Shift roster
- Display confirmed workers, role, status, and permitted contact details.
- Test updates and empty states.

### CP-38 — Worker arrival/status view
- Display backend-confirmed arrival/attendance states.
- Do not infer arrival from location or elapsed time.
- Test realtime/polling refresh where supported.

### CP-39 — Employer attendance QR screen
- Implement QR generation/display only using verified backend token endpoint and expiry rules.
- Never generate a trusted attendance token in the browser.
- Test expiry, refresh, and invalid QR states.

### CP-40 — QR fullscreen and display mode
- Build high-contrast fullscreen QR mode and safe exit.
- Display rotation/expiry countdown only when backend provides reliable timing.
- Test screen sizing and refresh behaviour.

### CP-41 — Attendance records
- Display attendance events and evidence fields returned by backend.
- Clearly distinguish pending, verified, rejected, and disputed states.
- Test filters and detail views.

### CP-42 — Attendance correction/dispute
- Implement employer correction/dispute requests only if API and policy exist.
- Preserve audit trail; do not overwrite evidence.
- Test permission and invalid transitions.

### CP-43 — Employer wallet overview
- Display actual wallet balance, available/held amounts, and ledger summaries from backend.
- Explain values only using approved definitions.
- Test precision and currency formatting.

### CP-44 — Wallet top-up
- Integrate actual payment provider/order flow.
- Never show success until server/provider confirms it.
- Test pending, success, failure, cancellation, and duplicate callbacks in test mode.

### CP-45 — Transactions and ledger
- Display immutable transaction history and references.
- Do not calculate authoritative balances solely in frontend.
- Test pagination and reconciliation display.

### CP-46 — Shift checkout and charges
- Show server-calculated amounts and itemized charges.
- Do not invent fees, taxes, discounts, or payout promises.
- Test rounding and payment failure.

### CP-47 — Invoices and GST documents
- Display/download documents only where backend supports them.
- Do not generate tax documents with guessed tax treatment.
- Test file access and download permissions.

### CP-48 — Employer notifications
- Display notification inbox and unread state if supported.
- Test read/unread updates and deep links.

### CP-49 — Employer settings and team access
- Implement settings and member/role management only if backend supports them.
- Test permission escalation prevention.

### CP-50 — Employer app integration QA
- Run end-to-end flows: registration/login, onboarding, store setup, shift creation, publishing, worker assignment, attendance, wallet/payment, and invoice flow where available.
- Fix defects and record unsupported flows as blockers.
- Produce employer QA report.

## Phase 3 — Worker mobile application (React Native + Expo)

### CP-51 — Worker app bootstrap
- Verify Expo app, SDK, router, build profiles, and native configuration.
- Do not upgrade SDK or replace navigation without approval.
- Test app start on available simulator/device.

### CP-52 — Mobile theme and navigation
- Implement approved design tokens, tab/navigation structure, safe areas, and platform conventions.
- Respect documented 48x48 dp touch target guidance.
- Test Android and iOS layout where available.

### CP-53 — Worker welcome and onboarding
- Build onboarding screens with accurate product explanation and permissions.
- Do not request permissions before explaining their purpose.
- Test skip/continue and returning-user behaviour.

### CP-54 — Worker phone registration/login
- Implement verified OTP flow.
- Test invalid, expired, rate-limited, and successful states.

### CP-55 — Secure session storage
- Use Expo SecureStore or the existing approved secure storage mechanism.
- Handle refresh, expiry, logout, and device restart.
- Never put secrets in AsyncStorage/MMKV.

### CP-56 — Worker profile
- Display/edit allowed worker fields.
- Test validation and backend errors.

### CP-57 — KYC status overview
- Display actual KYC states and missing documents.
- Do not claim verification unless backend confirms it.
- Test pending/rejected/approved states.

### CP-58 — Identity document submission
- Implement document upload only through verified backend upload flow.
- Explain data use and capture requirements.
- Test upload failure, retry, and permission denial.

### CP-59 — DigiLocker/PAN integration handoff
- Integrate only if a real backend/provider flow exists.
- Do not collect credentials directly or imitate a government verification result.
- Mark unavailable integrations as blocked.

### CP-60 — UPI/bank account verification
- Implement actual verification initiation/status flow if supported.
- Never display verified based on client-side input.
- Test pending/success/failure.

### CP-61 — Worker home/dashboard
- Show real profile status, nearby shifts, and relevant actions.
- Handle location unavailable and empty results.
- Test first-time and returning users.

### CP-62 — Location permission and location service
- Request foreground location only when needed and explain why.
- Handle denied, approximate, disabled, and unavailable location.
- Do not track continuously unless explicitly required, disclosed, and supported.

### CP-63 — Nearby shifts feed
- Connect to verified search endpoint.
- Display real shift cards and backend state.
- Test pagination, refresh, and no-results state.

### CP-64 — Shift filters and sorting
- Implement only supported filter fields.
- Preserve filters safely across navigation.
- Test combinations and reset.

### CP-65 — Shift detail screen
- Display location, time, pay, requirements, instructions, and status from backend.
- Use tabular numerals for amounts and countdowns.
- Test incomplete and unavailable data.

### CP-66 — Micro-SOP/instructions
- Display shift-specific instructions returned by backend.
- Support readable formatting and acknowledgement only if supported.
- Test long content and accessibility.

### CP-67 — Apply/book shift
- Connect to actual application/booking endpoint and state rules.
- Prevent duplicate application and show server result.
- Test conflict, full capacity, and ineligible states.

### CP-68 — My shifts
- Display applied, confirmed, upcoming, completed, cancelled, and other actual states.
- Do not invent statuses.
- Test filtering and refresh.

### CP-69 — Shift cancellation/withdrawal
- Implement only allowed transitions and policy.
- Show consequences supplied by backend.
- Test late cancellation and rejected requests.

### CP-70 — Shift navigation handoff
- Provide map/deep-link handoff using verified coordinates/address.
- Do not claim live in-app navigation unless implemented.
- Test invalid/missing location.

### CP-71 — Shift check-in screen
- Build check-in UI around actual attendance API and evidence requirements.
- Do not mark attendance locally as final.
- Test eligible/ineligible windows and duplicate attempts.

### CP-72 — QR scanning
- Implement camera permission and QR scanning.
- Validate scanned token through backend; never trust decoded client data alone.
- Test malformed, expired, reused, and valid tokens.

### CP-73 — Selfie/evidence capture
- Implement only if required and supported by approved policy/backend.
- Explain purpose and permissions; secure temporary files.
- Test camera denial, upload failure, and retry.

### CP-74 — Check-in result
- Display server-confirmed result and reference.
- Clearly show pending verification if applicable.
- Test success, rejection, timeout, and retry.

### CP-75 — Check-out flow
- Implement actual check-out rules and endpoint.
- Prevent local-only completion.
- Test missing check-in and invalid timing.

### CP-76 — Attendance history
- Display attendance records and evidence status from backend.
- Test filters, pagination, and empty state.

### CP-77 — Earnings overview
- Display server-provided earnings and statuses.
- Distinguish estimated, pending, held, and paid only where those states exist.
- Test amount formatting and reconciliation.

### CP-78 — Payout details/history
- Implement payout status/history from verified backend.
- Avoid guaranteed timing claims unless approved and supported.
- Test pending, failed, and completed states.

### CP-79 — Worker notifications
- Implement in-app notifications and push registration only if backend supports them.
- Handle notification permission and deep links.
- Test token refresh and logout.

### CP-80 — Offline and low-bandwidth behaviour
- Cache only safe, non-sensitive data with clear freshness rules.
- Queue mutations only if backend supports idempotency and retry semantics.
- Show stale/offline indicators.
- Test airplane mode and reconnection.

### CP-81 — Worker app integration QA
- Test registration, KYC, shift discovery, application, check-in, QR validation, check-out, earnings, and notifications where available.
- Run Expo lint/type-check/tests/build.
- Produce worker QA report and blocker list.

## Phase 4 — Admin operations web application

### CP-82 — Admin app bootstrap
- Verify existing Next.js app, routing, environment, and build setup.
- Do not create a duplicate admin application.
- Test clean startup and build.

### CP-83 — Admin authentication
- Implement verified admin login/session flow.
- Require backend-enforced admin roles.
- Test non-admin denial and session expiry.

### CP-84 — Admin route protection and permissions
- Map each screen/action to actual permission.
- Hide unavailable actions and handle 403 from backend.
- Test role matrix.

### CP-85 — Admin dashboard shell
- Build responsive admin navigation, header, user menu, and breadcrumbs.
- Test access and mobile/tablet layout.

### CP-86 — Operations dashboard
- Connect operational metrics to actual admin endpoints.
- No fabricated statistics.
- Test loading, empty, and error states.

### CP-87 — Live operations overview
- Display active shifts and operational states from actual API/realtime channel.
- Clearly indicate last updated time.
- Test reconnect and stale connection.

### CP-88 — City/area operations map
- Implement map only if backend provides usable location data and an approved map provider/configuration exists.
- Apply privacy and access controls.
- Test clustering, loading, and missing coordinates.

### CP-89 — Employer management list
- Display/search/filter employer records using admin API.
- Test pagination and permission checks.

### CP-90 — Employer detail and review
- Display allowed business details, documents, and status history.
- Test sensitive-data access and audit logging.

### CP-91 — Employer verification actions
- Implement approve/reject/request-more-info only if backend supports these exact transitions.
- Require reason where policy/API requires it.
- Test audit trail and unauthorized actions.

### CP-92 — Worker management list
- Display/search/filter worker records.
- Mask sensitive fields unless permission allows access.
- Test tenant/role restrictions.

### CP-93 — Worker profile and KYC review
- Display document status and review evidence.
- Do not expose documents to unauthorized roles.
- Test signed URL/access expiry if used.

### CP-94 — Worker verification decisions
- Implement only backend-supported review decisions and reason codes.
- Preserve audit history.
- Test approve/reject/resubmit flows.

### CP-95 — Shift management list
- Display all admin-visible shifts and filters.
- Test status and date filters.

### CP-96 — Shift detail and intervention
- Display full shift lifecycle and audit data.
- Add intervention actions only where backend explicitly supports them.
- Test invalid state transitions.

### CP-97 — Attendance monitoring
- Display check-in/out and verification states from backend.
- Avoid treating raw location as proof unless approved backend logic does so.
- Test data freshness and dispute states.

### CP-98 — Attendance dispute review
- Implement evidence review and resolution only if backend supports it.
- Preserve original evidence and audit trail.
- Test resolution permissions and history.

### CP-99 — Payment operations overview
- Display payment records and provider references.
- Do not expose secrets or full payment credentials.
- Test status consistency.

### CP-100 — Wallet and ledger explorer
- Display ledger entries, references, and supported filters.
- Do not mutate ledger entries from the frontend.
- Test pagination and amount precision.

### CP-101 — Reconciliation view
- Show backend reconciliation results and unmatched states if available.
- Never silently alter balances.
- Test missing/mismatched record display.

### CP-102 — Refund and adjustment actions
- Implement only explicit backend actions and permissions.
- Require confirmation and reason; show immutable audit result.
- Test idempotency and failure states.

### CP-103 — Fraud/risk review queue
- Display only backend-generated risk flags and explanations.
- Do not invent risk scores or make automated decisions in the frontend.
- Test queue filters and review state.

### CP-104 — Admin audit log
- Display actor, action, entity, timestamp, and details returned by backend.
- Do not allow editing/deleting audit records.
- Test pagination and access controls.

### CP-105 — Admin notifications
- Display operational alerts and unread/read state if supported.
- Test deep links and permission-aware content.

### CP-106 — Admin settings and configuration
- Expose only approved, backend-supported settings.
- Avoid editing secrets or runtime configuration in the browser.
- Test validation and permission boundaries.

### CP-107 — Admin user and role management
- Implement only if backend supports it.
- Prevent privilege escalation and self-lockout.
- Test role matrix and audit logging.

### CP-108 — Admin app integration QA
- Test admin login, employer review, worker KYC review, shift monitoring, attendance review, ledger, reconciliation, and audit log where available.
- Run lint/type-check/tests/build.
- Produce admin QA report.

## Phase 5 — Cross-application integration and release readiness

### CP-109 — End-to-end identity and role flow
- Verify employer, worker, and admin identities remain separated.
- Test wrong-role access and session isolation across apps.

### CP-110 — Cross-app shift lifecycle
- Verify employer creates/publishes a shift, worker discovers/applies, employer assigns, and both sides see consistent states.
- Use test data and actual APIs.
- Document backend gaps.

### CP-111 — Attendance lifecycle integration
- Verify employer QR issuance, worker scan, backend validation, check-in/out, and employer/admin visibility.
- Confirm token expiry and replay protection from backend.
- Do not resolve conflicting QR rules without approval.

### CP-112 — Payment lifecycle integration
- Verify top-up/checkout/ledger/payment status flow using provider test mode where available.
- Confirm no client-side success assumptions.
- Document unsupported/refund/reconciliation cases.

### CP-113 — Realtime updates
- Integrate verified socket/SSE/polling events.
- Handle reconnect, duplicate events, ordering, and stale data.
- Test network interruption.

### CP-114 — File upload and document access
- Verify signed upload/download flows, file limits, type validation, and access controls.
- Test unauthorized and expired links.

### CP-115 — Security review
- Review XSS, CSRF, token handling, secrets, unsafe redirects, file upload, sensitive logging, authorization assumptions, and dependency vulnerabilities.
- Fix frontend issues; report backend issues without modifying backend unless approved.

### CP-116 — Accessibility review
- Check keyboard navigation, focus, labels, contrast, touch targets, screen-reader semantics, reduced motion, and error announcements.
- Fix issues within scope.

### CP-117 — Responsive and device testing
- Test web breakpoints and supported mobile devices.
- Test Android/iOS behaviour where devices/simulators are available.
- Record untested environments honestly.

### CP-118 — Performance review
- Check bundle size, route loading, image optimisation, list rendering, caching, and unnecessary requests.
- Optimise without changing product behaviour.
- Record before/after measurements where possible.

### CP-119 — Error and observability review
- Ensure safe client error reporting and useful user-facing recovery.
- Never log tokens, OTPs, identity documents, or payment secrets.
- Test production-like error handling.

### CP-120 — Automated test coverage
- Add/complete unit, component, integration, and E2E tests for critical journeys.
- Use deterministic test data and safe test credentials.
- Report coverage accurately; do not chase a percentage by adding meaningless tests.

### CP-121 — Build and environment verification
- Verify development, test, and production environment variable names and examples.
- Do not put real secrets in repository.
- Run clean builds for all apps.

### CP-122 — Documentation and developer handover
- Update setup, run, test, build, environment, architecture, API mapping, known gaps, and troubleshooting documentation.
- Ensure commands match actual repository.
- Have a new developer follow the instructions if practical.

### CP-123 — Final product acceptance review
- Review all traceability rows and checkpoint statuses.
- List implemented, tested, blocked, deferred, and not-started features.
- Provide screenshots and a final QA report.
- Do not claim production readiness if critical flows remain blocked.

### CP-124 — Release approval gate
- Present a release checklist, known risks, migration/configuration requirements, rollback plan, and proposed deployment steps.
- Do not commit, push, or deploy automatically.
- Ask separately for explicit Git approval and deployment approval.
- After user approval, execute only the specifically approved action.

---

# 4. Required progress files

Maintain these files throughout implementation:

- `docs/FRONTEND_PROGRESS.md` — checkpoint status, date, summary, approval state.
- `docs/FRONTEND_API_MAPPING.md` — verified frontend-to-backend API contract mapping.
- `docs/FRONTEND_REQUIREMENTS_TRACEABILITY.md` — requirement-to-screen/API/test mapping.
- `docs/FRONTEND_GAPS_AND_DECISIONS.md` — blockers, conflicts, unresolved decisions.
- `docs/FRONTEND_QA_REPORT.md` — test commands, results, defects, and environment.
- `docs/FRONTEND_ARCHITECTURE.md` — approved app boundaries and structure.

Do not overwrite unrelated documentation. Preserve user edits and existing history.

---

# 5. First-run instruction

**Start with CP-01 only.** Do not create pages, components, or new apps during the first run. The first response must be an audit plan and repository findings. If a required source (such as the documentation ZIP or backend directory) is not present in the workspace, say exactly what is missing and continue only with what can be verified.

After CP-01, stop and request approval. The user may approve, reject, or ask for changes. Only then proceed to CP-02.
