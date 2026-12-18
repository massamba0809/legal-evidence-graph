"""Segmentation en articles et détection des références explicites entre articles.

Principes :
  - aucun contenu inventé : un article douteux est conservé avec des `extraction_warnings` ;
  - NO EVIDENCE, NO RELATION : une relation n'est créée que si la citation figure
    littéralement dans le texte (evidence_text = sous-chaîne exacte de `content`)
    ET que l'article cible existe dans le corpus.

Contrat d'article (partagé avec retrieval/ — ne pas renommer ces champs) :
    document_id, article_id, article_number, content, pdf_page, source_url,
    document_title, document_type, effective_date, status, references
Champs additionnels (facultatifs) : pdf_page_end, section, heading_note, extraction_warnings.
"""
from __future__ import annotations

import re
import unicodedata
from collections import Counter

from ingestion.pdf_extractor import PageText

# --------------------------------------------------------------------------- #
# Numéros d'articles
# --------------------------------------------------------------------------- #
_SUFFIXES = ("bis", "ter", "quater", "quinquies", "sexies")
_NUM = (
    r"(?P<num>premier|PREMIER|1\s*er|"
    r"(?P<prefix>[LRD])?\s*\.?\s*(?P<digits>\d+(?:-\d+)*))"
    r"(?:\s*(?P<suffix>" + "|".join(_SUFFIXES) + r")\b)?"
)

# Début d'article : « Article 1 », « ARTICLE 1er », « Article premier », « Art. L.12. - Texte »,
# « Article L.49. (Loi 2015-04 du 12 Février 2015) »
# Variantes d'OCR tolérées : « Articie », « Articië », « Art 4 — », « Art. 2, - », « Art. 7 = ».
_ART_HEAD = re.compile(r"^(?:ARTICLE|Arti[cç][l1iIïë][eëé]|ART\s?[.,]?|Art\s?[.,]?)\s*" + _NUM
                       + r"\s*(?P<sep>[.,:=\-–—])?\s*(?P<rest>.*)$")

_SECTION_HEAD = re.compile(r"^(LIVRE|TITRE|CHAPITRE|SOUS-SECTION|SECTION|PARAGRAPHE)\b")
_SECTION_LEVELS = ["LIVRE", "TITRE", "CHAPITRE", "SECTION", "SOUS-SECTION", "PARAGRAPHE"]
_SECTION_NUMBERED = re.compile(r"^(?:Livre|Titre|Chapitre|Section|Sous-section|Paragraphe)\s+"
                               r"(?:premier|première|unique|\d+|[IVXLC]+)\b\s*[:.\-–]", re.IGNORECASE)
# Intitulé d'un acte dans un Journal officiel : « LOI n° 2026-xx du ... », « Décret n° ... »
_ACT_HEAD = re.compile(r"^(?:LOI|Loi|DECRET|DÉCRET|Décret|ARRETE|ARRÊTÉ|Arrêté|ORDONNANCE|Ordonnance)"
                       r"\s+(?:n°|N°|no|n\s?°|organique|interministériel)", re.UNICODE)


def number_key(prefix: str | None, digits: str, suffix: str | None = None) -> str:
    """Clé de comparaison : L.49 / L 49 / l.49 -> 'L49' ; 56 bis -> '56BIS'."""
    return f"{(prefix or '').upper()}{int(digits.split('-')[0])}{'-' + '-'.join(digits.split('-')[1:]) if '-' in digits else ''}{(suffix or '').upper()}"


def _display_number(prefix: str | None, digits: str, suffix: str | None) -> str:
    base = f"{prefix.upper()}.{digits}" if prefix else digits
    return f"{base} {suffix.lower()}" if suffix else base


def _id_number(prefix: str | None, digits: str, suffix: str | None) -> str:
    head, *tail = digits.split("-")
    part = f"{(prefix or '').upper()}{int(head):03d}" + "".join(f"_{t}" for t in tail)
    return part + (f"_{suffix.upper()}" if suffix else "")


