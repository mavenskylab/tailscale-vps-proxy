# Tailscale VPS Proxy

SST-managed EC2 exit nodes for Tailscale, deployed one per configured AWS
region.

## Why EC2

This project uses EC2 instead of Fargate because Tailscale exit-node routing is
best run in kernel mode. Fargate does not expose `/dev/net/tun` or grant the
kernel networking capabilities needed for normal Tailscale routing, while EC2
can run the official Tailscale container with host networking and TUN access.

## Requirements

- Bun `1.3.14`
- Infisical CLI
- AWS credentials for SST/Pulumi
- A Tailscale OAuth client with permission for the configured tags
- Tailscale ACLs with `tagOwners` and `autoApprovers.exitNode` for
  `tag:exit-node`

## Infisical

Secrets are loaded from Infisical path `/apps/infra`. Run `infisical init` and
replace the placeholder `workspaceId` in `.infisical.json` before deploying.

Required secrets:

```text
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
AWS_REGIONS=eu-west-1
TAILSCALE_OAUTH_CLIENT_ID=tskey-client-...
TAILSCALE_OAUTH_CLIENT_SECRET=tskey-secret-...
```

Optional AWS credential values:

```text
AWS_SESSION_TOKEN=...
```

`AWS_SESSION_TOKEN` is required only when using temporary AWS credentials.
`AWS_REGIONS` controls both the exit-node regions and SST's home/bootstrap
region. The first region in the comma-separated list is used as the SST home
region.

Optional overrides:

```text
TAILSCALE_TAGS=tag:exit-node
EXIT_NODE_INSTANCE_TYPE=t4g.nano
EXIT_NODE_AMI_ID=
EXIT_NODE_HOSTNAME_PREFIX=ts-exit
EXIT_NODE_ENABLE_SSH=false
EXIT_NODE_USE_ELASTIC_IP=true
```

Only `AWS_REGIONS`, `TAILSCALE_OAUTH_CLIENT_ID`, and
`TAILSCALE_OAUTH_CLIENT_SECRET` are required. The optional values shown above
have application defaults and can be omitted unless you want to override them.

`AWS_REGIONS` controls how many exit nodes are created. For example,
`eu-west-1,us-east-1` creates two EC2 instances, named
`ts-exit-eu-west-1` and `ts-exit-us-east-1` by default.

## Tailscale OAuth

Create a Tailscale OAuth client in **Trust credentials** with custom scopes.
Select only:

```text
Keys -> Auth Keys -> Write
```

Do not grant `OAuth Keys`, `Devices`, `Routes`, `Policy File`, `DNS`, `Users`,
or other scopes. The deployment only needs to create auth keys so the EC2
instances can join the tailnet.

Assign the OAuth client the same tag configured in `TAILSCALE_TAGS`; by default:

```text
tag:exit-node
```

The tailnet policy must define tag ownership and exit-node auto-approval for
that tag:

```json
{
  "tagOwners": {
    "tag:exit-node": ["autogroup:admin"]
  },
  "autoApprovers": {
    "exitNode": ["tag:exit-node"]
  }
}
```

## Commands

```bash
bun install
bun run diff
bun run deploy
bun run remove
```

Local validation:

```bash
bun run typecheck
bun run biome:check
```

## Runtime

Each EC2 instance runs Docker and starts the official Tailscale container with:

- host networking
- `/dev/net/tun`
- `NET_ADMIN` and `NET_RAW`
- persistent state in `/var/lib/tailscale`
- `--advertise-exit-node`
- the configured Tailscale tags

SSH is disabled by default. Use AWS Systems Manager Session Manager for access.
Set `EXIT_NODE_ENABLE_SSH=true` only when direct SSH ingress is needed.

## Verification

After deploy, open the Tailscale admin console and confirm each node appears as
`<EXIT_NODE_HOSTNAME_PREFIX>-<region>`, advertises as an exit node, and has the
configured tag.

From a Tailscale client, select the regional exit node in the client UI or CLI.
Then verify the public IP from the client, for example:

```bash
curl https://ifconfig.me
```

With `EXIT_NODE_USE_ELASTIC_IP=true`, the egress IP is the Elastic IP attached
to the regional EC2 instance. With it set to `false`, AWS assigns a normal
public IP that may change when the instance is replaced.

## Cost Notes

The default instance type is `t4g.nano`, one instance per region in
`AWS_REGIONS`. Elastic IPs are enabled by default for stable egress. AWS may
charge for public IPv4 addresses and unattached Elastic IPs; remove the stack
when it is not needed.
