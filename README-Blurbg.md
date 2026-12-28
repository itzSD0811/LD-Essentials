# Stamp & Blur Lower Layer

<p>
  <img src="https://img.shields.io/badge/Adobe%20Photoshop-2022%2B-31A8FF?logo=adobephotoshop&logoColor=white" alt="Adobe Photoshop 2022+">
  <img src="https://img.shields.io/badge/Script-ExtendScript-FC9800" alt="ExtendScript">
  <img src="https://img.shields.io/badge/Workflow-Compositing-success" alt="Compositing workflow">
</p>

> [!NOTE]
> This script is stored as [Blurbg.jsx](Blurbg.jsx). Its internal dialog and workflow header identify it as `StampAndBlur.jsx`; the filename and internal name may be aligned in a future revision.

Creates a stamped composite, prepares the layer directly beneath it as a proportional canvas-covering background, and applies Gaussian blur.

## What it does

1. Stamps all currently visible content into a new top layer.
2. Finds the layer directly below the stamped layer in the same parent/group.
3. Scales that lower layer proportionally to cover the canvas.
4. Centers the lower layer.
5. Applies Gaussian blur.
6. Restores selection to the stamped layer.

The script remembers the last valid blur radius in the Photoshop user-data folder under `AutoPrint_StampBlur_Pref.txt`.

## Run

1. Open a Photoshop document.
2. Arrange the desired visible content and the lower background layer.
3. Run [Blurbg.jsx](Blurbg.jsx) through **File → Scripts → Browse...**.
4. Enter a Gaussian Blur radius.
5. Click **Apply**.

## Interactive controls

| Control | Behavior |
| --- | --- |
| Blur radius | Numeric value between `0.1` and `1000` pixels |
| Default | `89.9` px when no valid preference exists |
| Apply | Runs stamp, scale, center, and blur workflow |
| Cancel | Closes without changing the document |

<details>
<summary><strong>View workflow diagram</strong></summary>

```mermaid
flowchart LR
  A[Visible document content] --> B[Stamp visible layers]
  B --> C[Select lower layer]
  C --> D[Scale proportionally to cover]
  D --> E[Center on canvas]
  E --> F[Apply Gaussian blur]
  F --> G[Select stamped top layer]
```

</details>

## Layer and scaling rules

- Cover scaling uses the larger of `canvas width / layer width` and `canvas height / layer height`.
- Aspect ratio is preserved; the script does not stretch the lower layer.
- Overflow is intentional so the layer covers the complete canvas.
- The stamped layer remains the active selection after the operation.

## Limitations

- The target must be the layer immediately below the stamped layer.
- Adjustment, Type, locked, or otherwise unsupported layers may not scale or blur directly.
- A stamped layer may be created before a lower-layer operation fails; the script reports the partial result.
- Photoshop history is grouped under `Stamp, Fill & Blur Lower Layer`.

## Troubleshooting

| Issue | Resolution |
| --- | --- |
| No lower layer found | Place a usable raster layer directly beneath the target in the stamped layer's parent/group |
| Scale/blur failed | Convert unsupported layers to a raster/Smart Object where appropriate and unlock as needed |
| Invalid radius alert | Enter a number from `0.1` through `1000` |
| No document alert | Open and activate a Photoshop document |

## Back to collection

[Return to the main README](README.md)

## Credits

Script and documentation collection by **Sethru Wijayawansha (ItzSD)** — [@itzSD0811](https://github.com/itzSD0811).