def _parse_heading(line: str) -> dict | None:
    m = _ART_HEAD.match(line)
    if not m:
        return None
    rest, sep = m.group("rest").strip(), m.group("sep")
    if sep:
        rest = rest.lstrip("-–— ").strip()  # « Article 3. - Définitions »
    # Une ligne commençant par « Article 12 du Code ... » au fil du texte n'est pas un titre.
    if rest and not (rest.startswith("(") or sep or rest[0].isupper()):
        return None
    num = m.group("num")
    if re.fullmatch(r"premier|PREMIER|1\s*er", num):
        prefix, digits = None, "1"
    else:
        prefix, digits = m.group("prefix"), m.group("digits")
    suffix = m.group("suffix")
    note, inline = None, ""
    if rest.startswith("("):
        close = rest.find(")")
        note = rest[: close + 1] if close != -1 else rest
        inline = rest[close + 1:].strip(" .-–—") if close != -1 else ""
    else:
        inline = rest
    # Intitulé d'article (« Embauche », « Définitions ») : court, sans ponctuation finale.
    # Le texte reste aussi dans `content` (aucune perte si l'heuristique se trompe).
    title = inline if inline and len(inline) <= 80 and len(inline.split()) <= 12 \
        and not re.search(r"[.;:,]$", inline) else None
    return {
        "key": number_key(prefix, digits, suffix),
        "article_number": _display_number(prefix, digits, suffix),
        "id_number": _id_number(prefix, digits, suffix),
        "prefix": (prefix or "").upper(),
        "digits": int(digits.split("-")[0]),
        "heading_note": note,
        "inline_text": inline,
        "article_title": title,
    }


_COMPOUND_PREFIXES = {"sous", "non", "avant", "après", "demi", "semi", "anti", "contre", "sur", "co",
                      "ex", "vice", "porte", "au", "vis", "là", "grand", "mi", "quasi", "auto", "arrière", "c'est", "est",
                      "peut", "a", "dit", "dite", "ci", "celui", "celle", "lui", "elle", "eux", "vous"}
# Fin du texte normatif d'un article : annexes, formule de promulgation, partie non officielle.
_END_OF_ARTICLES = re.compile(
    r"^(?:P\s*A\s*R\s*T\s*I\s*E\s+N\s*O\s*N|PARTIE NON OFFICIELLE|ANNONCES\b|AVIS DE PERTE|"
    r"ANNEXE\s+(?:[IVX]+|\d+)\b|Fait à .{2,40}, le\b|RUFISQUE - Imprimerie)")


def _join_lines(lines: list[str]) -> str:
    """Recolle les lignes PDF : saut de ligne conservé après une fin de phrase, espace sinon."""
    out = ""
    for line in lines:
        if not out:
            out = line
        elif out.endswith("-") and line[:1].islower():
            # Césure en fin de ligne (« Tra- / vail ») : on recolle le mot, sauf préfixe composé.
            word = re.search(r"(\w+)-$", out)
            if word and out[-2:-1].isalpha() and word.group(1).lower() not in _COMPOUND_PREFIXES:
                out = out[:-1] + line
            else:
                out += line
        elif re.search(r"[.;:!?»]$", out):
            out += "\n" + line
        else:
            out += " " + line
    return out.strip()


