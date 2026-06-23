import type { TailscaleRuntimeConfig } from './tailscale'

const envLine = (name: string, value: string) => `${name}=${value}`

export function renderUserData(config: TailscaleRuntimeConfig) {
  const envFile = [
    envLine('TS_CLIENT_ID', config.clientId),
    envLine('TS_CLIENT_SECRET', config.clientSecret),
    envLine('TS_EXTRA_ARGS', config.extraArgs),
    envLine('TS_HOSTNAME', config.hostname),
    envLine('TS_STATE_DIR', config.stateDir),
    envLine('TS_ACCEPT_DNS', config.acceptDns),
    envLine('TS_USERSPACE', config.userspace),
  ].join('\n')

  return `#!/bin/bash
set -euxo pipefail

dnf update -y
dnf install -y docker

systemctl enable --now docker
modprobe tun || true

cat >/etc/sysctl.d/99-tailscale-exit-node.conf <<'SYSCTL'
net.ipv4.ip_forward = 1
net.ipv6.conf.all.forwarding = 1
SYSCTL
sysctl --system

mkdir -p /var/lib/tailscale /etc/tailscale
chmod 700 /var/lib/tailscale /etc/tailscale

cat >/etc/tailscale/container.env <<'TAILSCALE_ENV'
${envFile}
TAILSCALE_ENV
chmod 600 /etc/tailscale/container.env

docker rm -f tailscale || true
docker pull tailscale/tailscale:latest
docker run -d \\
  --name tailscale \\
  --network=host \\
  --device=/dev/net/tun:/dev/net/tun \\
  --cap-add=NET_ADMIN \\
  --cap-add=NET_RAW \\
  --restart=unless-stopped \\
  --env-file /etc/tailscale/container.env \\
  -v /var/lib/tailscale:/var/lib/tailscale \\
  tailscale/tailscale:latest
`
}
