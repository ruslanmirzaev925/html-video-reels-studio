# VideoGraph Studio Premiere Panel

This CEP extension embeds the standalone VideoGraph Studio editor in Adobe
Premiere Pro and adds two Premiere export options to the editor's **Export**
menu.

## Install

From the repository folder in PowerShell:

```powershell
powershell -ExecutionPolicy Bypass -File .\install-premiere-panel.ps1
```

Fully exit and restart Premiere Pro, then open
**Window > Extensions (Legacy) > VideoGraph Studio Premiere**.

## Export options

- **Premiere: editable timeline** writes a Final Cut Pro XML sequence and asks
  Premiere to import/open it. Video and still-image files are placed as
  separate clips; the selected music file is added as an audio track when its
  original path is available. Timeline edits remain editable in Premiere.
- **Premiere: rendered clip** renders the VideoGraph preview, saves the
  resulting MP4/WEBM file, and imports it into the active Premiere sequence at
  the current playhead on V1. If no sequence is active, it creates one.

The rendered option preserves VideoGraph overlays, text, transitions, and
effects. The editable sequence is built from original media and does not
recreate VideoGraph-only effects, text, transitions, or color adjustments.
Use local media files loaded directly into the panel for editable export.
Speed changes, reverse/freeze/loop clips, and segments longer than their
source are rejected with an explanation; use rendered export for those edits.

The rendered file is saved separately before it is imported. Check that the
file format produced by your CEP/Premiere version is supported by your
Premiere installation. Use a saved copy of a project when trying a new panel.

## Compatibility

The manifest targets Premiere Pro 2022 and later CEP hosts. Premiere versions
and CEP runtimes vary; test exports on a copy of your project before relying on
them for a final delivery.
