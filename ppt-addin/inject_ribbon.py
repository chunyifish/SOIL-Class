#!/usr/bin/env python3
"""Inject customUI14.xml and Ribbon PNG icons into a compiled PowerPoint .ppam file."""

import sys
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ADDIN_DIR = ROOT / "ppt-addin"
SRC_DIR = ADDIN_DIR / "src"
ICONS_DIR = ADDIN_DIR / "icons"

REL_NS = "http://schemas.openxmlformats.org/package/2006/relationships"
CT_NS = "http://schemas.openxmlformats.org/package/2006/content-types"
CUSTOM_UI_14_REL_TYPE = "http://schemas.microsoft.com/office/2007/relationships/ui/extensibility"
IMAGE_REL_TYPE = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/image"


def inject_ribbon(ppam_path: Path) -> None:
    if not ppam_path.exists():
        raise FileNotFoundError(f"Missing .ppam file: {ppam_path}")

    custom_ui_xml = (SRC_DIR / "customUI14.xml").read_bytes()
    icon_files = sorted(ICONS_DIR.glob("icon_*.png"))
    if not icon_files:
        raise FileNotFoundError(f"No Ribbon icon PNGs found in {ICONS_DIR}")

    ET.register_namespace("", REL_NS)

    tmp_path = ppam_path.with_suffix(".ppam.tmp")
    with zipfile.ZipFile(ppam_path, "r") as zin:
        entries = {name: zin.read(name) for name in zin.namelist()}

    # 1. Update _rels/.rels to point to customUI/customUI14.xml
    rels_root = ET.fromstring(entries["_rels/.rels"])
    existing_ids = set()
    has_custom_ui = False
    for rel in rels_root.findall(f"{{{REL_NS}}}Relationship"):
        rid = rel.attrib.get("Id", "")
        existing_ids.add(rid)
        if rel.attrib.get("Type") == CUSTOM_UI_14_REL_TYPE:
            rel.attrib["Target"] = "customUI/customUI14.xml"
            has_custom_ui = True

    if not has_custom_ui:
        n = 1
        while f"rIdSoilUI{n}" in existing_ids:
            n += 1
        ET.SubElement(
            rels_root,
            f"{{{REL_NS}}}Relationship",
            {
                "Id": f"rIdSoilUI{n}",
                "Type": CUSTOM_UI_14_REL_TYPE,
                "Target": "customUI/customUI14.xml",
            },
        )
    entries["_rels/.rels"] = ET.tostring(rels_root, encoding="utf-8", xml_declaration=True)

    # 2. Ensure [Content_Types].xml declares png extension
    ET.register_namespace("", CT_NS)
    ct_root = ET.fromstring(entries["[Content_Types].xml"])
    has_png = any(
        el.attrib.get("Extension", "").lower() == "png"
        for el in ct_root.findall(f"{{{CT_NS}}}Default")
    )
    if not has_png:
        ET.SubElement(
            ct_root,
            f"{{{CT_NS}}}Default",
            {"Extension": "png", "ContentType": "image/png"},
        )
    entries["[Content_Types].xml"] = ET.tostring(ct_root, encoding="utf-8", xml_declaration=True)

    # 3. Build customUI/_rels/customUI14.xml.rels mapping each icon_id -> images/<icon_id>.png
    ET.register_namespace("", REL_NS)
    ui_rels = ET.Element(f"{{{REL_NS}}}Relationships")
    for icon_file in icon_files:
        icon_id = icon_file.stem
        ET.SubElement(
            ui_rels,
            f"{{{REL_NS}}}Relationship",
            {
                "Id": icon_id,
                "Type": IMAGE_REL_TYPE,
                "Target": f"images/{icon_file.name}",
            },
        )
        entries[f"customUI/images/{icon_file.name}"] = icon_file.read_bytes()

    entries["customUI/customUI14.xml"] = custom_ui_xml
    entries["customUI/_rels/customUI14.xml.rels"] = ET.tostring(
        ui_rels, encoding="utf-8", xml_declaration=True
    )

    with zipfile.ZipFile(tmp_path, "w", compression=zipfile.ZIP_DEFLATED) as zout:
        for name, data in entries.items():
            zout.writestr(name, data)

    tmp_path.replace(ppam_path)
    print(f"Injected customUI14.xml and {len(icon_files)} icons into {ppam_path}")


if __name__ == "__main__":
    target = Path(sys.argv[1]) if len(sys.argv) > 1 else ADDIN_DIR / "SOIL-Class-Badges.ppam"
    inject_ribbon(target)
