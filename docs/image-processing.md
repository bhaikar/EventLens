# Originals and derivatives

[image.service.ts](../backend/src/services/image.service.ts) uses [Sharp](https://sharp.pixelplumbing.com/api-constructor/). The upload gate checks the signature bytes, extension, MIME type and decoded format. The decoder reads pixels to detect corruption. It rejects animations, sides longer than 12,000 pixels and images above 40 million pixels. Names are sanitised for display and download. Storage paths always use server-generated IDs.

| Object key under events/{eventId}/ | Contents |
| --- | --- |
| originals/{photoId}.jpg, .png or .webp | The exact bytes received, including any embedded metadata |
| thumbnails/{photoId}.webp | Up to 400 pixels on the longest edge, WebP quality 76 |
| previews/{photoId}.webp | Up to 1,600 pixels on the longest edge, WebP quality 84 |

A JPEG camera can store an orientation instruction instead of rotating its pixels. Sharp applies that orientation first. Each resize fits inside a square and preserves the original proportions. A 2,000 × 1,000 landscape becomes a 400 × 200 thumbnail and a 1,600 × 800 preview. A 200 × 100 image stays that size. The new WebPs omit source EXIF, GPS and other unnecessary metadata. The private original still contains any embedded locations and must be handled accordingly.

Lossy compression reduces file size by approximating fine image details. The small grid image trades some detail for quick display. The larger preview keeps more detail. Neither replaces the original. Actual sizes depend on scene complexity and the input format.

Processing runs sequentially for the two derivatives of each photo. Sharp uses a bounded cache and two native threads per operation. Express still validates decoded input. The independent [worker](background-workers.md) retrieves and verifies the private original, renders both images and publishes Ready after both writes. Failed derivatives can be regenerated from the original. See [cleanup](photo-management.md) and the [batch test](bulk-uploads.md).

**Exercise** Use the integration test's generated portrait. Inspect the assertions for orientation, dimensions and absent metadata. Then compare the downloaded original against the source using a byte comparison.
