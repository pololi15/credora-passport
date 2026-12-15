"""Render a project-specific IAM policy using verified CloudFormation outputs."""
import argparse
import json
import re
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument("--role", required=True)
parser.add_argument("--api", required=True)
parser.add_argument("--bucket", required=True)
args = parser.parse_args()
role = re.fullmatch(r"arn:aws:iam::(\d{12}):role/credora-hackathon-RuntimeRole-[A-Za-z0-9]+", args.role, re.I)
if not role or not re.fullmatch(r"[a-z0-9]{10}", args.api) or not re.fullmatch(r"credora-hackathon-artifacts-artifacts-[a-z0-9]+", args.bucket):
    parser.error("Check the physical IDs against the two project stacks.")
account = role.group(1)
region = "us-east-1"
cf = f"arn:aws:cloudformation:{region}:{account}:stack/"
api = f"arn:aws:apigateway:{region}::/apis/{args.api}"
bucket = f"arn:aws:s3:::{args.bucket}"
function = f"arn:aws:lambda:{region}:{account}:function:credora-hackathon-passport"
policy = {"Version": "2012-10-17", "Statement": []}

def allow(sid, actions, resources, condition=None):
    statement = dict(Sid=sid, Effect="Allow", Action=actions.split(), Resource=resources)
    if condition:
        statement["Condition"] = condition
    policy["Statement"].append(statement)

allow("ReadPlan", "freetier:GetAccountPlanState", "*")
allow("InspectProjectStacks", "cloudformation:DescribeStacks cloudformation:DescribeStackResources cloudformation:DescribeStackEvents cloudformation:GetTemplate cloudformation:ListStackResources", [cf+"credora-hackathon/*",cf+"credora-hackathon-artifacts/*"])
allow("ReviewApplicationChanges", "cloudformation:CreateChangeSet cloudformation:DescribeChangeSet cloudformation:ExecuteChangeSet cloudformation:DeleteChangeSet cloudformation:TagResource cloudformation:UntagResource", cf+"credora-hackathon/*")
allow("TransformSAM", "cloudformation:CreateChangeSet", f"arn:aws:cloudformation:{region}:aws:transform/Serverless-2016-10-31")
allow("ReadPackagingBucket", "s3:GetBucketLocation", bucket)
allow("ReadPackagingIndex", "s3:ListBucket", bucket, {"StringLike":{"s3:prefix":["builds","builds/*"]}})
allow("UploadBuild", "s3:PutObject s3:GetObject s3:AbortMultipartUpload s3:ListMultipartUploadParts",bucket+"/builds/*")
allow("ManageApplicationFunction", "lambda:CreateFunction lambda:GetFunction lambda:GetFunctionConfiguration lambda:UpdateFunctionCode lambda:UpdateFunctionConfiguration lambda:DeleteFunction lambda:GetFunctionConcurrency lambda:PutFunctionConcurrency lambda:DeleteFunctionConcurrency lambda:GetPolicy lambda:AddPermission lambda:RemovePermission lambda:ListTags lambda:TagResource lambda:UntagResource",function)
allow("UseLambdaRole", "iam:PassRole", args.role, {"StringEquals":{"iam:PassedToService":"lambda.amazonaws.com"}})
allow("InspectOwnRole","iam:GetRole iam:GetRolePolicy",args.role)
allow("ReadApplicationApi","apigateway:GET",api)
allow("ManageIntegrationRouteAndStage","apigateway:GET apigateway:POST apigateway:PATCH apigateway:DELETE",[api+"/integrations",api+"/integrations/*",api+"/routes",api+"/routes/*",api+"/stages",api+"/stages/$default"])
allow("TagApplicationStage","apigateway:PUT apigateway:DELETE apigateway:GET",f"arn:aws:apigateway:{region}::/tags/arn%3Aaws%3Aapigateway%3A{region}%3A%3A%2Fapis%2F{args.api}%2Fstages%2F%24default")
allow("ConfigureStandardProviderKey", "ssm:PutParameter",f"arn:aws:ssm:{region}:{account}:parameter/credora/hackathon/etherscan-api-key")
output = Path(__file__).with_name("CredoraDespliegue.json")
output.write_text(json.dumps(policy,indent=2)+"\n")
output.chmod(0o600)
print("Generated CredoraDespliegue.json for administrator review.")
