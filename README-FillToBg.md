# Fill & Center Active Layer

<p>
  <img src="https://img.shields.io/badge/Adobe%20Photoshop-2022%2B-31A8FF?logo=adobephotoshop&logoColor=white" alt="Adobe Photoshop 2022+">
  <img src="https://img.shields.io/badge/Script-ExtendScript-FC9800" alt="ExtendScript">
  <img src="https://img.shields.io/badge/Workflow-Canvas%20Preparation-success" alt="Canvas preparation workflow">
</p>

> [!NOTE]
> This script is stored as [filltobg.jsx](filltobg.jsx). The internal header identifies it as `FillCenter.jsx`.

Optionally rotates the active, unlocked layer 90°, proportionally scales it to cover the canvas, and centers it.

## What it does

1. Confirms a document and active layer are available.
2. Displays clockwise, counterclockwise, and no-rotation choices.
3. Optionally rotates the active layer.
4. Calculates cover scale without changing aspect ratio.
5. Centers the layer on the canvas.
6. Records the operation in Photoshop history.

## Run

1. Open a Photoshop document.
2. Select an unlocked active layer.
3. Run [filltobg.jsx](filltobg.jsx).
4. Choose a rotation option or cancel.

## Interactive controls

| Control | Behavior |
| --- | --- |
| Rotate 90° CW | Rotates clockwise before fill and center |
| Rotate 90° CCW | Rotates counterclockwise before fill and center |
| No Rotate | Skips rotation |
| Cancel | Ends the script without running the workflow |

<details>
<summary><strong>View workflow diagram</strong></summary>

```mermaid
flowchart LR
  A[Active unlocked layer] --> B{Choose rotation}
  B -->|CW| C[Rotate 90 clockwise]
  B -->|CCW| D[Rotate 90 counterclockwise]
  B -->|None| E[No rotation]
  C --> F[Calculate cover scale]
  D --> F
  E --> F
  F --> G[Resize proportionally]
  G --> H[Center on canvas]
```

</details>

## Scaling behavior

The script calculates:

```text
scale = max(canvas width / layer width, canvas height / layer height)
```

It applies that scale proportionally, which:

- Preserves aspect ratio.
- Covers the full canvas.
- Allows intentional overflow on one or both axes.
- Does not stretch the layer.

If the active layer is a Background layer, the script renames it `Layer 0` before processing.

## Requirements and limitations

- A Photoshop document must be open.
- An active layer must exist.
- The active layer cannot be fully locked.
- The script reports an invalid-size layer and stops.
- Pixel ruler units are temporarily used and restored on completion.
- Very large scaling operations can require additional Photoshop memory.

## Troubleshooting

| Issue | Resolution |
| --- | --- |
| Active layer is locked | Unlock or select another supported layer |
| No active document/layer | Open a document and select a layer |
| Unexpected overflow | Cover scaling intentionally fills beyond the smaller axis |
| Active layer has no valid dimensions | Select a raster or supported content layer with positive bounds |

## Back to collection

[Return to the main README](README.md)

## Credits

Script and documentation collection by **Sethru Wijayawansha (ItzSD)** — [@itzSD0811](https://github.com/itzSD0811).
