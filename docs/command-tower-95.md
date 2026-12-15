# Command Tower · Silicon Valley 1995 · 0.30.0

[Watch the 30-second tour](command-tower-95.mp4) · [ThinkTank](thinktank-95.md) · [Windows review](working-office.md#independent-wavelab-acceptance)

Select **PhiStream** directly below **ThinkTank**, to the right of **Xi-Room**. The display follows one example layer from storage through system memory to the graphics card. Watch the arrows change when a layer is already there.

![PhiStream in the lower right of Command Tower, with its transfer display and layer controls](command-tower-95.jpg)

## Try two passes

1. Leave **Layer size** at 256 MiB and **Keep in VRAM** at First 2. Choose **Play demo** or **Step** to follow the layers in order.
2. Jump to pass 2 and choose **01**. The two retained layers can be reused. Choose **03** to see the transfer path light up again.
3. Compare the totals with **None** and **All 8 layers**. A change in size or retention returns to the first layer. Choose **Replay demo** at the end to run it again.

| Layers kept | Peak weights in VRAM | Transferred to GPU over four passes | Transfer saved |
| --- | ---: | ---: | ---: |
| None | 256 MiB | 8 GiB | 0 B |
| First 2 | 768 MiB | 6.5 GiB | 1.5 GiB |
| All 8 | 2 GiB | 2 GiB | 6 GiB |

Each retained layer is loaded once and saves three subsequent transfers. The remaining layers share one slot. This is a simulation of weight movement only. It excludes activations, caches, runtime overhead and transfer speed. It cannot predict model fit or benchmark performance.

## Compare saved readings

In a separately configured [PhiStream checkout](https://github.com/MichaelWave369/PhiStream/blob/main/docs/HARDWARE_ADVISOR.md), choose a new output filename and run the read-only snapshot command. A machine with configured CUDA can use `--gpu cuda` in place of `--gpu none` for an additional reading.

```powershell
py -m phistream.cli hardware-snapshot --gpu none --output office-ram.json
```

Keep the files private. They may contain host, device and drive information. Choose **Import A** and optionally **Import B**. Compare the observation times and reported capacities before interpreting the differences. **B minus A** follows the slots, regardless of observation order. Unreported CUDA memory is distinct from zero bytes free. SHA-256 identifies the selected bytes. Matching files, different capacities and unverified device identity are called out in the comparison.

- Both readers accept supported `PHISTREAM_HARDWARE_SNAPSHOT_V1` JSON up to 256 KiB. Desktop uses the existing native file picker. The browser uses local file selection and Web Crypto on localhost or HTTPS. It requires explicit V1 fields and safe integer counters.
- Only the time, file digest and memory counters enter the comparison. A failed or canceled replacement leaves the previous reading in place. **Clear A**, **Clear B** or leaving the tab discards the corresponding readings. No uploads or saved history.
- These are unverified historical readings. Opening the room never launches PhiStream, probes hardware, authorizes GPU use, executes a model or dispatches work. The separate **Inference Observatory** opens the existing PhiServe R15 evidence viewer.

## Explore the other rooms

**Missions** has a planning board, **RepoNerve** a patch panel, and **Xi-Room** an illustrated offline receiver. Their animations are decorative. Use the controls below each scene for the actual review. **Signals**, **Coverage** and **Contracts** keep the office floor and change its marquee. **Directory**, **Φ World** and **ThinkTank** retain their existing scenes.

Set **Bay light** for this visit, choose **Pause animation** to freeze the scene and stop the demo, or **Hide scene** to make room for work. The illustrations respect the system reduced-motion preference. The demo advances only on request.

## Check the build

Run `npm ci --ignore-scripts`, `npm test` and `npm run build`. With Playwright Chromium available, run `node scripts/phistream-smoke.mjs`. The test covers the web frontend and simulated desktop commands, including navigation, playback, settings, cancellation, invalid input, local state and reduced motion. Check the real picker and keyboard navigation separately on Windows.

The screenshot uses example projects. The tour reframes the built frontend for a landscape screen with simulated desktop services. The original instrumental *Packet Radio* plays only in the video.
