# AlwaysNear CDK

Per BlueFin policy, infrastructure changes are **never** run from a pipeline. Deploy this stack manually from your workstation.

## One-time setup

Create the two referenced secrets in SSM Parameter Store as `SecureString` (region matches `config.json`):

```bash
# Generate VAPID keys (any laptop with node):
npx web-push generate-vapid-keys --json

# Then put the parameter:
aws ssm put-parameter \
  --name /alwaysnear/production/vapid \
  --type SecureString \
  --value '{"publicKey":"...","privateKey":"..."}'

# Google OAuth client (from console.cloud.google.com → OAuth 2.0 Client IDs):
aws ssm put-parameter \
  --name /alwaysnear/production/google-oauth \
  --type SecureString \
  --value '{"clientId":"...","clientSecret":"..."}'
```

You also need a us-east-1 ACM cert covering `{spaDomain}` and `auth.{spaDomain}` (with its Route53 validation records), so you need credentials with ACM + Route53 + SSM Parameter Store permissions.

With a shared identity pool (see the context keys below), only `{spaDomain}` is needed on the cert, and the Google OAuth parameter above is not needed: the pool's Google IdP belongs to the owning stack, and this stack does not read the parameter. The VAPID parameter is still required.

## Deploy

Deployment configuration is kept outside this repo. To deploy the stack yourself, run CDK with the context below (build the frontend bundle and Lambda code separately and publish them to the stack's S3 bucket and Lambda function).

Calling CDK directly, the context is:

```bash
cd cdk
dotnet build
npx aws-cdk@latest deploy \
  -c env=production \
  -c domain=alwaysnear.example.com \
  -c subdomainPrefix=alwaysnear \
  -c rootDomain=example.com \
  -c region=ap-southeast-2 \
  -c accountId=<account> \
  -c certArnUsEast1=<acm arn> \
  -c googleOauthSecretName=alwaysnear/{env}/google-oauth \
  -c vapidSecretName=alwaysnear/{env}/vapid \
  -c vapidSubject=mailto:you@example.com \
  -c identityUserPoolId=<shared user pool id> \
  -c identityDomain=<shared hosted UI domain> \
  -c rootDomainHostedZoneId=<route53 zone id>
```

`identityUserPoolId` and `identityDomain` are optional and must be given together or not at all. Delete both lines unless you are deploying against a shared pool. With both set, this stack imports the existing pool and uses `identityDomain` as the hosted UI domain (e.g. `auth.example.com`), and creates no pool, Google IdP or Hosted UI domain. The external pool must already have a Google identity provider named `Google`, because the app client lists it as a supported provider.

## App updates

After the stack exists, Lambda code and the frontend bundle can be updated without touching infra. The deploying identity needs: `lambda:UpdateFunctionCode`, `s3:PutObject` + `s3:DeleteObject` on the frontend bucket, `cloudfront:CreateInvalidation`, `cloudformation:DescribeStacks`, `ssm:GetParameter` on the VAPID parameter, plus `kms:Decrypt` scoped via `kms:ViaService = ssm.<region>.amazonaws.com`.
