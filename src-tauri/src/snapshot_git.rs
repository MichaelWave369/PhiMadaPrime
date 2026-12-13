//! Construct a deterministic, independent one-file SHA-256 Git repository.
//! No Git executable, source object store, config, hooks, remotes or alternates.
//! The synthetic root records ONLY the approved original file. The proposal
//! lives in the worktree, never in the index or the synthetic baseline commit.
use super::Res;
use flate2::{write::ZlibEncoder, Compression};
use sha2::{Digest, Sha256};
use std::{collections::BTreeMap, io::Write};

pub(super) type Files = BTreeMap<String, Vec<u8>>;
pub(super) const DIRS: &[&str] = &[
    "tree",
    "tree/.git",
    "tree/.git/refs",
    "tree/.git/refs/heads",
    "tree/.git/refs/tags",
    "tree/.git/objects",
];
const CONFIG:&[u8]=b"[core]\n\trepositoryformatversion = 1\n\tbare = false\n\tfilemode = false\n\tautocrlf = false\n[extensions]\n\tobjectformat = sha256\n";
fn hex(id: &[u8]) -> String {
    id.iter().map(|b| format!("{b:02x}")).collect()
}
fn object(files: &mut Files, kind: &str, bytes: &[u8]) -> Res<[u8; 32]> {
    let mut raw = format!("{} {}\0", kind, bytes.len()).into_bytes();
    raw.extend(bytes);
    let id: [u8; 32] = Sha256::digest(&raw).into();
    let path = hex(&id);
    let mut zip = ZlibEncoder::new(Vec::new(), Compression::none());
    zip.write_all(&raw)
        .map_err(|_| "Cannot encode snapshot object.")?;
    files.insert(
        format!("tree/.git/objects/{}/{}", &path[..2], &path[2..]),
        zip.finish().map_err(|_| "Cannot finish snapshot object.")?,
    );
    Ok(id)
}
fn tree(files: &mut Files, mode: &str, name: &str, id: &[u8; 32]) -> Res<[u8; 32]> {
    let mut entry = format!("{mode} {name}\0").into_bytes();
    entry.extend(id);
    object(files, "tree", &entry)
}
fn index(path: &str, blob: &[u8; 32]) -> Vec<u8> {
    // DIRC v2, one regular file. A zero stat cache forces comparison with the blob.
    let mut data = b"DIRC\0\0\0\x02\0\0\0\x01".to_vec();
    let start = data.len();
    for n in [0, 0, 0, 0, 0, 0, 0o100644u32, 0, 0, 0] {
        data.extend(n.to_be_bytes());
    }
    data.extend(blob);
    data.extend((path.len() as u16).to_be_bytes());
    data.extend(path.as_bytes());
    data.push(0);
    while (data.len() - start) % 8 != 0 {
        data.push(0);
    }
    let trailer = Sha256::digest(&data);
    data.extend(trailer);
    data
}
pub(super) fn build(path: &str, base: &str, draft: &str) -> Res<(String, Files)> {
    if !crate::project_snapshot::SOURCES.contains(&path) {
        return Err("Unknown snapshot file.".into());
    }
    let mut files = Files::new();
    let blob = object(&mut files, "blob", base.as_bytes())?;
    let root = if let Some(leaf) = path.strip_prefix("src/") {
        let subtree = tree(&mut files, "100644", leaf, &blob)?;
        tree(&mut files, "40000", "src", &subtree)?
    } else {
        tree(&mut files, "100644", path, &blob)?
    };
    let author = "PhiMadaPrime <snapshot@office.invalid> 946684800 +0000";
    let body=format!("tree {}\nauthor {author}\ncommitter {author}\n\nPrivate one-file snapshot for review only\n",hex(&root));
    let head = hex(&object(&mut files, "commit", body.as_bytes())?);
    files.insert("tree/.git/config".into(), CONFIG.to_vec());
    files.insert("tree/.git/HEAD".into(), format!("{head}\n").into_bytes());
    files.insert("tree/.git/index".into(), index(path, &blob));
    files.insert(format!("tree/{path}"), draft.as_bytes().to_vec());
    Ok((head, files))
}
