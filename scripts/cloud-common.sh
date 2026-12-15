#!/usr/bin/env bash
# Source only from deployment and cleanup scripts.
set -euo pipefail
export SAM_CLI_TELEMETRY=0 AWS_PAGER=""
: "${AWS_REGION:?Indica la región autorizada.}"
: "${CREDORA_ACCOUNT_ID:?Indica localmente el ID de la cuenta autorizada.}"
[[ "$CREDORA_ACCOUNT_ID" =~ ^[0-9]{12}$ ]] || exit 1
stack=credora-hackathon
artifacts="${stack}-artifacts"
identity=$(aws sts get-caller-identity --query '[Account,Arn]' --output text)
read -r account principal <<<"$identity"
[[ "$account" == "$CREDORA_ACCOUNT_ID" && "$principal" != *:root ]] || {
  echo 'Cuenta o identidad no autorizada.' >&2
  exit 1
}
stack_status() {
  local response
  if response=$(aws cloudformation describe-stacks --stack-name "$1" --output json 2>&1); then
    if ! jq -e '.Stacks[0].Tags | any(.Key == "Project" and .Value == "CredoraPassport")' <<<"$response" >/dev/null; then
      echo 'El stack existente carece de la etiqueta de propiedad esperada.' >&2
      return 1
    fi
    jq -r '.Stacks[0].StackStatus' <<<"$response"
  elif [[ "$response" == *ValidationError* && "$response" == *'does not exist'* ]]; then
    echo ABSENT
  else
    echo 'No se pudo comprobar el estado del stack.' >&2
    return 1
  fi
}
artifact_bucket() {
  aws cloudformation describe-stacks --stack-name "$artifacts" --query 'Stacks[0].Outputs[?OutputKey==`ArtifactBucket`].OutputValue | [0]' --output text
}
