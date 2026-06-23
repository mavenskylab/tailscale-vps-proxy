#!/usr/bin/env bun

const awsRegionPattern = /^[a-z]{2}(?:-[a-z]+)+-\d$/

const regions = (Bun.env.AWS_REGIONS ?? 'eu-west-1')
  .split(',')
  .map((region) => region.trim())
  .filter((region, index, allRegions) => {
    return region && allRegions.indexOf(region) === index
  })

const homeRegion = regions[0]

if (!homeRegion || !awsRegionPattern.test(homeRegion)) {
  console.error('AWS_REGIONS must start with a valid AWS region like eu-west-1')
  process.exit(1)
}

const env = Object.fromEntries(
  Object.entries(Bun.env).filter(([key]) => key !== 'AWS_DEFAULT_REGION'),
) as Record<string, string>

env.AWS_REGION = homeRegion

const child = Bun.spawn(['bunx', 'sst', ...Bun.argv.slice(2)], {
  env,
  stdin: 'inherit',
  stdout: 'inherit',
  stderr: 'inherit',
})

process.exit(await child.exited)
