"""Extraction du texte PDF page par page (PyMuPDF), en conservant le numéro de page PDF.

- Mise en page sur deux colonnes (Journal officiel) : colonne gauche puis colonne droite.
- En-têtes / pieds de page répétés (« JOURNAL OFFICIEL DE LA REPUBLIQUE DU SENEGAL », numéros
  de page, dates) supprimés par détection de lignes répétées.
- PDF scanné : OCR via Tesseract si disponible (TESSDATA_PREFIX), sinon erreur explicite.
"""
from __future__ import annotations

import hashlib
import logging
import os
import re
import shutil
import subprocess
import tempfile
import unicodedata
from collections import Counter
from dataclasses import dataclass, field
from pathlib import Path

import fitz  # PyMuPDF

log = logging.getLogger(__name__)

# Marqueurs de pagination : « page 3/78 », « - 12 - », « 418 »
_PAGE_MARKER = re.compile(r"^\s*(?:page\s*\d+\s*/\s*\d+|-\s*\d+\s*-|\d+\s*/\s*\d+|\d{1,4})\s*$", re.IGNORECASE)
_MIN_CHARS_PER_PAGE = 30


@dataclass
class PageText:
    pdf_page: int  # numérotation PDF, à partir de 1
    lines: list[str]


@dataclass
class ExtractionInfo:
    ocr_pages: int = 0
    two_column_pages: int = 0
    repeated_lines_removed: list[str] = field(default_factory=list)


class PdfExtractionError(Exception):
    pass


def clean_line(line: str) -> str:
    """Nettoyage minimal, sans reformulation du texte juridique."""
    line = unicodedata.normalize("NFC", line)
    line = (line.replace(" ", " ").replace("­", "").replace("’", "'")
                .replace("ﬁ", "fi").replace("ﬂ", "fl").replace("\x0c", ""))
    line = "".join(c for c in line if c == "\t" or unicodedata.category(c)[0] != "C")
    return re.sub(r"[ \t]+", " ", line).strip()


def _ordered_blocks(page) -> tuple[list[str], bool]:
    """Texte des blocs dans l'ordre de lecture ; gère les pages à deux colonnes."""
    width = page.rect.width
    mid = width / 2
    blocks = [b for b in page.get_text("blocks") if b[6] == 0 and b[4].strip()]
    narrow = [b for b in blocks if (b[2] - b[0]) < 0.55 * width]
    right = [b for b in narrow if b[0] >= mid - 0.05 * width]
    left = [b for b in narrow if b[2] <= mid + 0.05 * width]
    two_cols = len(right) >= 3 and len(left) >= 3

    if not two_cols:
        ordered = sorted(blocks, key=lambda b: (round(b[1], 1), b[0]))
        return [b[4] for b in ordered], False

    # Bandes séparées par les blocs pleine largeur ; dans chaque bande : gauche puis droite.
    full = sorted([b for b in blocks if b not in left and b not in right], key=lambda b: b[1])
    out: list[str] = []
    cuts = [-1.0] + [b[1] for b in full] + [page.rect.height + 1]
    for i in range(len(cuts) - 1):
        top, bottom = cuts[i], cuts[i + 1]
        if i > 0:
            out.append(full[i - 1][4])
        for col in (left, right):
            out.extend(b[4] for b in sorted(col, key=lambda b: b[1]) if top <= b[1] < bottom)
    return out, True


OCR_CACHE_DIR = Path(os.getenv("OCR_CACHE_DIR", Path(__file__).resolve().parent.parent / "data" / "ocr_cache"))
OCR_VERSION = "v2"  # changer pour invalider le cache après une modification de la méthode d'OCR
_OCR_DPI = 300


def _tesseract_cmd() -> str | None:
    cmd = os.getenv("TESSERACT_CMD")
    if cmd:
        return cmd
    prefix = os.getenv("TESSDATA_PREFIX")
    if prefix:
        exe = Path(prefix).parent / ("tesseract.exe" if os.name == "nt" else "tesseract")
        if exe.exists():
            return str(exe)
    return shutil.which("tesseract")


def _column_split(gray) -> int | None:
    """Abscisse de la gouttière centrale si la page est sur deux colonnes, sinon None."""
    import numpy as np
    h, w = gray.shape
    ink = (gray < 140).sum(axis=0).astype(float)
    smooth = np.convolve(ink, np.ones(25) / 25, mode="same")
    lo, hi = int(w * 0.38), int(w * 0.62)
    x = lo + int(np.argmin(smooth[lo:hi]))
    left, right = smooth[int(w * 0.1):int(w * 0.4)].mean(), smooth[int(w * 0.6):int(w * 0.9)].mean()
    if smooth[x] < 0.01 * h and left > 0.04 * h and right > 0.04 * h:
        return x
    return None