# --------------------------------------------------------------------------- #
# Segmentation
# --------------------------------------------------------------------------- #
def parse_articles(pages: list[PageText], meta: dict) -> tuple[list[dict], dict]:
    """Découpe le texte en articles. Retourne (articles, rapport d'extraction)."""
    doc_id = meta["document_id"]
    sections: dict[str, str] = {}
    pending_section: list[str] | None = None
    current: dict | None = None
    raw: list[dict] = []
    preamble_lines = 0
    last_act: str | None = None
    trailing_lines = 0  # lignes hors articles (annexes, signatures, annonces) non rattachées

    def flush_section():
        nonlocal pending_section
        if pending_section:
            title = " ".join(pending_section)
            level = _SECTION_HEAD.match(title.upper()).group(1)
            idx = _SECTION_LEVELS.index(level)
            for lower in _SECTION_LEVELS[idx:]:
                sections.pop(lower, None)
            sections[level] = title
            pending_section = None

    for page in pages:
        for line in page.lines:
            head = _parse_heading(line)
            if head:
                flush_section()
                current = {**head, "pdf_page": page.pdf_page, "pdf_page_end": page.pdf_page,
                           "section": " > ".join(sections[l] for l in _SECTION_LEVELS if l in sections),
                           "act_title": last_act, "body_lines": 0,
                           "lines": [head["inline_text"]] if head["inline_text"] else []}
                raw.append(current)
                continue
            if _SECTION_HEAD.match(line.upper()) and (line.upper() == line or _SECTION_NUMBERED.match(line)):
                flush_section()
                pending_section = [line]
                continue
            # Suite d'un intitulé de section en majuscules sur plusieurs lignes
            if pending_section is not None and line.upper() == line and re.search(r"[A-Z]", line):
                pending_section.append(line)
                continue
            if current is not None and _END_OF_ARTICLES.match(line):
                current["closed"] = True
            flush_section()
            if _ACT_HEAD.match(line):
                last_act = line
                sections.clear()
            if current is None:
                preamble_lines += 1
                continue
            if current.get("closed"):
                trailing_lines += 1
                continue
            current["lines"].append(line)
            current["body_lines"] += 1
            current["pdf_page_end"] = page.pdf_page

    raw, toc_dropped = _drop_table_of_contents(raw)
    segments = _assign_segments(raw)
    seg_keys: dict[int, set] = {}
    for a in raw:
        seg_keys.setdefault(a["segment"], set()).add(a["key"])
    remnants = {k for k, keys in seg_keys.items()
                if len(keys) <= 2 and k + 1 in seg_keys and keys <= seg_keys[k + 1]}
    if remnants:
        toc_dropped += sum(1 for a in raw if a["segment"] in remnants)
        raw = [a for a in raw if a["segment"] not in remnants]
        segments = _assign_segments(raw)

    # Construction des objets au contrat + contrôles de qualité
    key_counts = Counter((a["segment"], a["key"]) for a in raw)
    seen: Counter = Counter()
    articles: list[dict] = []
    prev_digits: dict[tuple, int] = {}
    for a in raw:
        warnings = []
        k = (a["segment"], a["key"])
        seen[k] += 1
        seg_part = f"T{a['segment']}_" if a["segment"] > 1 else ""
        article_id = f"{doc_id}_{seg_part}ARTICLE_{a['id_number']}"
        if key_counts[k] > 1:
            warnings.append(f"numéro {a['article_number']} rencontré {key_counts[k]} fois")
            if seen[k] > 1:
                article_id += f"_DUP{seen[k]}"
        pk = (a["segment"], a["prefix"])
        suspect = False
        if a["digits"] < prev_digits.get(pk, 0):
            warnings.append("numérotation non croissante (titre d'article possiblement mal détecté)")
        elif a["digits"] - prev_digits.get(pk, 0) > MAX_NUMBER_JUMP:
            warnings.append(f"saut de numérotation suspect ({prev_digits.get(pk, 0)} -> {a['digits']}) : numéro mal lu (OCR) ?")
            suspect = True
        if not suspect:
            prev_digits[pk] = max(prev_digits.get(pk, 0), a["digits"])
        content = _join_lines(a["lines"])
        if not content:
            warnings.append("contenu vide")
        elif len(content) < 40:
            warnings.append("contenu très court")
        if a["heading_note"]:
            warnings.append(f"annotation dans le titre de l'article : {a['heading_note']} (version modifiée ?)")
        text_title = segments.get(a["segment"])
        section = " > ".join(x for x in (text_title if len(segments) > 1 else None, a["section"]) if x)
        articles.append({
            "document_id": doc_id,
            "article_id": article_id,
            "article_number": a["article_number"],
            "content": content,
            "pdf_page": a["pdf_page"],
            "source_url": meta.get("source_url"),
            "document_title": meta.get("title"),
            "document_type": meta.get("document_type"),
            "effective_date": meta.get("effective_date"),
            "status": "to_verify",
            "references": [],
            # --- champs additionnels ---
            "pdf_page_end": a["pdf_page_end"],
            "article_title": a["article_title"],
            "section": section or None,
            "text_title": text_title,
            "heading_note": a["heading_note"],
            "extraction_warnings": warnings,
            "_key": a["key"],
            "_segment": a["segment"],
            "_suspect": suspect,
            "_prefix": a["prefix"],
        })

    report = {
        "pages": len(pages),
        "articles": len(articles),
        "preamble_lines_ignored": preamble_lines,
        "toc_entries_dropped": toc_dropped,
        "trailing_lines_ignored": trailing_lines,
        "texts": [{"segment": k, "title": v} for k, v in segments.items()],
        "missing_numbers": _missing_numbers(articles),
        "articles_with_warnings": sum(1 for a in articles if a["extraction_warnings"]),
    }
    return articles, report


