# Development on the 8 GB laptop

## Part 10.1 · Continuous integration

Default to sequential `npm run ci:quick`. The [full pipeline](continuous-integration.md) includes isolated worker-crash and two-worker tests. Reserve these and container health builds for hosted runners or an approved, sufficiently provisioned second device. No benchmarks run in either mode.

Apply this profile to Part 7 and later milestones. The Windows laptop has an i5-10210U with four cores and eight logical processors, 8 GB DDR4, an MX250 with 2 GB VRAM and a 512 GB NVMe drive. Docker previously reported 3.72 GiB. Check current availability before assuming that much is free.

## Inspect before changing anything

Run these commands in PowerShell. Use the Docker checks when the engine is already running.

```powershell
Get-CimInstance Win32_OperatingSystem | Format-Table FreePhysicalMemory,TotalVisibleMemorySize
docker info --format '{{.MemTotal}}'
docker compose ps
docker stats --no-stream
```

Divide the Windows values by 1024 for MiB. Docker reports its memory budget in bytes. Leave room for Windows, the editor and the browser. If memory is tight, finish the current task before starting another. Sample memory during long builds using Task Manager or repeat the first command from a second terminal. Stop optional services you started when finished.

## Local settings

The ignored backend/.env feeds the API and worker. Setup copies the example for new installations and preserves existing values. On an existing checkout edit only the following three settings. Preserve all credentials and other options.

```dotenv
WORKER_CONCURRENCY=1
GLOBAL_CONCURRENCY=1
MAX_UPLOAD_CONCURRENCY=2
```

| Control | Effect |
| --- | --- |
| One Compose worker replica | One Node worker process. Do not also start a host worker. |
| WORKER_CONCURRENCY | One photo job at a time per worker. Sharp still uses native threads. |
| GLOBAL_CONCURRENCY | The API reconciler sets a queue-wide cap of one photo job, even if another consumer connects. |
| MAX_UPLOAD_CONCURRENCY | Express admits two concurrent uploads and tells the browser to use two slots. |
| Redis | Retain the existing 256 MiB data limit and noeviction policy. Allow for process overhead. |
| Test images | Start with five small synthetic files and increase to ten only if memory permits. Keep the product selection limit of 100 unchanged. |

The optional synthetic discovery consumer runs inside the existing worker on a different queue. The photo cap does not govern that consumer. No inference engine runs locally. The profile is set through the environment. Raw library validation defaults and historical test scenarios can differ.

When Docker is running and sufficient memory is available, use the following for an existing build. Changing an env file requires recreating the affected containers. A restart alone does not load new values.

```powershell
docker compose config --quiet
docker compose up -d --scale worker=1 --wait
docker compose ps
Invoke-RestMethod http://127.0.0.1:5000/api/health
Invoke-RestMethod http://127.0.0.1:5000/api/health/db
npm --prefix frontend run dev
```

If an image needs rebuilding, build backend and worker separately before startup. Run one command at a time.

```powershell
docker compose build backend
docker compose build worker
```

Preserve mongo_data, photo_data and queue_data. Never remove volumes to reclaim memory. To restore the previous laptop settings set worker, global and upload concurrency to 2, 4 and 3 respectively, then reapply Compose.

## Routine checks

Run relevant lightweight tests first. For code changes run the frontend check, then the backend check, then required integration checks. Monitor memory between and during commands. Keep PHOTO_BENCH unset. The full integration suite uses disposable containers and includes an explicit two-worker reliability case. Reserve that case for a capable machine when necessary and report anything skipped. Avoid overlapping builds, benchmarks, extra replicas, large downloads and GPU work. The [previous measurements](performance-benchmarks.md) describe an earlier configuration.

**Exercise** Select five synthetic gradients in a private organiser gallery. Inspect the list response for limits.concurrency equal to 2. Observe at most two uploads at once and one active photo job. Separately try the six-image Mira fixture in the [guest portal](guest-portal.md) with the second device disconnected.

## Part 8.1

Use the [optional Python service](python-service.md) only for contract exercises and opt-in mock discovery. One process, no GPU, 0.5 CPU and 192 MiB maximum in Compose. Check free RAM first and stop it afterward.

## Part 9.2 · Guest ZIPs

Keep [ZIP generation](bulk-downloads.md) at one concurrent archive, 10 or fewer synthetic photos, 5 MiB source and 5 MiB plus 16 KiB output. The browser enforces the same hard ceiling. Keep photo worker and Redis settings unchanged.
