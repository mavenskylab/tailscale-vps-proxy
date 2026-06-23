type AppInput = {
  stage?: string
}

type SstConfig = {
  app(input?: AppInput): Record<string, unknown>
  run(): Promise<unknown>
}

declare const $config: (config: SstConfig) => SstConfig

export default $config({
  app(input) {
    const isPermanentStage = input?.stage === 'prod'

    return {
      name: 'tailscale-vps-proxy',
      home: 'aws',
      removal: isPermanentStage ? 'retain' : 'remove',
      protect: isPermanentStage,
    }
  },
  async run() {
    const infra = await import('./apps/infra/src/index')

    return infra.build()
  },
})
