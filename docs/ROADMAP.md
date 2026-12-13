# Architect 2.0 Roadmap

Capabilities shown behind feature flags and `<RoadmapCard>` in `showcase` mode (`v0.1-showcase`):

## Execution & Sandboxes (`src/lib/flags.ts`)
- **Firecracker MicroVM Sandboxes**: Per-tenant kernel-isolated Linux sandboxes (E2B initially, self-hosted pool long-term) for running backend Python/LangGraph/CrewAI servers alongside Vite/Next frontends.
- **Egress Secret Proxy**: Envoy/Caddy gateway injecting API secrets on outbound provider requests so sandboxes never hold raw credentials.

## Collaboration & Hosting
- **Team Collaboration**: Shared multi-user workspaces, inline review comments, and role-based lens defaults backed by Supabase Realtime & Postgres RLS.
- **Billing & Usage Metering**: Organization token quotas, seat billing, and provider spend alerts.
- **Managed Edge Deployments**: One-click deploys to production CDN edge hosts with custom domains and SSL.

## GitHub App Integration
- **Real Repository Sync**: Short-lived GitHub App installation tokens, automated work-branch commits per verified harness turn, and PR creation/merge webhooks.
