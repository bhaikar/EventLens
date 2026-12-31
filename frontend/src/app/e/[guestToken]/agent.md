# Part 4 · [guestToken]

page.tsx requests approved metadata from Express on every server render. GuestRefresh rechecks visible pages. Verify invalid, expired, revoked and offline states without displaying or logging tokens.

## Part 7 · Guest portal

Portal.tsx revalidates visible sessions, suspends hidden views, restores the selected gallery after refresh and provides privacy controls. Gallery.tsx uses authorised media and a keyboard-accessible dialog. Test removal and revocation at mobile widths.

## Part 8.2

Show cancellation and service failures, restore the failed persona and retain simulated-only messaging. Verify 1440, 390 and 360 widths.

## Part 9.1

Gallery.tsx shares one pending transfer across cards and dialog. Test Enter activation and failure messages. Keep URLs temporary and report browser initiation only.

## Part 9.2

Gallery.tsx provides selection and shared pending state. zip.ts bounds reads, checks the footer and revokes Blob URLs. Verify keyboard and touch at 1440, 390 and 360.

## Part 9.3

History.tsx filters, pages and clears temporary selections. Refresh after transfer or permission changes and test unavailable selections.
