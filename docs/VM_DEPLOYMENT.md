# Deploying Creator Compass to a Compute Engine VM

This deployment uses GitHub Actions OIDC and Google Cloud Workload Identity
Federation (WIF). GitHub receives a short-lived Google credential for each run;
there is no service-account JSON key to create, download, rotate, or store.

The workflow deploys on every push to `main` and from **Actions → Deploy to
Compute Engine VM → Run workflow**. A manual run starts a terminated VM by
default. It then uploads the selected commit, builds the Docker image on the VM,
keeps the existing `creator-compass-data` volume, and verifies `/api/health`.
An automatic push deployment does not start a stopped VM, so an intentional POC
shutdown is not undone merely because code was pushed.

## Prerequisites

- An existing Debian or Ubuntu Compute Engine VM
- TCP port `4173` allowed only from the networks that should reach the demo
- `gcloud` installed locally and authenticated as a user allowed to manage IAM,
  service accounts, Workload Identity Federation, and the target VM
- The repository's default deployment branch is `main`

## One-time setup by the GCP project owner

From this repository, run:

```bash
./scripts/setup-gcp-deploy.sh \
  GCP_PROJECT_ID GCP_ZONE VM_NAME GITHUB_OWNER/REPOSITORY main
```

For this repository, the final argument is normally:

```text
21f3003089/Team21_DTDDAD
```

The script is idempotent and prints five values to add under **GitHub repository
Settings → Environments → production → Environment variables**:

- `GCP_PROJECT_ID`
- `GCP_ZONE`
- `GCP_VM_NAME`
- `GCP_WORKLOAD_IDENTITY_PROVIDER`
- `GCP_DEPLOY_SERVICE_ACCOUNT`

These values identify cloud resources and are not credentials, so they do not
need to be GitHub Secrets. Protect the `production` environment and restrict its
deployment branch to `main`. Add required reviewers if the repository's GitHub
plan supports them.

The setup script also prints three commands to bootstrap the VM. Run them, then
edit `/etc/creator-compass/app.env` on the VM and replace `GEMINI_API_KEY`.
That file is mode `0600`, remains outside every release, and is never sent to
GitHub.

## Secrets

No GCP credential secret is required in GitHub.

The application still needs runtime secrets. They live only in
`/etc/creator-compass/app.env`:

- `GEMINI_API_KEY` (or `GROQ_API_KEY` with `AI_PROVIDER=groq`)
- `AUTH_PASSWORD`
- `SESSION_SECRET`

The VM bootstrap generates strong values for the final two. Record the generated
demo password in the team's password manager. Do not commit this file or paste it
into workflow logs.

## VM stop/start behavior

The named Compose project is always `creator-compass`, so its Docker volume
remains `creator-compass_creator-compass-data` across releases and reboots.
Docker and the container are enabled with restart policies.

If the VM has been stopped for a week, either:

1. start it yourself and manually dispatch the workflow, or
2. manually dispatch with **Start the VM if it is stopped** enabled.

No credential refresh or SSH-key repair is required. WIF creates a new
short-lived credential and OS Login provisions the temporary SSH access during
each run.

## Security notes

WIF is safer than storing a service-account JSON key because there is no
long-lived private key to leak. It is not automatically risk-free:

- The identity provider accepts tokens only from this exact repository and the
  `main` ref.
- The dedicated service account can inspect/start the selected instance and
  gets sudo OS Login only on that VM. Its custom role is bound directly to the
  VM, not project-wide.
- A compromised `main` workflow can still deploy arbitrary code and obtain sudo
  on this VM. Protect `main`, require pull-request review, pin or review third
  party Actions updates, and use GitHub environment approval where available.
- Do not attach an over-privileged service account to the VM. A sudo user on the
  VM may be able to use that VM identity.
- Limit the port `4173` firewall rule. For a real production service, put HTTPS
  and authenticated access in front of the application.

The setup enables OS Login on the target instance. Existing metadata-based SSH
keys stop working there. The script gives the currently selected `gcloud` user
OS Login admin access on this instance so the printed bootstrap commands keep
working. If that Google account belongs to a different organization, the GCP
organization administrator might also need to grant
`roles/compute.osLoginExternalUser`.

## Rollback and troubleshooting

The deploy script keeps the previous release. If the new container cannot start
or pass its health check, it switches `current` back and starts the previous
release. Releases older than 14 days are cleaned up.

Useful commands:

```bash
gcloud compute ssh VM_NAME --zone=GCP_ZONE --project=GCP_PROJECT_ID
sudo docker compose --project-name creator-compass \
  --file /opt/creator-compass/current/compose.yaml logs --tail=200
sudo docker ps
curl http://127.0.0.1:4173/api/health
```
