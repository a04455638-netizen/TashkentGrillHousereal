# Updated Photo Audit & Real Environment Notes

See the full formatted review artifact (with embedded flagged dish images) at:
`C:\Users\windows\.gemini\antigravity\brain\e7700e7f-1123-4e93-b1b0-0196c453c504\photo-audit-and-environment-report.md`

## Counts (55 Menu Items)
- **Real restaurant dish items deployed:** 10 items (**11 real photos**; `Crispy Eggplant with Stracciatella` has a 2-photo gallery)
- **AI images replaced by real photos in this pass:** 2 (`Lagman`, `Uzbek Flatbread (Lepeshka)`)
- **Placeholder replaced by real photo in this pass:** 1 (`Chicken Nuggets (6 pcs)`)
- **Remaining AI-generated dish images:** 10 (+ 1 hero image; `"AI Preview Image"` dev badge removed from customer-facing UI, `imageSource` kept internally)
- **Remaining SVG placeholders:** 35 (prompts in `missing-images.md`)
- **Real restaurant interior gallery photos:** 4 (`dining-room-mural.webp`, `seating-area.webp`, `coffee-bar-mural.webp`, `window-table-patio.webp`)
- **Flagged real uploads awaiting confirmation:** 3 (`flagged-veal-qurutob-or-salad-original.jpg`, `flagged-fried-items-original.jpg`, `flagged-lagman-salad-original.jpg`)

## Image Generation Limitation
The built-in `generate_image` tool does not accept uploaded reference photos for image-to-image editing and is also rate-limited (`HTTP 429 RESOURCE_EXHAUSTED`). Per your instruction, AI generation of random environments was stopped.
