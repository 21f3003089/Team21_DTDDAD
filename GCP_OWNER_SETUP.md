# GCP owner setup commands

Run these commands from the root of this repository.

## 1. Sign in to Google Cloud

```bash
gcloud auth login
gcloud config set project YOUR_GCP_PROJECT_ID
```

## 2. Configure keyless GitHub Actions access

Replace the first three values below. Keep the GitHub repository and branch
values unchanged unless the repository is moved or renamed.

```bash
./scripts/setup-gcp-deploy.sh \
  YOUR_GCP_PROJECT_ID \
  YOUR_GCP_ZONE \
  YOUR_VM_NAME \
  21f3003089/Team21_DTDDAD \
  main
```

The script can safely be run again if it stops partway through.

## 3. Bootstrap the VM

Replace the placeholders and run:

```bash
gcloud compute scp scripts/bootstrap-vm.sh \
  YOUR_VM_NAME:/tmp/ \
  --zone=YOUR_GCP_ZONE \
  --project=YOUR_GCP_PROJECT_ID
```

```bash
gcloud compute ssh YOUR_VM_NAME \
  --zone=YOUR_GCP_ZONE \
  --project=YOUR_GCP_PROJECT_ID \
  --command="sudo bash /tmp/bootstrap-vm.sh"
```

## 4. Add the application secrets on the VM

```bash
gcloud compute ssh YOUR_VM_NAME \
  --zone=YOUR_GCP_ZONE \
  --project=YOUR_GCP_PROJECT_ID \
  --command="sudoedit /etc/creator-compass/app.env"
```

Replace:

```text
GEMINI_API_KEY=REPLACE_ME
```

Save the generated `AUTH_PASSWORD` somewhere secure. Do not send the contents of
this file through chat or commit them to Git.

## 5. Configure the GitHub production environment

Open:

```text
GitHub repository
→ Settings
→ Environments
→ New environment
→ production
```

The setup script from step 2 prints the exact values to add as environment
variables:

```text
GCP_PROJECT_ID
GCP_ZONE
GCP_VM_NAME
GCP_WORKLOAD_IDENTITY_PROVIDER
GCP_DEPLOY_SERVICE_ACCOUNT
```

These are identifiers, not secrets. No GCP service-account JSON key or GitHub
secret is required.

Restrict the `production` environment to the `main` branch. Add a required
reviewer if the repository's GitHub plan supports it.

## 6. Perform the first deployment

Open:

```text
GitHub repository
→ Actions
→ Deploy to Compute Engine VM
→ Run workflow
```

Select `main`, leave **Start the VM if it is stopped** enabled, and run the
workflow.

Future pushes to `main` deploy automatically while the VM is running. If the VM
has been intentionally stopped, use the manual workflow above to start and
deploy it again.

