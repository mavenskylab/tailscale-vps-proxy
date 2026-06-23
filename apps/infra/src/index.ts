import * as aws from '@pulumi/aws'

import { env } from './env'
import {
  publicSubnetCidrBlock,
  regionCidrBlock,
  regionResourceName,
} from './regions'
import { tailscaleRuntimeConfig } from './tailscale'
import { renderUserData } from './user-data'

const commonTags = {
  Project: 'tailscale-vps-proxy',
  ManagedBy: 'sst',
}

export function build() {
  const nodes: Record<
    string,
    {
      instanceId: aws.ec2.Instance['id']
      publicIp: aws.ec2.Instance['publicIp']
    }
  > = {}

  env.AWS_REGIONS.forEach((region, index) => {
    const name = regionResourceName(region)
    const provider = new aws.Provider(`${name}Provider`, {
      region: region as aws.Region,
    })
    const providerOptions = { provider }
    const tags = {
      ...commonTags,
      Region: region,
    }

    const vpc = new aws.ec2.Vpc(
      `${name}Vpc`,
      {
        cidrBlock: regionCidrBlock(index),
        enableDnsHostnames: true,
        enableDnsSupport: true,
        tags: {
          ...tags,
          Name: `tailscale-exit-${region}`,
        },
      },
      providerOptions,
    )

    const internetGateway = new aws.ec2.InternetGateway(
      `${name}InternetGateway`,
      {
        vpcId: vpc.id,
        tags,
      },
      providerOptions,
    )

    const publicSubnet = new aws.ec2.Subnet(
      `${name}PublicSubnet`,
      {
        vpcId: vpc.id,
        cidrBlock: publicSubnetCidrBlock(index),
        mapPublicIpOnLaunch: true,
        tags: {
          ...tags,
          Name: `tailscale-exit-${region}-public`,
        },
      },
      providerOptions,
    )

    const routeTable = new aws.ec2.RouteTable(
      `${name}PublicRouteTable`,
      {
        vpcId: vpc.id,
        routes: [
          {
            cidrBlock: '0.0.0.0/0',
            gatewayId: internetGateway.id,
          },
        ],
        tags,
      },
      providerOptions,
    )

    new aws.ec2.RouteTableAssociation(
      `${name}PublicRouteTableAssociation`,
      {
        routeTableId: routeTable.id,
        subnetId: publicSubnet.id,
      },
      providerOptions,
    )

    const securityGroup = new aws.ec2.SecurityGroup(
      `${name}SecurityGroup`,
      {
        description: `Tailscale exit node ${region}`,
        vpcId: vpc.id,
        ingress: env.EXIT_NODE_ENABLE_SSH
          ? [
              {
                cidrBlocks: ['0.0.0.0/0'],
                description: 'SSH',
                fromPort: 22,
                protocol: 'tcp',
                toPort: 22,
              },
            ]
          : [],
        egress: [
          {
            cidrBlocks: ['0.0.0.0/0'],
            description: 'All outbound IPv4',
            fromPort: 0,
            protocol: '-1',
            toPort: 0,
          },
          {
            ipv6CidrBlocks: ['::/0'],
            description: 'All outbound IPv6',
            fromPort: 0,
            protocol: '-1',
            toPort: 0,
          },
        ],
        tags,
      },
      providerOptions,
    )

    const role = new aws.iam.Role(
      `${name}Role`,
      {
        assumeRolePolicy: JSON.stringify({
          Version: '2012-10-17',
          Statement: [
            {
              Effect: 'Allow',
              Principal: {
                Service: 'ec2.amazonaws.com',
              },
              Action: 'sts:AssumeRole',
            },
          ],
        }),
        tags,
      },
      providerOptions,
    )

    new aws.iam.RolePolicyAttachment(
      `${name}SsmPolicyAttachment`,
      {
        role: role.name,
        policyArn: 'arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore',
      },
      providerOptions,
    )

    const instanceProfile = new aws.iam.InstanceProfile(
      `${name}InstanceProfile`,
      {
        role: role.name,
        tags,
      },
      providerOptions,
    )

    const ami =
      env.EXIT_NODE_AMI_ID ??
      aws.ec2.getAmiOutput(
        {
          mostRecent: true,
          owners: ['amazon'],
          filters: [
            {
              name: 'name',
              values: ['al2023-ami-2023.*-kernel-6.1-arm64'],
            },
            {
              name: 'architecture',
              values: ['arm64'],
            },
            {
              name: 'root-device-type',
              values: ['ebs'],
            },
            {
              name: 'virtualization-type',
              values: ['hvm'],
            },
          ],
        },
        providerOptions,
      ).id

    const instance = new aws.ec2.Instance(
      `${name}ExitNode`,
      {
        ami,
        instanceType: env.EXIT_NODE_INSTANCE_TYPE,
        iamInstanceProfile: instanceProfile.name,
        subnetId: publicSubnet.id,
        vpcSecurityGroupIds: [securityGroup.id],
        associatePublicIpAddress: true,
        userData: renderUserData(tailscaleRuntimeConfig(env, region)),
        rootBlockDevice: {
          volumeSize: 8,
          volumeType: 'gp3',
        },
        tags: {
          ...tags,
          Name: `${env.EXIT_NODE_HOSTNAME_PREFIX}-${region}`,
        },
      },
      {
        ...providerOptions,
        additionalSecretOutputs: ['userData'],
      },
    )

    let publicIp = instance.publicIp

    if (env.EXIT_NODE_USE_ELASTIC_IP) {
      const elasticIp = new aws.ec2.Eip(
        `${name}ElasticIp`,
        {
          domain: 'vpc',
          tags,
        },
        providerOptions,
      )

      new aws.ec2.EipAssociation(
        `${name}ElasticIpAssociation`,
        {
          allocationId: elasticIp.id,
          instanceId: instance.id,
        },
        providerOptions,
      )

      publicIp = elasticIp.publicIp
    }

    nodes[region] = {
      instanceId: instance.id,
      publicIp,
    }
  })

  return {
    nodes,
  }
}