def _is_toc_like(a: dict) -> bool:
    """Entrée de sommaire : intitulé seul, sans phrase rédigée derrière."""
    body = " ".join(a["lines"][1 if a["inline_text"] else 0:])
    return a["body_lines"] <= 3 and len(body) < 120 and not re.search(r"[a-zé]{3,}\s*[.;]\s*$", body)


def _drop_table_of_contents(raw: list[dict]) -> tuple[list[dict], int]:
    """Supprime les suites d'au moins 3 « articles » consécutifs qui ressemblent à un sommaire."""
    keep = [True] * len(raw)
    i = 0
    while i < len(raw):
        j = i
        while j < len(raw) and _is_toc_like(raw[j]):
            j += 1
        if j - i >= 3:
            for k in range(i, j):
                keep[k] = False
        i = max(j, i + 1)
    return [a for a, k in zip(raw, keep) if k], keep.count(False)


def _assign_segments(raw: list[dict]) -> dict[int, str | None]:
    """Un Journal officiel contient plusieurs textes : la numérotation qui repart à 1 ouvre
    un nouveau texte (segment). Retourne {segment: intitulé de l'acte détecté}."""
    segment, max_seen, titles = 1, 0, {}
    for a in raw:
        if a["digits"] == 1 and not a["prefix"] and max_seen >= 2:
            segment += 1
            max_seen = 0
        a["segment"] = segment
        titles.setdefault(segment, a.get("act_title"))
        max_seen = max(max_seen, a["digits"])
    return titles


def _missing_numbers(articles: list[dict]) -> list[str]:
    by_prefix: dict[tuple, set[int]] = {}
    for a in articles:
        m = re.match(r"([A-Z]*)(\d+)$", a["_key"])
        if m and not a.get("_suspect"):
            by_prefix.setdefault((a["_segment"], m.group(1)), set()).add(int(m.group(2)))
    missing = []
    for (seg, prefix), nums in by_prefix.items():
        for n in range(min(nums), max(nums) + 1):
            if n not in nums:
                missing.append(f"{'T' + str(seg) + ':' if seg > 1 else ''}{prefix + '.' if prefix else ''}{n}")
    return missing


# --------------------------------------------------------------------------- #
# Références entre articles
# --------------------------------------------------------------------------- #
_CITED = r"[«\"]?\s*(?:(?P<p>[LRD])\s*\.?\s*)?(?P<d>\d+)(?:\s*(?P<s>bis|ter|quater)\b)?\s*[»\"]?"
_CITED_RE = re.compile(_CITED)
_ITEM = r"[«\"]?\s*(?:[LRD]\s*\.?\s*)?\d+(?:\s*(?:bis|ter|quater)\b)?\s*[»\"]?"
_LINK = r"(?:\s*(?:,|;|\bet\b|\bou\b|\bà\b|\bau\b)?\s*)"
_CITATION = re.compile(r"\barticles?\s+(?P<list>" + _ITEM + r"(?:" + _LINK + _ITEM + r")*)", re.IGNORECASE)
_RELATIVE = re.compile(r"\barticles?\s+(?P<rel>précédents?|précédant|suivants?|ci-dessus|ci-après)\b", re.IGNORECASE)

