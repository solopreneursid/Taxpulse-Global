"""Inventory official captured ZIP files without extracting untrusted paths."""
import json, pathlib, sys, zipfile, hashlib
root = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "evidence-output")
manifest = json.loads((root / "manifest.json").read_text())
rows = {r["id"]: r for r in manifest["rows"]}
result = []
for source_id in ("GB-PAYE-TEST-ZIP", "GB-NI-TEST-ZIP"):
    row = rows[source_id]
    if row["status"] != "captured":
        raise ValueError("Missing dataset: " + source_id)
    path = root / "objects" / (row["sha256"] + ".bin")
    if hashlib.sha256(path.read_bytes()).hexdigest() != row["sha256"]:
        raise ValueError("Dataset hash mismatch")
    with zipfile.ZipFile(path) as z:
        entries = z.infolist()
        if len(entries) > 256 or sum(e.file_size for e in entries) > 32 * 1024 * 1024:
            raise ValueError("Dataset expansion limit")
        inventory = []
        for e in entries:
            name = pathlib.PurePosixPath(e.filename)
            if name.is_absolute() or ".." in name.parts or "\\" in e.filename or e.flag_bits & 1:
                raise ValueError("Unsafe archive entry")
            if e.is_dir():
                continue
            data = z.read(e)
            inventory.append({"path": e.filename, "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()})
        result.append({"id": source_id, "archiveDigest": row["sha256"], "entries": inventory})
print(json.dumps({"status": "inventory-only; no statutory comparison claimed", "datasets": result}, indent=2))
