# Never built. This is the single source of truth for the scanner images that
# .github/workflows/security.yml runs, pinned by immutable digest. It lives in a
# Dockerfile because Dependabot can update image pins here (tag and digest
# together) but not in a workflow's `container:` field.
FROM semgrep/semgrep:1.184.0@sha256:cc1b68266f267878b39739373ea9985b9a78e5d64497dd875c8de100b22695ed AS semgrep
FROM zricethezav/gitleaks:v8.30.1@sha256:c00b6bd0aeb3071cbcb79009cb16a60dd9e0a7c60e2be9ab65d25e6bc8abbb7f AS gitleaks