# Citation d'un autre texte (« de l'article 812 du Code des obligations… ») : jamais reliée au corpus.
_EXTERNAL_AFTER = re.compile(
    r"^\s*,?\s*(?:et\s+suivants\s+)?(?:(?:alinéa|al\.)\s*\d+\s*,?\s*)?(?:du|de la|de l'|des)\s+"
    r"(?!présent|présente)(?:nouveau\s+)?(?:code|loi|décret|ordonnance|arrêté|convention|traité|acte|règlement|constitution)",
    re.IGNORECASE,
)

# Indices textuels pour typer une relation (P1). Ces relations restent « to_verify ».
# L'indice doit être collé à la citation : « par dérogation aux dispositions de l'article X »,
# « l'article X ne s'applique pas ». Fenêtres courtes pour limiter les faux positifs.
CUE_BEFORE, CUE_AFTER = 70, 45
_CUES = [
    # (regex, fenêtre "before"|"after", type, direction) — "out" : source -> cible ; "in" : cible -> source
    (re.compile(r"(?:par|en) dérogation|nonobstant", re.I), "before", "EXCEPTS", "out"),
    (re.compile(r"^[^.;]{0,25}(?:ne s'appliquen?t? pas|ne sont pas applicables|n'est pas applicable)", re.I), "after", "EXCEPTS", "out"),
    (re.compile(r"sous réserve d[eu]s?\s+(?:dispositions\s+)?(?:de\s+)?(?:l'|l’)?\s*(?:alinéa \S+ de l')?$", re.I), "before", "EXCEPTS", "in"),
    (re.compile(r"\bcompl[éè]t\w*\s+(?:les dispositions\s+)?(?:de\s+)?(?:l'|l’)?$", re.I), "before", "COMPLEMENTS", "out"),
    (re.compile(r"\babrog\w*", re.I), "before", "REPEALS", "out"),
    (re.compile(r"^[^.;]{0,25}\best (?:abrogé|abrogée)", re.I), "after", "REPEALS", "out"),
    (re.compile(r"\bmodifi\w*\s+(?:les dispositions\s+)?(?:de\s+)?(?:l'|l’)?$", re.I), "before", "AMENDS", "out"),
]
MAX_RANGE = 30
MAX_NUMBER_JUMP = 20  # au-delà, un numéro d'article est jugé suspect (souvent une erreur d'OCR)


def _sentence_bounds(text: str, start: int, end: int) -> tuple[int, int]:
    """Bornes de la phrase contenant [start, end) : evidence_text reste une sous-chaîne exacte."""
    left = max(text.rfind("\n", 0, start), text.rfind(". ", 0, start), text.rfind("; ", 0, start))
    left = 0 if left == -1 else left + 1
    m = re.compile(r"[.;](?=\s|$)|\n").search(text, end)
    right = m.end() if m else len(text)
    s, e = left, right
    if e - s > 500:  # phrase très longue : fenêtre autour de la citation
        s, e = max(s, start - 200), min(e, end + 250)
    while s < e and text[s].isspace():
        s += 1
    return s, e


def _norm_title(text: str) -> str:
    text = unicodedata.normalize("NFKD", text.lower())
    return re.sub(r"\s+", " ", "".join(c for c in text if not unicodedata.combining(c)))


_CODE_NAME = re.compile(r"(code\s+(?:du|de la|de l'|des)\s+[a-z' ]+?)(?=\s*(?:[,.;:)]|$|\s+(?:et|ou|du|de|en|sont|est|qui|relatif)\b))")


