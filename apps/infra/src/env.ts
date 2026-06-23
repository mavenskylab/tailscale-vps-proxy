import { z } from 'zod'

const awsRegionPattern = /^[a-z]{2}(?:-[a-z]+)+-\d$/

const parseCommaSeparatedList = (value: string) => {
  const seen = new Set<string>()
  const items: string[] = []

  for (const item of value.split(',')) {
    const trimmed = item.trim()

    if (trimmed && !seen.has(trimmed)) {
      seen.add(trimmed)
      items.push(trimmed)
    }
  }

  return items
}

const commaSeparatedList = z.string().transform(parseCommaSeparatedList)

const awsRegions = commaSeparatedList.pipe(
  z
    .array(
      z
        .string()
        .regex(awsRegionPattern, 'Expected an AWS region like eu-west-1'),
    )
    .min(1, 'AWS_REGIONS must contain at least one region'),
)

const strictBoolean = z
  .enum(['true', 'false'])
  .transform((value) => value === 'true')

const optionalString = z.preprocess(
  (value) => (value === '' ? undefined : value),
  z.string().optional(),
)

export const EnvSchema = z.object({
  AWS_REGIONS: awsRegions.default(['eu-west-1']),
  TAILSCALE_OAUTH_CLIENT_ID: z.string().min(1),
  TAILSCALE_OAUTH_CLIENT_SECRET: z.string().min(1),
  TAILSCALE_TAGS: commaSeparatedList
    .pipe(z.array(z.string().min(1)).min(1))
    .default(['tag:exit-node']),
  EXIT_NODE_INSTANCE_TYPE: z.string().min(1).default('t4g.nano'),
  EXIT_NODE_AMI_ID: optionalString,
  EXIT_NODE_HOSTNAME_PREFIX: z.string().min(1).default('ts-exit'),
  EXIT_NODE_ENABLE_SSH: strictBoolean.default(false),
  EXIT_NODE_USE_ELASTIC_IP: strictBoolean.default(true),
})

export type Env = Readonly<z.infer<typeof EnvSchema>>

type RawEnv = Record<string, string | undefined>

let cachedEnv: Env | null = null

export function parseEnv(source: RawEnv = process.env) {
  return EnvSchema.parse({
    AWS_REGIONS: source.AWS_REGIONS,
    TAILSCALE_OAUTH_CLIENT_ID: source.TAILSCALE_OAUTH_CLIENT_ID,
    TAILSCALE_OAUTH_CLIENT_SECRET: source.TAILSCALE_OAUTH_CLIENT_SECRET,
    TAILSCALE_TAGS: source.TAILSCALE_TAGS,
    EXIT_NODE_INSTANCE_TYPE: source.EXIT_NODE_INSTANCE_TYPE,
    EXIT_NODE_AMI_ID: source.EXIT_NODE_AMI_ID,
    EXIT_NODE_HOSTNAME_PREFIX: source.EXIT_NODE_HOSTNAME_PREFIX,
    EXIT_NODE_ENABLE_SSH: source.EXIT_NODE_ENABLE_SSH,
    EXIT_NODE_USE_ELASTIC_IP: source.EXIT_NODE_USE_ELASTIC_IP,
  })
}

function getEnv() {
  if (!cachedEnv) {
    cachedEnv = parseEnv()
  }

  return cachedEnv
}

export const env = new Proxy({} as Env, {
  get(_target, property) {
    return getEnv()?.[property as keyof Env]
  },
})
