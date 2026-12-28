# 24-Inch Roll AutoPrint

<p>
  <img src="https://img.shields.io/badge/Adobe%20Photoshop-2022%2B-31A8FF?logo=adobephotoshop&logoColor=white" alt="Adobe Photoshop 2022+">
  <img src="https://img.shields.io/badge/Script-ExtendScript-FC9800" alt="ExtendScript">
  <img src="https://img.shields.io/badge/Output-24%20in%20%7C%20300%20PPI-2EA44F" alt="24 inch, 300 PPI">
</p>

> [!NOTE]
> This script is stored as [PrintAuto.jsx](PrintAuto.jsx). The header identifies the internal script name as `AutoPrint.jsx`.

Packs selected open Photoshop documents onto a 24-inch-wide, 300-PPI roll canvas with a binary-search layout, optional 90-degree placement, and editable output layers.

## What it does

1. Presents checkboxes for all open documents.
2. Validates width and resolution.
3. Sorts documents by area.
4. Finds a compact valid layout within the height limit.
5. Creates an RGB output document.
6. Copies each selected document into its own editable output layer.
7. Offers an output PSD save dialog.

## Output specification

| Property | Value |
| --- | --- |
| Width | 7200 px / 24 inches |
| Resolution | 300 PPI |
| Maximum height | 36000 px / 120 inches |
| Gap | Zero |
| Rotation | 90° clockwise placement when needed |
| Resize/crop | None |
| Output mode | RGB |
| Layers | Editable, named from source documents |

## Run

1. Open the source documents.
2. Confirm every selected document is 300 PPI and no wider than 24 inches.
3. Run [PrintAuto.jsx](PrintAuto.jsx).
4. Choose documents in the selection dialog.
5. Review and accept the layout.
6. Choose a destination in the PSD save dialog.

## Interactive controls

| Control | Behavior |
| --- | --- |
| Document checkboxes | Include or exclude open documents |
| Select All | Select every open document |
| Deselect All | Clear all document selections |
| Proceed | Validate selections and generate the layout |
| Cancel | End the script |
| Save PSD dialog | Choose optional final output location |

<details>
<summary><strong>View workflow diagram</strong></summary>

```mermaid
flowchart TD
  A[Open source documents] --> B[Select documents]
  B --> C{Valid width/resolution?}
  C -->|No| D[Show alert and stop]
  C -->|Yes| E[Sort by area]
  E --> F[Binary-search compact height]
  F --> G{Fits roll limits?}
  G -->|No| D
  G -->|Yes| H[Create 24-inch RGB canvas]
  H --> I[Copy each source to editable layer]
  I --> J[Save PSD optionally]
```

</details>

## Layout behavior

- Documents are sorted largest-area-first.
- Packing uses free rectangles and tests both orientations.
- A placement may rotate 90° clockwise without resizing or cropping.
- The script searches for the shortest layout that fits the 24-inch width.
- It rejects layouts that exceed 120 inches.

## Requirements and caveats

- Every selected document must resolve to exactly 300 PPI.
- Every selected document must be 24 inches (7200 px) wide or less.
- Dimensions must be valid and positive.
- The script uses a 300-PPI final canvas with PSD output.
- Canceling the save dialog still completes the in-memory output document.
- Very large or numerous images can require significant Photoshop memory.

## Troubleshooting

| Issue | Resolution |
| --- | --- |
| Incorrect resolution | Resample or recreate the source at 300 PPI |
| Document exceeds width | Use a source no wider than 24 inches / 7200 px at 300 PPI |
| Maximum height exceeded | Reduce selected items or total area and rerun |
| No documents selected | Choose at least one checkbox, or use Select All |
| Save not available | Choose a writable destination and ensure disk space |

## Back to collection

[Return to the main README](README.md)

## Credits

Script and documentation collection by **Sethru Wijayawansha (ItzSD)** — [@itzSD0811](https://github.com/itzSD0811).
