# Private object storage

An object store associates a key with bytes and metadata. A bucket is a named collection of those objects. Slashes in a key organise a list visually. They do not create a directory on your computer. MongoDB can efficiently search user IDs, event IDs and processing states. SeaweedFS keeps the actual images. The Photo document joins the two using three private keys.

```mermaid
flowchart LR
  Browser[Next.js and Dropzone] -->|cookie and one file| API[Express]
  API -->|session and event owner| DB[(MongoDB)]
  API -->|validate and resize| Sharp[Sharp]
  Sharp --> API
  Worker -->|Original and derivatives| S3
  API -->|AWS SDK v3| S3[(Private SeaweedFS bucket)]
  Browser -->|authorised image request| API
  Guest[QR invitation] --> Public[Event metadata only]
```

## Local setup

From the repository root with Node 24 and Docker running, use PowerShell.

```powershell
npm --prefix backend ci
npm --prefix frontend ci
npm --prefix backend run setup
docker compose config --quiet
docker compose build backend
docker compose build worker
docker compose up -d --scale worker=1 --wait
docker compose ps
npm --prefix frontend run dev
```

Setup preserves existing values and creates missing local storage settings. Keep backend/.env and backend/.env.seaweed private. The second file contains only local storage settings. The [pinned release](https://github.com/seaweedfs/seaweedfs/releases/tag/4.59) runs [weed mini](https://github.com/seaweedfs/seaweedfs) on the internal photos network with WebDAV and the admin UI disabled. No storage port is published. Its data lives at /data on photo_data. MongoDB retains mongo_data. S3_BUCKET pre-creates eventlens-photos. The health probe checks the S3 listener. A successful authenticated write is a stronger readiness check.

Inspect without printing secrets. Expect an HTTP 200 health status and a 403 for the anonymous listing.

```powershell
docker compose ps
docker volume inspect eventlens_photo_data --format '{{.Name}}'
docker compose exec -T storage sh -c 'wget -S -O /dev/null http://127.0.0.1:8333/status 2>&1 | grep HTTP'
docker compose exec -T storage sh -c 'wget -S -O /dev/null http://127.0.0.1:8333/eventlens-photos 2>&1 | grep HTTP'
docker compose exec -T backend node --input-type=module -e "import {objectStorage} from './dist/services/storage.service.js'; import {storageConfig} from './dist/config/storage.js'; const s=objectStorage(storageConfig(process.env)); await s.ready(); s.close(); console.log('Bucket accessible')"
npm --prefix backend run test:integration
```

Stop Next.js with Ctrl+C. Stop and restart the services with the following commands. Keep both named volumes.

```powershell
docker compose stop
docker compose up -d --wait
```

## S3 compatibility

S3-compatible services implement AWS object operations. [AWS SDK v3](https://docs.aws.amazon.com/sdk-for-javascript/v3/developer-guide/javascript_s3_code_examples.html) signs requests in the backend. See [storage.service.ts](../backend/src/services/storage.service.ts). A signed URL carries temporary authority to read one object. Anyone holding it can use it until it expires. The helper signs for 60 seconds. The gallery uses authenticated Express streams so the internal hostname and signed links stay out of the UI.

For local development STORAGE_PROVIDER is seaweedfs, S3_ENDPOINT is http://storage:8333, S3_REGION is us-east-1 and S3_FORCE_PATH_STYLE is true. Supply S3_BUCKET_NAME, S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY only to the API and processing workers. A future pre-provisioned private S3 or R2 bucket requires the corresponding provider, HTTPS endpoint, region, addressing mode and scoped credentials. Moving existing bytes is a separate migration. External providers have not been tested.

**Exercise** Compare the anonymous and authenticated commands above. Explain why knowing the bucket name does not authorise a read.
