//! Experimental experiential evidence ledger. No human consciousness claims.
use std::fmt::Write as _;

const MAX_FIELD: usize = 4096;
const MAGIC: &[u8] = b"CONTINUUM-R01\n";
const DOMAIN: &[u8] = b"continuum-r01-event\0";

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Kind {
    Observation,
    SelfReport,
    Inference,
}
impl Kind {
    fn code(&self) -> u8 {
        match self {
            Self::Observation => 1,
            Self::SelfReport => 2,
            Self::Inference => 3,
        }
    }
    fn from_code(n: u8) -> Result<Self, String> {
        match n {
            1 => Ok(Self::Observation),
            2 => Ok(Self::SelfReport),
            3 => Ok(Self::Inference),
            _ => Err("unknown evidence kind".into()),
        }
    }
}
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Event {
    pub observer: String,
    pub source: String,
    pub tick: u64,
    pub kind: Kind,
    pub statement: String,
    pub purpose: String,
    pub consent: bool,
}
impl Event {
    fn validate(&self) -> Result<(), String> {
        for x in [&self.observer, &self.source, &self.statement, &self.purpose] {
            if x.trim().is_empty() || x.len() > MAX_FIELD || x.contains('\0') {
                return Err("invalid field".into());
            }
        }
        if self.tick == 0 {
            return Err("zero tick".into());
        }
        if !self.consent {
            return Err("explicit consent is required".into());
        }
        Ok(())
    }
    fn encode(&self) -> Vec<u8> {
        let mut out = Vec::new();
        for x in [&self.observer, &self.source] {
            field(&mut out, x.as_bytes());
        }
        out.extend_from_slice(&self.tick.to_be_bytes());
        out.push(self.kind.code());
        for x in [&self.statement, &self.purpose] {
            field(&mut out, x.as_bytes());
        }
        out.push(u8::from(self.consent));
        out
    }
    fn decode(bytes: &[u8]) -> Result<Self, String> {
        let mut r = Reader::new(bytes);
        let observer = r.text()?;
        let source = r.text()?;
        let tick = u64::from_be_bytes(r.take(8)?.try_into().map_err(|_| "tick")?);
        let kind = Kind::from_code(r.take(1)?[0])?;
        let statement = r.text()?;
        let purpose = r.text()?;
        let consent = match r.take(1)?[0] {
            1 => true,
            0 => false,
            _ => return Err("noncanonical consent".into()),
        };
        if !r.done() {
            return Err("trailing event bytes".into());
        }
        let event = Self {
            observer,
            source,
            tick,
            kind,
            statement,
            purpose,
            consent,
        };
        event.validate()?;
        Ok(event)
    }
}
fn field(out: &mut Vec<u8>, bytes: &[u8]) {
    out.extend_from_slice(&(bytes.len() as u32).to_be_bytes());
    out.extend_from_slice(bytes);
}
struct Reader<'a> {
    data: &'a [u8],
    pos: usize,
}
impl<'a> Reader<'a> {
    fn new(data: &'a [u8]) -> Self {
        Self { data, pos: 0 }
    }
    fn take(&mut self, n: usize) -> Result<&'a [u8], String> {
        if n > self.data.len().saturating_sub(self.pos) {
            return Err("truncated record".into());
        }
        let ret = &self.data[self.pos..self.pos + n];
        self.pos += n;
        Ok(ret)
    }
    fn text(&mut self) -> Result<String, String> {
        let len = u32::from_be_bytes(self.take(4)?.try_into().map_err(|_| "length")?) as usize;
        if len > MAX_FIELD {
            return Err("oversized field".into());
        }
        String::from_utf8(self.take(len)?.to_vec()).map_err(|_| "invalid utf8".into())
    }
    fn done(&self) -> bool {
        self.pos == self.data.len()
    }
}
#[derive(Default)]
pub struct Ledger {
    entries: Vec<Event>,
    roots: Vec<[u8; 32]>,
}
impl Ledger {
    pub fn new() -> Self {
        Self::default()
    }
    pub fn append(&mut self, e: Event) -> Result<(), String> {
        e.validate()?;
        if let Some(last) = self.entries.last() {
            if e.tick <= last.tick {
                return Err("ticks must strictly increase".into());
            }
        }
        if self.entries.iter().any(|x| x == &e) {
            return Err("duplicate event".into());
        }
        let prior = self.roots.last().copied().unwrap_or([0u8; 32]);
        let bytes = e.encode();
        let mut message = Vec::with_capacity(DOMAIN.len() + 32 + 4 + bytes.len());
        message.extend_from_slice(DOMAIN);
        message.extend_from_slice(&prior);
        field(&mut message, &bytes);
        self.roots.push(sha256(&message));
        self.entries.push(e);
        Ok(())
    }
    pub fn len(&self) -> usize {
        self.entries.len()
    }
    pub fn is_empty(&self) -> bool {
        self.entries.is_empty()
    }
    pub fn root(&self) -> [u8; 32] {
        self.roots.last().copied().unwrap_or([0u8; 32])
    }
    pub fn root_hex(&self) -> String {
        hex(&self.root())
    }
    pub fn events(&self) -> &[Event] {
        &self.entries
    }
    pub fn export(&self) -> Vec<u8> {
        let mut out = MAGIC.to_vec();
        out.extend_from_slice(&(self.entries.len() as u32).to_be_bytes());
        for (e, root) in self.entries.iter().zip(self.roots.iter()) {
            field(&mut out, &e.encode());
            out.extend_from_slice(root);
        }
        out.extend_from_slice(&self.root());
        out
    }
    pub fn import(bytes: &[u8]) -> Result<Self, String> {
        if bytes.len() < MAGIC.len() + 4 + 32 || !bytes.starts_with(MAGIC) {
            return Err("invalid version or header".into());
        }
        let mut r = Reader::new(&bytes[MAGIC.len()..]);
        let count = u32::from_be_bytes(r.take(4)?.try_into().map_err(|_| "count")?) as usize;
        if count > 10000 {
            return Err("too many events".into());
        }
        let mut ledger = Ledger::new();
        for _ in 0..count {
            let len = u32::from_be_bytes(r.take(4)?.try_into().map_err(|_| "length")?) as usize;
            if len > 4 * MAX_FIELD + 26 {
                return Err("oversized record".into());
            }
            let e = Event::decode(r.take(len)?)?;
            let expected: [u8; 32] = r.take(32)?.try_into().map_err(|_| "digest")?;
            ledger.append(e)?;
            if ledger.root() != expected {
                return Err("event digest mismatch".into());
            }
        }
        let root = r.take(32)?;
        if !r.done() || root != ledger.root() {
            return Err("root or trailing bytes mismatch".into());
        }
        if ledger.export() != bytes {
            return Err("noncanonical ledger".into());
        }
        Ok(ledger)
    }
}
pub fn hex(bytes: &[u8]) -> String {
    let mut s = String::new();
    for b in bytes {
        let _ = write!(&mut s, "{b:02x}");
    }
    s
}

