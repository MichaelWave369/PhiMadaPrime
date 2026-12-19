# PDFPhi P02: cold offline Word-to-PDF
This additive candidate keeps P01 and its existing mailbox unchanged. P02 uses the same fixed Windows private file transport with a separate `pdfphi-mailbox-v2` slot. It stages no authority and does not launch a runner. Existing traffic, file return and digest checks still apply; P02 requires an exact prepared or recovered request even for file returns.

P02 pins PDFPhi parent `093f14d89f3811ffad66fb1fbf54e821134917e4`, candidate `b976bb87e016bb65b2e53b618d37a128bea68803` and tree `fec2ef4078867baf17b2832f28a1107ffc7ff231`. One browser-test file changes. The executor plan SHA-256 is `0f8710fdd43602ec447e46f92d5a3b99d911ec8f75ac76ef46992d14f86dc8b0`.

Before live use, independently qualify a private transport and fixed runner instance without giving that instance access to Office's other data. Verify candidate bytes, pinned tools, hold unsupported resource witnesses, and require explicit approval of one fresh request digest. Verify restart and cancellation separately. Return only the test evidence and diff; PR publication, merges and deployment are outside this candidate.
