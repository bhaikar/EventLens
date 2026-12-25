# Part 6 local performance

Historical settings only. Reserve this workload for the second machine. Follow the [laptop profile](resource-management.md) for routine checks.

## How to reproduce

With Node 24, dependencies and Docker available, run the following in PowerShell at the repository root.

```powershell
$env:PHOTO_BENCH = "1"
try {
  node --test --test-name-pattern="synthetic batches" backend/tests/photos.integration.mjs
} finally {
  Remove-Item Env:PHOTO_BENCH
}
```

The [test](../backend/tests/photos.integration.mjs) generates JPEG gradients at quality 88 before each run. Three upload clients share the Express test process. Each run uses native Windows Node.js 24.22.3 child workers at concurrency two and disposable Docker MongoDB 8, SeaweedFS 4.59 and Redis 8.12.2 on random loopback ports. Hardware was an Intel Core i5-10210U at 1.60 GHz with eight logical processors. Docker Desktop reported eight CPUs and approximately 3.72 GiB of memory. Compose v2.40.3 runs the separate development stack. The benchmark targets the test stack.

## Latency and throughput

Times are milliseconds. Ack is mean client time per upload through HTTP 202. Batch is elapsed time through the final accepted response. Receive is the sum of server multipart receive times, which overlap. Wait runs from the saved pending timestamp until claim. Process runs from claim to the end of derivative writes. Both are per-photo means. Ready is elapsed wall time from the first upload through observation of the entire finished batch, including polling resolution. Status is mean owner status request latency under load. Rate is Ready photos per wall second.

| Workers | Owners | Pixels | Files | Ack | Batch | Receive | Wait | Process | Ready | Status | Rate |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | 960×640 | 10 | 473 | 1693 | 176 | 927 | 527 | 3728 | 57 | 2.68 |
| 1 | 1 | 960×640 | 50 | 324 | 5484 | 328 | 2831 | 385 | 10765 | 49 | 4.64 |
| 1 | 1 | 960×640 | 100 | 291 | 9700 | 640 | 3593 | 288 | 15846 | 50 | 6.31 |
| 1 | 1 | 4000×3000 | 2 | 775 | 788 | 16 | 15 | 489 | 1321 | 25 | 1.51 |
| 1 | 1 | 6000×4000 | 2 | 1379 | 1385 | 14 | 14 | 574 | 2022 | 28 | 0.99 |
| 1 | 2 | 960×640 | 20 | 260 | 1800 | 101 | 745 | 303 | 3493 | 45 | 5.73 |
| 2 | 1 | 960×640 | 10 | 327 | 1240 | 56 | 220 | 496 | 1919 | 57 | 5.21 |
| 2 | 1 | 960×640 | 50 | 465 | 7898 | 255 | 606 | 608 | 9201 | 136 | 5.43 |
| 2 | 1 | 960×640 | 100 | 369 | 12446 | 485 | 1066 | 482 | 13758 | 92 | 7.27 |
| 2 | 1 | 4000×3000 | 2 | 1028 | 1035 | 13 | 58 | 644 | 1685 | 34 | 1.19 |
| 2 | 1 | 6000×4000 | 2 | 1608 | 1645 | 17 | 54 | 781 | 2513 | 46 | 0.8 |
| 2 | 2 | 960×640 | 20 | 271 | 1901 | 107 | 75 | 324 | 2292 | 44 | 8.73 |

All 368 photos reached Ready across the 12 batches, with zero failures and zero retries. The two-organiser runs alternate between independent accounts and events with three clients total. The two high-resolution batches used two files each to limit resource use. No real photographs were involved.

## CPU and memory

API and worker columns are sampled peak RSS in MiB. Worker is the maximum observed for an individual process. Redis is peak sampled used_memory in MiB, including earlier retained jobs. CPU columns are accumulated process CPU milliseconds across threads, with both workers summed in two-worker runs. CPU time can exceed wall time. API includes the test driver, monitoring and Node memory retained from fixture creation. Sampling roughly every 175 ms plus the duration of the probe can miss short peaks. Docker service CPU and physical disk consumption were not measured.

| Workers | Owners | Pixels | Files | API MiB | Worker MiB | Redis MiB | API CPU ms | Worker CPU ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | 960×640 | 10 | 119.1 | 153.9 | 2 | 3265 | 2890 |
| 1 | 1 | 960×640 | 50 | 168.6 | 176.5 | 2.1 | 10281 | 11329 |
| 1 | 1 | 960×640 | 100 | 216.6 | 181.1 | 2.3 | 20047 | 20999 |
| 1 | 1 | 4000×3000 | 2 | 286.9 | 198.9 | 2.3 | 2469 | 1032 |
| 1 | 1 | 6000×4000 | 2 | 364.7 | 195.2 | 2.3 | 4813 | 1187 |
| 1 | 2 | 960×640 | 20 | 224.5 | 173 | 2.3 | 3907 | 4406 |
| 2 | 1 | 960×640 | 10 | 215.9 | 147.5 | 2.4 | 2078 | 3125 |
| 2 | 1 | 960×640 | 50 | 206.4 | 158.2 | 2.4 | 9812 | 12422 |
| 2 | 1 | 960×640 | 100 | 245.3 | 152.7 | 2.5 | 18485 | 22875 |
| 2 | 1 | 4000×3000 | 2 | 323.1 | 171.3 | 2.4 | 2922 | 1407 |
| 2 | 1 | 6000×4000 | 2 | 396.4 | 156.5 | 2.4 | 5281 | 1609 |
| 2 | 2 | 960×640 | 20 | 267.7 | 146.7 | 2.5 | 3516 | 4423 |

## Compare the same 960 × 640 workload

The [Part 5 run](bulk-uploads.md) used the same dimensions, JPEG quality, three parallel uploads and batch sizes. It finished the derivatives before acknowledging the upload. The baseline is historical. It did not record comparable separate queue times, worker CPU or status probes.

| Photos | Part 5 complete (s) | Part 6 one worker accepted / Ready (s) | Part 6 two workers accepted / Ready (s) |
| --- | --- | --- | --- |
| 10 | 3.682 | 1.693 / 3.728 | 1.240 / 1.919 |
| 50 | 14.950 | 5.484 / 10.765 | 7.898 / 9.201 |
| 100 | 42.479 | 9.700 / 15.846 | 12.446 / 13.758 |

For 100 gradients two workers cut average queue wait from 3.593 to 1.066 seconds. The last acknowledgement came 2.746 seconds later, while the full gallery finished 2.088 seconds earlier. The 10-file single-worker run finished slightly later than Part 5. Both high-resolution runs took longer with two workers. These are individual observations on compressible gradients with sequential runs and changing cache and host load. They cannot predict a camera-photo workload. A second worker can reduce queue wait while raising CPU or contention elsewhere. Keep the conservative defaults until repeated runs under representative load justify a change.

**Exercise** For the 100-photo batch subtract Batch from Ready. This is how long the organiser waited after the last response. Compare this with average wait and explain why they differ.
