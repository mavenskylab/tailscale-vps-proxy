#!/usr/bin/env bun

const packageManagerUserAgent = Bun.env.npm_config_user_agent
const isBunInstall =
  !packageManagerUserAgent || packageManagerUserAgent.startsWith('bun/')

if (!Bun.version || !isBunInstall) {
  console.error('This project must be installed using Bun.')
  process.exit(1)
}
