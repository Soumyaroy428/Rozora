# Deployment and Environment Strategy

## Environments
- Local: Docker Compose and sandbox provider credentials.
- CI: ephemeral test database/Redis and mocked provider adapters.
- Staging: isolated cloud resources and provider sandbox.
- Production: approved accounts, secrets, monitoring, backups and access controls.

## Suggested topology
- Worker mobile: Expo EAS build pipeline.
- Employer/admin web: managed Next.js hosting or container deployment.
- Fastify API: independently deployable service.
- BullMQ worker: separate process/service from API.
- PostgreSQL with PostGIS: managed PostgreSQL that explicitly supports required extensions.
- Redis: managed Redis with persistence/availability configuration.
- Object storage: private Cloudflare R2 bucket.
- Edge: Cloudflare DNS/WAF where appropriate.

The original architecture suggests Mumbai (`ap-south-1`). Confirm data residency, latency, provider requirements and hosting availability before selecting services.

## Release process
1. Merge reviewed code.
2. CI lint/typecheck/unit/integration/build.
3. Deploy to staging.
4. Apply backward-compatible migrations.
5. Run smoke tests and provider sandbox checks.
6. Obtain release approval.
7. Deploy production using controlled rollout.
8. Monitor release metrics.
9. Roll back application if needed; use forward-fix or documented database rollback strategy.

## Database migrations
Use expand-and-contract migrations for production. Back up before destructive changes. Do not run destructive migration automatically during application startup.

## Production safety
No production secrets in repository. Require MFA for cloud accounts. Restrict network access. Use least-privilege service identities. Verify backups and rollback procedures before first launch.
