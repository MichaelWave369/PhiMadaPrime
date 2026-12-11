# Offline PhiDiscovery subset

- Upstream: https://github.com/MichaelWave369/PhiDiscovery/tree/bb51df2fa556e9df1dba5bf14528ae725fc0fbc1
- Upstream Git blobs: LICENSE `92b43f19287df51f4d42cc97473b5492e50707c0`; `phidiscovery/__init__.py` `184c7d56a72b3307e98dea53e9079dbc10370780`; `engine.py` `7f7892ac9d15db20ffccf5d1aa538f043ffb8ff1`; `challenge.py` `2349a563a3c523dc9167484e44df406991b987a6`.
- The local `phidiscovery/domains/__init__.py` is explicitly **not** upstream: it admits only the fixed `finite_math` adapter and returns no science-domain rule. No model review backends or domain plugins are copied.
- Runtime source SHA-256 pins live in `../review_ft0.py`. The MIT terms are in LICENSE.
