import type { Env } from './env'

export type TailscaleRuntimeConfig = {
  clientId: string
  clientSecret: string
  extraArgs: string
  hostname: string
  stateDir: string
  acceptDns: string
  userspace: string
}

export function tailscaleRuntimeConfig(env: Env, region: string) {
  return {
    clientId: env.TAILSCALE_OAUTH_CLIENT_ID,
    clientSecret: env.TAILSCALE_OAUTH_CLIENT_SECRET,
    extraArgs: [
      '--advertise-exit-node',
      `--advertise-tags=${env.TAILSCALE_TAGS.join(',')}`,
    ].join(' '),
    hostname: `${env.EXIT_NODE_HOSTNAME_PREFIX}-${region}`,
    stateDir: '/var/lib/tailscale',
    acceptDns: 'false',
    userspace: 'false',
  } satisfies TailscaleRuntimeConfig
}
