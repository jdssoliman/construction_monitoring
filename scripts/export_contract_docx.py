from __future__ import annotations

import html
import re
import zipfile
from pathlib import Path


def _para(text: str) -> str:
    t = html.escape(text)
    # Preserve multiple spaces (Word collapses spaces by default)
    t = t.replace("  ", "\u00A0 ")
    return (
        "<w:p><w:r><w:t xml:space=\"preserve\">"
        + t
        + "</w:t></w:r></w:p>"
    )


def md_to_paragraphs(md: str) -> list[str]:
    out: list[str] = []
    for raw in md.splitlines():
        line = raw.rstrip("\n")

        if not line.strip():
            # Blank line -> visual spacing
            out.append(_para(""))
            continue

        # Remove markdown formatting for doc output (simple, readable conversion)
        line = re.sub(r"^#{1,6}\s*", "", line)  # headings
        line = line.replace("**", "")
        line = line.replace("*(Optional alternative: ", "Optional alternative: ")
        line = line.replace(")*", "")
        out.append(_para(line))
    return out


def build_docx(md_path: Path, out_path: Path) -> None:
    md = md_path.read_text(encoding="utf-8")
    paras = md_to_paragraphs(md)

    document_xml = (
        "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>"
        "<w:document xmlns:w=\"http://schemas.openxmlformats.org/wordprocessingml/2006/main\">"
        "<w:body>"
        + "".join(paras)
        + "<w:sectPr><w:pgSz w:w=\"12240\" w:h=\"15840\"/></w:sectPr>"
        "</w:body></w:document>"
    )

    content_types = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>
"""

    rels = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>
"""

    out_path.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(out_path, "w", compression=zipfile.ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml", content_types)
        z.writestr("_rels/.rels", rels)
        z.writestr("word/document.xml", document_xml)


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1]
    md_path = root / "BATBI_Software_Development_Agreement.md"
    out_path = root / "BATBI_Software_Development_Agreement.docx"
    build_docx(md_path, out_path)
    print(f"Wrote {out_path}")

