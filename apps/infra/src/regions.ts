export const regionResourceName = (region: string) => region.replaceAll('-', '')

export const regionCidrBlock = (index: number) => `10.${index}.0.0/16`

export const publicSubnetCidrBlock = (index: number) => `10.${index}.1.0/24`
