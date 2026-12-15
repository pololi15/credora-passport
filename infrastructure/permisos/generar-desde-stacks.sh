#!/usr/bin/env bash
set -euo pipefail
umask 077
here=$(cd "$(dirname "$0")" && pwd)
export AWS_EC2_METADATA_DISABLED=true AWS_REGION=us-east-1 AWS_PAGER=""
export AWS_PROFILE="${AWS_PROFILE:-credora}"
aws="${AWS_CLI_BIN:-aws}"
identity=$("$aws" sts get-caller-identity --query Arn --output text)
[[ "$identity" == arn:aws:iam::*:user/credora-deploy ]] || exit 1
outputs() {
    "$aws" cloudformation describe-stacks --stack-name "$1" --output json | jq -ec '
    .Stacks[0] | select(.StackStatus == "CREATE_COMPLETE" or .StackStatus == "UPDATE_COMPLETE")
    | select((.RoleARN // "") == "")
    | select(.Tags | any(.Key=="Project" and .Value=="CredoraPassport") and any(.Key=="Environment" and .Value=="hackathon"))
    | .Outputs | map({key:.OutputKey,value:.OutputValue}) | from_entries'
}
artifact=$(outputs credora-hackathon-artifacts)
core=$(outputs credora-hackathon)
role=$(jq -er .RuntimeRoleArn <<<"$core")
[[ "${role%:role/*}" == "${identity%:user/*}" ]] || exit 1
python3 "$here/render.py" --role "$role" --api "$(jq -er .HttpApiId <<<"$core")" --bucket "$(jq -er .ArtifactBucket <<<"$artifact")"
