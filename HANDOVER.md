# EventLens AI · Start here

**Current checkpoint is Part 8.1 on part-8-1-fastapi.** [Optional Python service](docs/python-service.md) for Part 8.1. Normal startup remains unchanged. Stop before Part 8.2. The remaining snapshot documents the Part 7 baseline. Changing accounts is a handover only. Wait for the owner's explicit next task before starting a milestone. This file is a snapshot. Check newer commits and instructions before acting.

## Copy into the new Codex account

```text
Continue EventLens AI in the existing workspace D:\PROJECT\WED\event photo discovery.
Repository https://github.com/bhaikar/EventLens.git
Handover branch part-8-1-fastapi

Read HANDOVER.md, AGENTS.md, agent.md, README.md, docs/CODEX.md,
docs/resource-management.md and docs/distributed-architecture.md.
Follow the project reading list and applicable folder agent.md files before editing.
Inspect Git status, branch, recent history and available RAM. Preserve local work,
ignored credentials and all Docker volumes. Do not print secrets. Summarise
the current state and anything unverified. Wait for my next milestone request.
Do not start Part 8.2, run heavy checks or start services just for this handover.
```

## Recover the correct checkout

On this Windows machine, **open the existing folder**. Changing the assistant account does not require a fresh clone, a Git identity change or new app credentials. First inspect the working tree. If it differs, investigate before switching or pulling. Never reset or clean someone else's changes.

```powershell
git status --short --branch
git log -4 --oneline
git branch -vv
git rev-parse HEAD
git ls-remote origin refs/heads/part-7-guest-portal
Get-CimInstance Win32_OperatingSystem | Format-Table FreePhysicalMemory,TotalVisibleMemorySize
node -v
```

Only for a new location with no checkout, clone the handover branch explicitly into an unused directory.

```powershell
git clone --branch part-7-guest-portal https://github.com/bhaikar/EventLens.git EventLens
```

A clone contains source and guides. Local environment files, installed packages, screenshots, browser state and database or object-storage volumes stay on the original device. GitHub access may need separate authentication. Never paste credentials into chat.

## Verified baseline

| Commit | Evidence |
| --- | --- |
| [18dadde](https://github.com/bhaikar/EventLens/commit/18dadde9deb1b485a4072aeac4a73dc481acc5dd) | Part 7 implementation. Both builds, 7 frontend tests, 7 backend tests, 47 integration tests and one optional 368-image benchmark passed. Five services were healthy. Chromium emulation passed at 1440, 390 and 360 px. See [verification report](docs/part-7-report.md). |
| [fe54391](https://github.com/bhaikar/EventLens/commit/fe543917c48454a465707958482d845b3a23ac05) | Resource follow-up. Configuration validators, Compose validation and 14 sequential unit tests passed. Docker was stopped with little free RAM. Live limits, full builds and integration flows were not rechecked after tuning. |

The handover commit follows these checkpoints. Verify current HEAD against the remote branch. The last service health result is historical. No public deployment exists from these milestones.

## Where to continue

Read the [technical handover](docs/technical-handover.md) for the code map, startup, safe checks and open questions. The owner wants a brief plan, incremental implementation, beginner-friendly explanations with a concrete example, verified results and a hands-on exercise. Follow [standing workflow](AGENTS.md) for guide updates, checks, commits, pushes and remote verification. No GitHub Actions, deployment or force pushes.
