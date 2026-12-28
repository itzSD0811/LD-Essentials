# LD Essentials for Adobe Photoshop

<p align="center">
  <img src="https://img.shields.io/badge/Adobe%20Photoshop-2022%2B-31A8FF?style=for-the-badge&logo=adobephotoshop&logoColor=white" alt="Adobe Photoshop 2022+">
  <img src="https://img.shields.io/badge/Language-ExtendScript-FC9800?style=for-the-badge" alt="ExtendScript">
  <img src="https://img.shields.io/badge/Platform-Windows-0078D4?style=for-the-badge&logo=windows&logoColor=white" alt="Windows">
  <img src="https://img.shields.io/badge/Format-.jsx-7A5CFA?style=for-the-badge" alt="jsx">
</p>

<p align="center">
  <img src="https://img.shields.io/github/stars/itzSD0811/LD-Essentials?style=social" alt="GitHub stars">
  <img src="https://img.shields.io/github/forks/itzSD0811/LD-Essentials?style=social" alt="GitHub forks">
  <img src="https://img.shields.io/github/issues/itzSD0811/LD-Essentials" alt="Open issues">
  <img src="https://img.shields.io/github/license/itzSD0811/LD-Essentials" alt="License">
</p>

> [!NOTE]
> GitHub shields for stars, forks, issues, and license require the repository and license to be publicly visible. The license badge may appear unavailable until a license file is added.

A focused collection of interactive Adobe Photoshop scripts for compositing, canvas preparation, and large-format roll printing workflows.

## Script catalog

| Script | Purpose | Interaction |
| --- | --- | --- |
| [Blurbg.jsx](README-Blurbg.md) | Stamp visible content, proportionally cover a canvas with the lower layer, and apply Gaussian blur | Blur-radius dialog |
| [PrintAuto.jsx](README-PrintAuto.md) | Pack selected open documents onto a 24-inch, 300-PPI roll canvas | Document-selection and save dialogs |
| [filltobg.jsx](README-FillToBg.md) | Optionally rotate the active layer, proportionally cover the canvas, and center it | Rotation-choice dialog |

## Quick start

1. Open Adobe Photoshop.
2. Open **File → Scripts → Browse...**.
3. Select the `.jsx` file you want to run.
4. Follow the script's on-screen dialog and Photoshop alerts.

<details>
<summary><strong>Install as a Photoshop menu command</strong></summary>

Copy or link a script into Photoshop's Presets/Scripts directory, then restart Photoshop:

**Windows**

```text
C:\Program Files\Adobe\Adobe Photoshop <version>\Presets\Scripts\
```

The script will then appear under **File → Scripts**.

</details>

<details>
<summary><strong>Alternative: use Adobe Photoshop Scripts Panel</strong></summary>

Browse to and run scripts through **File → Scripts → Browse...**. The Scripts Panel location may differ by Photoshop version or configuration.

</details>

## General requirements

- Adobe Photoshop (2022 or newer recommended).
- A writable user-data location for scripts that store preferences.
- For destructive or output-producing workflows, save or duplicate important work before running.
- Documents must satisfy script-specific requirements (resolution, dimensions, active layer, and so on).

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Script does not run | Enable Script Events Manager or run through **File → Scripts → Browse...**; confirm the file has `.jsx` extension |
| “No open document” alert | Open or activate a supported Photoshop document |
| Unexpected dimensions or scaling | Confirm ruler units and document resolution |
| Output cannot be saved | Check PSD output path, permissions, and available disk space |

## Contributing

Contributions are welcome. Keep changes focused, preserve Photoshop compatibility, and document every user-facing option or dialog change.

1. Fork the repository.
2. Create a feature branch.
3. Test in an installed Photoshop environment.
4. Open a pull request with the Photoshop version, test document properties, and observed result.

## License

This project is licensed under the [MIT License](LICENSE). Copyright (c) 2026 Sethru Wijayawansha.

## Credits

Created and maintained by **Sethru Wijayawansha (ItzSD)**.

- GitHub: [@itzSD0811](https://github.com/itzSD0811)
- Repository: [itzSD0811/LD-Essentials](https://github.com/itzSD0811/LD-Essentials)
