const AWS = require('aws-sdk');
const ec2 = new AWS.EC2();
const ssm = new AWS.SSM();
exports.handler = async (event) => {
  const body = (event.body && typeof event.body === 'string') ? JSON.parse(event.body) : event;
  const requester = body.requester || 'unknown';
  try {
    const param = await ssm.getParameter({ Name: process.env.AMI_SSM_PARAM }).promise();
    const amiId = param.Parameter.Value;
    const fsxDns = process.env.FSX_DNS || '';
    const sharePath = `\\\\${fsxDns}\\users\\${requester}`;
    const userData = `#ps1_sysnative Write-Host "Mapping ${sharePath}"`;
    const params = {
      ImageId: amiId,
      InstanceType: 't3.large',
      MinCount: 1,
      MaxCount: 1,
      SubnetId: process.env.DEFAULT_SUBNET,
      SecurityGroupIds: [process.env.INSTANCE_SG],
      InstanceMarketOptions: { MarketType: 'spot' },
      TagSpecifications: [{ ResourceType: 'instance', Tags: [{ Key: 'LabEc2VDI', Value: 'true' }, { Key: 'Requester', Value: requester }] }],
      UserData: Buffer.from(userData).toString('base64')
    };
    const run = await ec2.runInstances(params).promise();
    return {
      statusCode: 200,
      headers: {
        "Access-Control-Allow-Origin": process.env.ALLOWED_ORIGIN || "*",
        "Access-Control-Allow-Headers": "Content-Type,X-Amz-Date,Authorization,X-Api-Key",
        "Access-Control-Allow-Methods": "OPTIONS,POST"
      },
      body: JSON.stringify({ instanceId: run.Instances[0].InstanceId })
    };
  } catch (e) {
    console.error(e);
    return {
      statusCode: 500,
      headers: {
        "Access-Control-Allow-Origin": process.env.ALLOWED_ORIGIN || "*",
        "Access-Control-Allow-Headers": "Content-Type,X-Amz-Date,Authorization,X-Api-Key",
        "Access-Control-Allow-Methods": "OPTIONS,POST"
      },
      body: JSON.stringify({ error: e.message })
    };
  }
};