def _resolve_external(after: str, citing_date: str | None, external_docs: list[dict]):
    """« ... de l'article L.149 du Code du Travail » -> document du corpus portant ce titre,
    seulement s'il n'est pas postérieur au texte qui cite (sinon risque de mauvaise version)."""
    m = _CODE_NAME.search(_norm_title(after[:80]))
    if not m:
        return None
    name = m.group(1).strip()
    matches = [d for d in external_docs if name in _norm_title(d["title"] or "")]
    if not matches:
        return None
    # Version applicable : la plus récente qui n'est pas postérieure au texte qui cite.
    eligible = [d for d in matches if not (citing_date and d.get("publication_date")
                                           and d["publication_date"] > citing_date)]
    if not eligible:
        return "too_recent"
    return max(eligible, key=lambda d: d.get("publication_date") or "")


def extract_references(articles: list[dict], external_docs: list[dict] | None = None,
                       citing_date: str | None = None) -> dict:
    """Ajoute dans article['references'] les relations détectées vers des articles EXISTANTS
    du même document, et (to_verify) vers les codes du corpus cités nommément.
    external_docs : [{"document_id", "title", "publication_date", "articles_by_key": {clé: article}}]
    Retourne des statistiques."""
    stats = Counter()
    external_docs = external_docs or []
    by_doc: dict[tuple, list[dict]] = {}
    for a in articles:
        by_doc.setdefault((a["document_id"], a.get("_segment", 1)), []).append(a)

    for doc_articles in by_doc.values():
        key_to_article = {a["_key"]: a for a in doc_articles if "_DUP" not in a["article_id"]}
        prefixes = Counter(a["_prefix"] for a in doc_articles)
        doc_prefix = prefixes.most_common(1)[0][0] if prefixes else ""

        for idx, art in enumerate(doc_articles):
            text = art["content"]
            found: dict[tuple, dict] = {}

            def add(target: dict | None, rtype: str, method: str, conf: float, status: str,
                    m_start: int, m_end: int, raw: str, reverse: bool = False):
                if target is None or target is art:
                    if target is None:
                        stats["unresolved_citations"] += 1
                    return
                s, e = _sentence_bounds(text, m_start, m_end)
                src, tgt = (target, art) if reverse else (art, target)
                key = (src["article_id"], tgt["article_id"], rtype)
                if key in found:
                    return
                found[key] = {
                    "source_article_id": src["article_id"],
                    "target_article_id": tgt["article_id"],
                    "target_article_number": tgt["article_number"],
                    "relation_type": rtype,
                    "source_method": method,
                    "confidence": conf,
                    "validation_status": status,
                    "evidence_text": text[s:e],
                    "evidence_article_id": art["article_id"],
                    "evidence_page": art["pdf_page"],
                    "raw_citation": raw,
                }
                stats[f"{rtype}:{method}"] += 1

            # 1) Citations numérotées explicites
            for m in _CITATION.finditer(text):
                if _EXTERNAL_AFTER.match(text[m.end():m.end() + 80]):
                    ext = _resolve_external(text[m.end():], citing_date, external_docs)
                    if ext == "too_recent":
                        stats["external_skipped_version_mismatch"] += 1
                    elif ext:
                        for it in _CITED_RE.finditer(m.group("list")):
                            key = number_key(it.group("p"), it.group("d"), it.group("s"))
                            add(ext["articles_by_key"].get(key), "REFERENCES", "regex_cross_document", 0.7,
                                "to_verify", m.start(), m.end(), m.group(0) + text[m.end():m.end() + 40].split(".")[0])
                    else:
                        stats["external_citations_skipped"] += 1
                    continue
                items = list(_CITED_RE.finditer(m.group("list")))
                seps = [m.group("list")[items[i].end():items[i + 1].start()] for i in range(len(items) - 1)]
                targets: list[tuple[dict | None, str, float]] = []
                for i, it in enumerate(items):
                    prefix = (it.group("p") or "").upper()
                    if doc_prefix and prefix != doc_prefix:
                        # Le document numérote « L.x » : un nombre nu n'est pas une citation fiable.
                        stats["bare_numbers_skipped"] += 1
                        continue
                    key = number_key(prefix, it.group("d"), it.group("s"))
                    targets.append((key_to_article.get(key), "regex", 1.0))
                    # Intervalle « L.57 à L.59 » : articles intermédiaires
                    if i < len(items) - 1 and re.search(r"\bà\b|\bau\b", seps[i]):
                        nxt = items[i + 1]
                        lo, hi = int(it.group("d")), int(nxt.group("d"))
                        if (nxt.group("p") or "").upper() == prefix and 0 < hi - lo <= MAX_RANGE:
                            for n in range(lo + 1, hi):
                                targets.append((key_to_article.get(number_key(prefix, str(n))), "regex_range", 0.95))
                before = text[max(0, m.start() - CUE_BEFORE):m.start()]
                after = text[m.end():m.end() + CUE_AFTER]
                for target, method, conf in targets:
                    add(target, "REFERENCES", method, conf, "verified", m.start(), m.end(), m.group(0))
                    if method != "regex":
                        continue  # pas de typage pour les articles déduits d'un intervalle
                    # Typage complémentaire (P1) d'après un indice textuel collé à la citation
                    for cue, where, rtype, direction in _CUES:
                        if cue.search(before if where == "before" else after):
                            add(target, rtype, "rule_cue", 0.6, "to_verify", m.start(), m.end(),
                                m.group(0), reverse=(direction == "in"))
                            break

            # 2) Références relatives (« l'article précédent ») : déterministes mais dépendantes
            #    de la segmentation -> à vérifier.
            for m in _RELATIVE.finditer(text):
                rel = m.group("rel").lower()
                j = idx + 1 if rel.startswith(("suivant", "ci-après")) else idx - 1
                target = doc_articles[j] if 0 <= j < len(doc_articles) else None
                add(target, "REFERENCES", "regex_relative", 0.8, "to_verify", m.start(), m.end(), m.group(0))

            art["references"] = list(found.values())
    stats["relations_total"] = sum(len(a["references"]) for a in articles)
    return dict(stats)