def _clean_ocr(text: str) -> str:
    lines = []
    for line in text.splitlines():
        line = re.sub(r"^\s*\S{1,2}\s*\|\s*", "", line)   # parasite de bord de colonne « ; | »
        line = re.sub(r"^\s*[^\w\s«(\-–]{1,2}\s+(?=\w)", "", line)
        if re.search(r"\w{2,}", line) or not line.strip():
            lines.append(line)
    return "\n".join(lines)


def _ocr_text(page, cache_dir: Path | None) -> str | None:
    """OCR d'une page avec Tesseract (colonne par colonne si la page en a deux).
    Résultat mis en cache sur disque par empreinte du PDF."""
    cache = cache_dir / f"p{page.number + 1:04d}.txt" if cache_dir else None
    if cache and cache.exists():
        return cache.read_text("utf-8")
    cmd = _tesseract_cmd()
    if not cmd:
        return None
    import numpy as np
    try:
        pix = page.get_pixmap(dpi=_OCR_DPI, colorspace=fitz.csGRAY)
        gray = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width)
        split = _column_split(gray)
        rect = page.rect
        if split is None:
            clips, psm = [rect], "3"
        else:
            xs = rect.x0 + split * rect.width / pix.width
            clips, psm = [fitz.Rect(rect.x0, rect.y0, xs, rect.y1), fitz.Rect(xs, rect.y0, rect.x1, rect.y1)], "4"
        parts = []
        with tempfile.TemporaryDirectory() as tmp:
            for i, clip in enumerate(clips):
                img = Path(tmp) / f"c{i}.png"
                page.get_pixmap(dpi=_OCR_DPI, clip=clip, colorspace=fitz.csGRAY).save(str(img))
                out = subprocess.run([cmd, str(img), "-", "-l", os.getenv("OCR_LANG", "fra"), "--psm", psm],
                                     capture_output=True, text=True, encoding="utf-8", timeout=180)
                parts.append(out.stdout)
        text = _clean_ocr("\n".join(parts))
    except Exception as exc:  # noqa: BLE001 — Tesseract absent, page illisible…
        log.warning("OCR impossible page %s : %s", page.number + 1, exc)
        return None
    if cache:
        cache.parent.mkdir(parents=True, exist_ok=True)
        cache.write_text(text, "utf-8")
    return text


def extract_pages(pdf_path: str) -> tuple[list[PageText], ExtractionInfo]:
    """Retourne les lignes nettoyées de chaque page + informations d'extraction.
    Lève PdfExtractionError si le PDF est illisible ou sans texte (et sans OCR disponible)."""
    try:
        doc = fitz.open(pdf_path)
    except Exception as exc:
        raise PdfExtractionError(f"Impossible d'ouvrir {pdf_path}: {exc}") from exc

    info = ExtractionInfo()
    raw_pages: list[list[str]] = []
    cache_dir = None
    with doc:
        for page in doc:
            chunks, two_cols = _ordered_blocks(page)
            info.two_column_pages += two_cols
            text = "\n".join(chunks)
            if len(text.strip()) < _MIN_CHARS_PER_PAGE:
                if cache_dir is None:
                    digest = hashlib.sha256(Path(pdf_path).read_bytes()).hexdigest()[:16]
                    cache_dir = OCR_CACHE_DIR / f"{digest}_{OCR_VERSION}"
                ocr = _ocr_text(page, cache_dir)
                if ocr:
                    text = ocr
                    info.ocr_pages += 1
            lines = [clean_line(l) for l in text.splitlines()]
            raw_pages.append([l for l in lines if l and not _PAGE_MARKER.match(l)])

    if not any(raw_pages):
        raise PdfExtractionError(
            f"{os.path.basename(pdf_path)} : aucun texte extractible (PDF scanné). "
            "OCR nécessaire : installer Tesseract (langue 'fra') et définir TESSDATA_PREFIX.")

    # En-têtes / pieds répétés : ligne courte (chiffres neutralisés) présente sur >= 30 % des pages.
    def norm(l: str) -> str:
        return re.sub(r"\d+", "#", l.lower())

    n = len(raw_pages)
    counts = Counter(k for lines in raw_pages for k in {norm(l) for l in lines if len(l) <= 60})
    repeated = {k for k, c in counts.items() if n >= 4 and c >= max(3, 0.3 * n) and not k.startswith("article")}
    info.repeated_lines_removed = sorted(repeated)

    pages = [PageText(pdf_page=i + 1, lines=[l for l in lines if norm(l) not in repeated])
             for i, lines in enumerate(raw_pages)]
    return pages, info
