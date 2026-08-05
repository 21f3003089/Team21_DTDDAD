#!/usr/bin/env bash
set -Eeuo pipefail

usage() {
  cat <<'EOF'
Usage:
  setup-gcp-deploy.sh GCP_PROJECT_ID GCP_ZONE VM_NAME GITHUB_OWNER/REPOSITORY [BRANCH]

Example:
  ./scripts/setup-gcp-deploy.sh my-project asia-south1-a creator-vm \
    21f3003089/Team21_DTDDAD main

Run this once while signed into gcloud as a project IAM/Compute administrator.
It is safe to rerun; existing resources and IAM bindings are updated in place.
EOF
}

if [[ $# -lt 4 || $# -gt 5 ]]; then
  usage >&2
  exit 2
fi

project_id="$1"
zone="$2"
vm_name="$3"
github_repo="$4"
branch="${5:-main}"
pool_id="github-actions"
provider_id="creator-compass"
service_account_id="creator-compass-deploy"
custom_role_id="creatorCompassVmDeployer"

if [[ ! "$github_repo" =~ ^[^/[:space:]]+/[^/[:space:]]+$ ]]; then
  echo "GitHub repository must be OWNER/REPOSITORY." >&2
  exit 2
fi
for command in gcloud sed; do
  command -v "$command" >/dev/null || {
    echo "Required command not found: $command" >&2
    exit 1
  }
done

gcloud config set project "$project_id" >/dev/null
gcloud services enable \
  compute.googleapis.com iam.googleapis.com iamcredentials.googleapis.com \
  sts.googleapis.com

project_number="$(gcloud projects describe "$project_id" \
  --format='value(projectNumber)')"
service_account_email="$service_account_id@$project_id.iam.gserviceaccount.com"

if ! gcloud iam service-accounts describe "$service_account_email" >/dev/null 2>&1; then
  gcloud iam service-accounts create "$service_account_id" \
    --display-name="Creator Compass GitHub deployment"
fi

if ! gcloud iam workload-identity-pools describe "$pool_id" \
  --location=global >/dev/null 2>&1; then
  gcloud iam workload-identity-pools create "$pool_id" \
    --location=global --display-name="GitHub Actions"
fi

attribute_condition="assertion.repository == '$github_repo' && assertion.ref == 'refs/heads/$branch'"
if gcloud iam workload-identity-pools providers describe "$provider_id" \
  --workload-identity-pool="$pool_id" --location=global >/dev/null 2>&1; then
  gcloud iam workload-identity-pools providers update-oidc "$provider_id" \
    --workload-identity-pool="$pool_id" --location=global \
    --issuer-uri="https://token.actions.githubusercontent.com" \
    --attribute-mapping="google.subject=assertion.sub,attribute.repository=assertion.repository,attribute.ref=assertion.ref" \
    --attribute-condition="$attribute_condition"
else
  gcloud iam workload-identity-pools providers create-oidc "$provider_id" \
    --workload-identity-pool="$pool_id" --location=global \
    --display-name="Creator Compass GitHub provider" \
    --issuer-uri="https://token.actions.githubusercontent.com" \
    --attribute-mapping="google.subject=assertion.sub,attribute.repository=assertion.repository,attribute.ref=assertion.ref" \
    --attribute-condition="$attribute_condition"
fi

principal_set="principalSet://iam.googleapis.com/projects/$project_number/locations/global/workloadIdentityPools/$pool_id/attribute.repository/$github_repo"
gcloud iam service-accounts add-iam-policy-binding "$service_account_email" \
  --role="roles/iam.workloadIdentityUser" --member="$principal_set" >/dev/null

permissions="compute.instances.get,compute.instances.start"
if gcloud iam roles describe "$custom_role_id" --project="$project_id" >/dev/null 2>&1; then
  gcloud iam roles update "$custom_role_id" --project="$project_id" \
    --title="Creator Compass VM deployer" \
    --description="Inspect and start the deployment VM" \
    --permissions="$permissions" --stage=GA >/dev/null
else
  gcloud iam roles create "$custom_role_id" --project="$project_id" \
    --title="Creator Compass VM deployer" \
    --description="Inspect and start the deployment VM" \
    --permissions="$permissions" --stage=GA >/dev/null
fi

gcloud compute instances add-iam-policy-binding "$vm_name" \
  --zone="$zone" \
  --member="serviceAccount:$service_account_email" \
  --role="projects/$project_id/roles/$custom_role_id" >/dev/null

gcloud compute instances add-metadata "$vm_name" \
  --zone="$zone" --metadata=enable-oslogin=TRUE >/dev/null
gcloud compute instances add-iam-policy-binding "$vm_name" \
  --zone="$zone" \
  --member="serviceAccount:$service_account_email" \
  --role="roles/compute.osAdminLogin" >/dev/null

operator_account="$(gcloud config get account 2>/dev/null)"
if [[ -n "$operator_account" ]]; then
  gcloud compute instances add-iam-policy-binding "$vm_name" \
    --zone="$zone" \
    --member="user:$operator_account" \
    --role="roles/compute.osAdminLogin" >/dev/null
fi

vm_service_account="$(gcloud compute instances describe "$vm_name" \
  --zone="$zone" --format='value(serviceAccounts[0].email)')"
if [[ -n "$vm_service_account" ]]; then
  gcloud iam service-accounts add-iam-policy-binding "$vm_service_account" \
    --member="serviceAccount:$service_account_email" \
    --role="roles/iam.serviceAccountUser" >/dev/null
fi

provider_name="projects/$project_number/locations/global/workloadIdentityPools/$pool_id/providers/$provider_id"
cat <<EOF

GCP keyless authentication is configured.

Create a GitHub Environment named "production", then add these environment
variables (they are identifiers, not secrets):

GCP_PROJECT_ID=$project_id
GCP_ZONE=$zone
GCP_VM_NAME=$vm_name
GCP_WORKLOAD_IDENTITY_PROVIDER=$provider_name
GCP_DEPLOY_SERVICE_ACCOUNT=$service_account_email

Next, bootstrap the VM once:

gcloud compute scp scripts/bootstrap-vm.sh "$vm_name:/tmp/" --zone="$zone" --project="$project_id"
gcloud compute ssh "$vm_name" --zone="$zone" --project="$project_id" --command="sudo bash /tmp/bootstrap-vm.sh"
gcloud compute ssh "$vm_name" --zone="$zone" --project="$project_id" --command="sudoedit /etc/creator-compass/app.env"
EOF