_REPEAL_TEXT = re.compile(
    r"(?:abroge(?:nt)?(?:\s+et\s+remplacen?t?)?|sont abrogé(?:e)?s)\s+(?:la |le |les )?"
    r"(?P<kind>loi|décret|ordonnance|arrêté)s?\s+n\s?[°o]\s*(?P<num>\d{2,4}\s?-\s?\d{1,5})", re.I)


def detect_document_repeals(articles: list[dict], documents: list[dict]) -> list[dict]:
    """Abrogation d'un autre document du corpus, identifié par son numéro (« loi n° 97-17 »).
    documents : [{"document_id", "number", "title"}]. Retourne des relations Document -> Document."""
    by_number = {re.sub(r"\s", "", d["number"]): d for d in documents if d.get("number")}
    out = []
    for art in articles:
        for m in _REPEAL_TEXT.finditer(art["content"]):
            target = by_number.get(re.sub(r"\s", "", m.group("num")))
            if not target or target["document_id"] == art["document_id"]:
                continue
            s, e = _sentence_bounds(art["content"], m.start(), m.end())
            out.append({
                "source_document_id": art["document_id"],
                "target_document_id": target["document_id"],
                "relation_type": "REPEALS",
                "source_method": "regex",
                "confidence": 1.0,
                "validation_status": "verified",
                "evidence_text": art["content"][s:e],
                "evidence_article_id": art["article_id"],
                "evidence_page": art["pdf_page"],
                "raw_citation": m.group(0),
            })
    return out


def finalize(articles: list[dict]) -> list[dict]:
    """Retire les champs internes avant export."""
    return [{k: v for k, v in a.items() if not k.startswith("_")} for a in articles]
