//! User-selected working tree. Fixed names only. No Git config, hooks,
//! credential sources, general file API, commands or checkout mutations.
use crate::{
    office_monday::sha,
    ori_memory::{read_bounded, safe_meta},
};
use serde_json::{json, Value};
use std::{
    io::ErrorKind,
    path::Path,
    time::{Duration, Instant},
};

pub(crate) const SOURCES: [&str; 8] = [
    "README.md",
    "Cargo.toml",
    "package.json",
    "pyproject.toml",
    "src/lib.rs",
    "src/main.rs",
    "src/index.js",
    "src/main.py",
];
fn check_normal_file(p: &Path) -> Result<bool, String> {
    match safe_meta(p) {
        Ok(meta) if meta.is_file() => Ok(true),
        Err(e) if e.kind() == ErrorKind::NotFound => Ok(false),
        _ => Err("Refusing a link or non-file in this selection.".into()),
    }
}
fn directory(p: &Path) -> Result<bool, String> {
    match safe_meta(p) {
        Ok(meta) if meta.is_dir() => Ok(true),
        Err(e) if e.kind() == ErrorKind::NotFound => Ok(false),
        _ => Err("Select a normal local folder without linked subdirectories.".into()),
    }
}
fn head(root: &Path) -> Result<String, String> {
    let dir = root.join(".git");
    if !directory(&dir)? {
        return Err("Choose the root of a local Git checkout with its own .git directory.".into());
    }
    let read = |p: &Path| {
        String::from_utf8(
            read_bounded(p, 256).map_err(|_| "Cannot read the local HEAD or loose branch ref.")?,
        )
        .map_err(|_| "Invalid ref encoding.".to_owned())
    };
    let raw = read(&dir.join("HEAD"))?;
    let id = if let Some(branch) = raw.trim().strip_prefix("ref: refs/heads/") {
        let mut path = dir;
        for name in ["refs", "heads"] {
            path.push(name);
            if !directory(&path)? {
                return Err("Missing local branch refs.".into());
            }
        }
        let mut parts = branch.split('/').peekable();
        while let Some(name) = parts.next() {
            if name.is_empty()
                || name.starts_with('.')
                || name.ends_with('.')
                || name.contains("..")
                || !name
                    .bytes()
                    .all(|b| b.is_ascii_alphanumeric() || b"_-.".contains(&b))
            {
                return Err("Unsupported local ref component.".into());
            }
            #[cfg(windows)]
            if matches!(
                name.split('.')
                    .next()
                    .unwrap_or("")
                    .to_ascii_uppercase()
                    .as_str(),
                "CON" | "AUX" | "PRN" | "NUL"
            ) || ["COM", "LPT"].iter().any(|s| {
                name.to_ascii_uppercase().starts_with(*s)
                    && name.as_bytes().get(3).is_some_and(u8::is_ascii_digit)
            }) {
                return Err("Device names are not supported.".into());
            }
            path.push(name);
            if parts.peek().is_some() && !directory(&path)? {
                return Err("Missing branch directory.".into());
            }
        }
        read(&path)?
    } else {
        raw
    };
    let id = id.trim();
    if id.len() != 40
        || id == "0".repeat(40)
        || !id
            .bytes()
            .all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b))
    {
        return Err("A full local SHA-1 HEAD is required.".into());
    }
    Ok(id.into())
}
pub fn inspect(root: &Path) -> Result<Value, String> {
    let start = Instant::now();
    if !directory(root)? {
        return Err("Missing checkout.".into());
    }
    let first = head(root)?;
    let mut files = Vec::new();
    let mut skipped = Vec::new();
    let src = directory(&root.join("src"))?;
    for name in SOURCES {
        if name.starts_with("src/") && !src {
            continue;
        }
        if start.elapsed() > Duration::from_secs(5) {
            return Err("Project read budget elapsed.".into());
        }
        let p = root.join(name);
        if !check_normal_file(&p)? {
            continue;
        }
        let Ok(bytes) = read_bounded(&p, 65536) else {
            skipped.push(name);
            continue;
        };
        let Ok(text) = std::str::from_utf8(&bytes) else {
            skipped.push(name);
            continue;
        };
        if text.contains('\0') {
            skipped.push(name);
            continue;
        }
        files.push(json!({"name":name,"sha256":sha(&bytes),"text":text}));
    }
    if head(root)? != first {
        return Err("HEAD changed during inspection. Re-select the checkout.".into());
    }
    Ok(
        json!({"schema":"phimada.working-tree.v1","name":root.file_name().and_then(|s|s.to_str()).unwrap_or(""),
        "head":first,"files":files,"skipped":skipped,"authority":"none","network":false,"checkout_write":false}),
    )
}
#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;
    #[test]
    fn local_tree_is_scoped_and_read_only() {
        let root = std::env::temp_dir().join(format!(
            "sovereign-read-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        fs::create_dir(&root).unwrap();
        fs::create_dir_all(root.join(".git/refs/heads/feature")).unwrap();
        fs::write(root.join(".git/HEAD"), "ref: refs/heads/feature/test\n").unwrap();
        fs::write(root.join(".git/refs/heads/feature/test"), "a".repeat(40)).unwrap();
        fs::write(root.join("README.md"), "sample\n").unwrap();
        fs::write(root.join(".env"), "do not read").unwrap();
        fs::write(root.join("package.json"), "x".repeat(65537)).unwrap();
        let snapshot = inspect(&root).unwrap();
        assert_eq!(snapshot["files"].as_array().unwrap().len(), 1);
        assert_eq!(snapshot["skipped"], json!(["package.json"]));
        assert!(!snapshot.to_string().contains("do not read"));
        assert_eq!(snapshot["files"][0]["sha256"], sha(b"sample\n"));
        assert_eq!(
            fs::read_to_string(root.join("README.md")).unwrap(),
            "sample\n"
        );
        fs::write(root.join(".git/HEAD"), "ref: refs/heads/../../.env").unwrap();
        assert!(inspect(&root).is_err());
        fs::write(root.join(".git/HEAD"), "b".repeat(40)).unwrap();
        assert_eq!(inspect(&root).unwrap()["head"], "b".repeat(40));
        #[cfg(unix)]
        {
            std::os::unix::fs::symlink(root.join(".env"), root.join("Cargo.toml")).unwrap();
            assert!(inspect(&root).is_err());
        }
        fs::remove_dir_all(root).unwrap();
    }
}