// SHA-256 reference implementation (FIPS 180-4), implemented locally for offline builds.
pub fn sha256(data: &[u8]) -> [u8; 32] {
    const K: [u32; 64] = [
        0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4,
        0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe,
        0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f,
        0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7,
        0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc,
        0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
        0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116,
        0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
        0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7,
        0xc67178f2,
    ];
    let mut h: [u32; 8] = [
        0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab,
        0x5be0cd19,
    ];
    let bit_len = (data.len() as u64).wrapping_mul(8);
    let mut msg = data.to_vec();
    msg.push(0x80);
    while msg.len() % 64 != 56 {
        msg.push(0);
    }
    msg.extend_from_slice(&bit_len.to_be_bytes());
    for chunk in msg.as_chunks::<64>().0 {
        let mut w = [0u32; 64];
        for (i, word) in w.iter_mut().take(16).enumerate() {
            *word = u32::from_be_bytes(chunk[i * 4..i * 4 + 4].try_into().expect("four bytes"));
        }
        for i in 16..64 {
            let s0 = w[i - 15].rotate_right(7) ^ w[i - 15].rotate_right(18) ^ (w[i - 15] >> 3);
            let s1 = w[i - 2].rotate_right(17) ^ w[i - 2].rotate_right(19) ^ (w[i - 2] >> 10);
            w[i] = w[i - 16]
                .wrapping_add(s0)
                .wrapping_add(w[i - 7])
                .wrapping_add(s1);
        }
        let [mut a, mut b, mut c, mut d, mut e, mut f, mut g, mut hh] = h;
        for i in 0..64 {
            let s1 = e.rotate_right(6) ^ e.rotate_right(11) ^ e.rotate_right(25);
            let ch = (e & f) ^ (!e & g);
            let temp1 = hh
                .wrapping_add(s1)
                .wrapping_add(ch)
                .wrapping_add(K[i])
                .wrapping_add(w[i]);
            let s0 = a.rotate_right(2) ^ a.rotate_right(13) ^ a.rotate_right(22);
            let maj = (a & b) ^ (a & c) ^ (b & c);
            let temp2 = s0.wrapping_add(maj);
            hh = g;
            g = f;
            f = e;
            e = d.wrapping_add(temp1);
            d = c;
            c = b;
            b = a;
            a = temp1.wrapping_add(temp2);
        }
        for (dst, src) in h.iter_mut().zip([a, b, c, d, e, f, g, hh]) {
            *dst = dst.wrapping_add(src);
        }
    }
    let mut out = [0u8; 32];
    for (i, word) in h.iter().enumerate() {
        out[i * 4..i * 4 + 4].copy_from_slice(&word.to_be_bytes());
    }
    out
}
#[cfg(test)]
mod tests {
    use super::*;
    fn event(tick: u64, kind: Kind) -> Event {
        Event {
            observer: "synthetic-observer".into(),
            source: "fixture".into(),
            tick,
            kind,
            statement: "Blue lamp observed".into(),
            purpose: "research".into(),
            consent: true,
        }
    }
    #[test]
    fn sha_vectors() {
        assert_eq!(
            hex(&sha256(b"")),
            "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
        );
        assert_eq!(
            hex(&sha256(b"abc")),
            "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
        );
    }
    #[test]
    fn roundtrip() {
        let mut l = Ledger::new();
        l.append(event(1, Kind::Observation)).unwrap();
        l.append(event(2, Kind::SelfReport)).unwrap();
        l.append(event(3, Kind::Inference)).unwrap();
        let bytes = l.export();
        let replay = Ledger::import(&bytes).unwrap();
        assert_eq!(replay.export(), bytes);
        assert_eq!(replay.root(), l.root());
        assert_eq!(replay.events()[2].kind, Kind::Inference);
    }
    #[test]
    fn corruption() {
        let mut l = Ledger::new();
        l.append(event(1, Kind::Observation)).unwrap();
        let mut bytes = l.export();
        let n = bytes.len();
        bytes[n - 34] ^= 1;
        assert!(Ledger::import(&bytes).is_err());
        let mut b = l.export();
        b.pop();
        assert!(Ledger::import(&b).is_err());
        let mut b = l.export();
        b.push(0);
        assert!(Ledger::import(&b).is_err());
        let mut b = l.export();
        b[0] = 0;
        assert!(Ledger::import(&b).is_err());
    }
    #[test]
    fn refusal() {
        let mut l = Ledger::new();
        let mut e = event(1, Kind::Observation);
        e.consent = false;
        assert!(l.append(e).is_err());
        l.append(event(1, Kind::Observation)).unwrap();
        assert!(l.append(event(1, Kind::Inference)).is_err());
        assert!(l.append(event(2, Kind::Observation)).is_ok());
        assert!(l.append(event(2, Kind::Observation)).is_err());
        let mut e = event(3, Kind::Observation);
        e.statement = "".into();
        assert!(l.append(e).is_err());
    }
    #[test]
    fn unknown_kind() {
        let mut e = event(1, Kind::Observation).encode();
        let k = 4 + ("synthetic-observer".len()) + 4 + ("fixture".len()) + 8;
        e[k] = 255;
        assert!(Event::decode(&e).is_err());
    }
    #[test]
    fn invalid_utf8() {
        let mut e = event(1, Kind::Observation).encode();
        e[4] = 255;
        assert!(Event::decode(&e).is_err());
    }
}
