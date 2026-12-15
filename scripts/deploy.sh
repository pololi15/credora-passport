#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
case "${1:-}" in bootstrap|preview|apply) ;; *) echo 'Uso: scripts/deploy.sh bootstrap|preview|apply'; exit 2 ;; esac
change_file=.aws-sam/credora-change-set
if [[ "$1" == preview ]]; then
  # A failed preview must never leave an older change set ready to execute.
  rm -f -- "$change_file"
fi
source scripts/cloud-common.sh
: "${CREDORA_SERVICES_CONFIRMED:?Confirma la elegibilidad regional de los recursos y el rol IAM previsto.}"
[[ "$CREDORA_SERVICES_CONFIRMED" == yes ]] || exit 1
if plan=$(aws freetier get-account-plan-state --region us-east-1 --output json 2>/dev/null); then
  jq -e --arg acct "$account" '.accountId == $acct and .accountPlanType == "FREE" and .accountPlanStatus == "ACTIVE" and .accountPlanRemainingCredits.unit == "USD" and .accountPlanRemainingCredits.amount > 0' <<<"$plan" >/dev/null || {
    echo 'El plan comprobado impide el despliegue con USD 0 reales.' >&2
    exit 1
  }
elif [[ "${CREDORA_FREE_PLAN_CONFIRMED:-}" != console ]]; then
  echo 'Free Tier no respondió. Verifica plan Free activo, vigencia y saldo en Billing antes de continuar.' >&2
  exit 1
fi
state=$(stack_status "$artifacts")
if [[ "$1" == bootstrap ]]; then
  if [[ "$state" == ABSENT ]]; then
    aws cloudformation create-stack --stack-name "$artifacts" --template-body file://infrastructure/artifacts.yaml --tags Key=Project,Value=CredoraPassport Key=Environment,Value=hackathon >/dev/null
    aws cloudformation wait stack-create-complete --stack-name "$artifacts"
  elif [[ "$state" != CREATE_COMPLETE ]]; then
    echo 'Revisa el estado del stack de artefactos antes de continuar.' >&2
    exit 1
  fi
  echo 'Bucket privado de artefactos preparado.'
  exit
fi
[[ "$state" == CREATE_COMPLETE ]] || { echo 'Falta el bucket de artefactos del proyecto.' >&2; exit 1; }
if [[ "$1" == preview ]]; then
  state=$(stack_status "$stack")
  case "$state" in
    ABSENT|REVIEW_IN_PROGRESS) kind=CREATE ;;
    CREATE_COMPLETE|UPDATE_COMPLETE|UPDATE_ROLLBACK_COMPLETE) kind=UPDATE ;;
    *) echo 'Estado del stack incompatible con un cambio.' >&2; exit 1 ;;
  esac
  npm run build
  sam validate --lint --region "$AWS_REGION" --template-file infrastructure/template.yaml
  sam build --template-file infrastructure/template.yaml
  sam package --region "$AWS_REGION" --template-file .aws-sam/build/template.yaml --s3-bucket "$(artifact_bucket)" --s3-prefix builds --output-template-file .aws-sam/packaged.yaml --no-progressbar >/dev/null
  change="credora-$(date -u +%Y%m%dT%H%M%SZ)-$$"
  aws cloudformation create-change-set --stack-name "$stack" --change-set-name "$change" --change-set-type "$kind" \
    --capabilities CAPABILITY_IAM --template-body file://.aws-sam/packaged.yaml \
    --parameters "ParameterKey=EnableProvider,ParameterValue=${ENABLE_PROVIDER:-false}" "ParameterKey=ReservedConcurrency,ParameterValue=${RESERVED_CONCURRENCY:-2}" \
    --tags Key=Project,Value=CredoraPassport Key=Environment,Value=hackathon >/dev/null
  aws cloudformation wait change-set-create-complete --stack-name "$stack" --change-set-name "$change"
  aws cloudformation describe-change-set --stack-name "$stack" --change-set-name "$change" --query 'Changes[].ResourceChange.[Action,ResourceType,LogicalResourceId,Replacement]' --output table
  echo "$change" > "$change_file"
  echo 'Revisa los recursos y reemplazos del conjunto de cambios antes de aplicarlo.'
else
  change=$(cat "$change_file")
  [[ "$change" =~ ^credora-[0-9]{8}T[0-9]{6}Z-[0-9]+$ ]] || exit 1
  details=$(aws cloudformation describe-change-set --stack-name "$stack" --change-set-name "$change" --output json)
  jq -e '.ExecutionStatus == "AVAILABLE" and (.Tags | any(.Key == "Project" and .Value == "CredoraPassport") and any(.Key == "Environment" and .Value == "hackathon"))' <<<"$details" >/dev/null
  state=$(aws cloudformation describe-stacks --stack-name "$stack" --query 'Stacks[0].StackStatus' --output text)
  aws cloudformation execute-change-set --stack-name "$stack" --change-set-name "$change"
  rm -f -- "$change_file"
  if [[ "$state" == REVIEW_IN_PROGRESS ]]; then action=stack-create-complete; else action=stack-update-complete; fi
  aws cloudformation wait "$action" --stack-name "$stack"
  aws cloudformation describe-stacks --stack-name "$stack" --query 'Stacks[0].Outputs[?OutputKey==`PublicOrigin`].OutputValue | [0]' --output text
fi
