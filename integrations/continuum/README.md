# Continuum native core pin

`src-tauri/src/ori_continuum.rs` is an unmodified copy of MIT-licensed
[Continuum src/lib.rs](https://github.com/MichaelWave369/Continuum/blob/a974f143016873f8393427749ed10b45467c57e4/src/lib.rs).
Source SHA-256: `18adff56431687e764ab24e93ea45420638180da4b46fcc6931ec0f9282e955b`.
License SHA-256: `5530803c9bc0cbfbb3f05cf8e47133ba41b1446a7f5460d09373c65e16526082`.
The Windows installer and unsigned CI artifact distribute the license.

ORI uses Continuum's canonical event encoder, strictly increasing ticks, domain-separated chain and typed Observation/Inference. ORI hashes its full versioned action into the Continuum event, stores original rows in exclusive numbered slots, and replays the same engine when loading or recovering. An ORI JSON backup is **not** a Continuum wire export, is not a permission grant, and does not write to any existing Continuum store. Pin updates are deliberate changes, not live fetches.
