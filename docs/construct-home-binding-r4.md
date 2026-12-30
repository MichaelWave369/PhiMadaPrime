# ΦConstruct R4 — owner-local, provisional room identity review

Controlling scope: R1/R2 handoff, the [Commons R3 preview](https://github.com/MichaelWave369/Infinite-Commons/tree/fc23eb1bf40ddea03185cfbf2f36af1c33608f4a), and the owner's instruction to continue integration and merge green candidates. R3 deliberately does not assign a real Home room. R4 supplies a separate, offline proposal tool, not an installer or service registration.

**Private sources are never included in this repository or CI.** The owner selects their own Home registry JSON, a matching provisional Construct registry JSON (from their saved Home Construct candidate), and an R2 synthetic receipt. No archive or HTML is executed. The script validates the declared 36-room roster, exact provisional Office surface identity, unqualified target room, empty capability/model bindings, deny-only permission keys and exact synthetic receipt. It cannot establish authorship, actual current installation state, authenticity or owner approval. Conflicts, unexpected states and already-bound targets are refused.

`integrations/construct/propose_home_binding.py` only outputs an owner-private proposal to stdout after explicit local-review acknowledgement. It does not mutate a source, write a file, start a service, open a port, call a model, invoke Relay or update a database. `candidateRoomId` is a **proposal**. `homeRoomId` remains null, serviceBound/runtimeAuthorized/runtimeVerified/publicExportAuthorized/persistenceAuthorized remain false, and authorization is NONE. The source digests are local content fingerprints, not signatures. Do not publish the output or the private source files, including to Pages.

Run the public synthetic suite:
```sh
python3 -B -m unittest discover -s tests -p test_construct_home_binding.py -v
```

For a separately authorized **owner-local review**, pass paths to explicitly selected JSON files:
```sh
python3 integrations/construct/propose_home_binding.py \
  --home-registry HOME_REGISTRY_JSON \
  --construct-registry CONSTRUCT_REGISTRY_JSON \
  --receipt integrations/construct/review-receipt.synthetic.json \
  --acknowledge-local-private
```
The acknowledgement flag is not authenticated human consent; stdout must stay private. Only later, independently reviewed owner authorization can decide whether to allocate a real room or bind a service. Do not use this tool to alter an active HomeWeave or Relay pilot.

## Requirement and implementation evidence

| ID | Requirement | Verification |
|---|---|---|
| R4-01 | Exact roster, unique IDs and provisional matching Office route | Synthetic positive and duplicate/mismatch negatives |
| R4-02 | No promotion of approved, qualified, bound or dispatchable inputs | Authority, permission and runtime negatives |
| R4-03 | Accept only R2 synthetic receipt with explicit private-review opt-in | Receipt and opt-in negatives |
| R4-04 | Owner-private proposal only; source bytes unchanged | CLI smoke, minimized output, no source writes |

Eight targeted tests passed locally. One owner-private read-only validation of saved candidate data also returned the expected unbound status; the result and identifiers are withheld from public CI. Full frontend, Windows and other repository CI are separate. The existing CI is extended to run only generated synthetic tests. No new dependency or live service. Revert the additive commit and CI step to roll back.
