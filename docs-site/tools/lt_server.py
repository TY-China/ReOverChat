# SPDX-License-Identifier: AGPL-3.0-or-later
#
# Local LibreTranslate-compatible translation server (en -> zh, offline).
#
# Engine: NLLB-200 distilled 600M in CTranslate2 int8 format loaded with the
# HuggingFace tokenizer (models/nllb-600m). Falls back to Argos/opus-mt-en-zh
# (models/argos-en-zh) if the NLLB model is not present.
#
# HTTP contract (subset of LibreTranslate used by the docs tooling):
#   POST /translate   JSON or form: q|text, source, target -> {translatedText}
#   GET  /languages   -> [{code, name}, ...]
#   GET  /health      -> {status, model}
#
# A small domain glossary is applied to the model output to keep the Docusaurus
# terminology consistent (see GLOSSARY). Sentence-level translation is done
# after splitting on sentence boundaries so long paragraphs stay intact.

import argparse
import json
import os
import re
import sys
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs

BASE = os.path.dirname(os.path.abspath(__file__))
MODELS = os.path.join(BASE, "models")
NLLB_SOURCE = "eng_Latn"
NLLB_TARGET = "zho_Hans"

# Post-translation glossary fixes for the NLLB 600M model (kept minimal and safe:
# only patterns that occur systematically). Applied after decoding.
GLOSSARY = [
    # NLLB/Argos systematic mistranslations of ReOverChat / Discord-like terms,
    # mapped to the published glossary (docs-site/glossary.zh-CN.md).
    (r"身份证", "雪花 ID"),
    (r"身份凭证", "雪花 ID"),
    (r"协会", "服务器"),
    (r"公会", "服务器"),
    (r"团队", "服务器"),
    (r"团伙", "服务器"),
    (r"光标", "游标"),
    (r"标记器", "游标"),
    (r"线索", "子区"),
    (r"连线", "子区"),
    (r"终端点", "端点"),
    (r"终点", "端点"),
    (r"利率限制", "速率限制"),
    (r"价格限制", "速率限制"),
    (r"限速", "速率限制"),
    (r"有效载荷", "负载"),
    (r"时间标签", "时间戳"),
    (r"时间印记", "时间戳"),
    (r"情感符号", "表情"),
    (r"网页挂钩", "Webhook"),
    (r"反应", "回应"),
    (r"协会成员", "服务器成员"),
    (r"渠道", "频道"),
    # GitHub / contributing terms
    (r"拉出请求", "拉取请求"),
    (r"拉动请求", "拉取请求"),
    (r"牵引请求", "拉取请求"),
    (r"拉请求", "拉取请求"),
    (r"承诺消息", "提交信息"),
    (r"提交承诺", "提交"),
    (r"重操旧业实验室", "Fluxer Labs"),
    (r"建立发展环境", "搭建开发环境"),
    (r"捐款", "贡献指南"),
    (r"信头", "请求头"),
    (r"工人身份", "工作进程 ID"),
    (r"工人", "工作进程"),
    (r"时代", "纪元"),
    (r"JSON机构", "JSON 主体"),
    (r"JSON 机构", "JSON 主体"),
]

_state = {"engine": None, "name": "", "translator": None, "tok": None}


def _load_nllb(model_dir):
    from transformers import AutoTokenizer
    tok = AutoTokenizer.from_pretrained(model_dir, local_files_only=True)
    translator = ctranslate2.Translator(model_dir, device="cpu", compute_type="int8", inter_threads=2, intra_threads=4)
    return tok, translator


def _load_argos_official(pkg_dir):
    """Official Argos Translate package: SentencePiece + CTranslate2."""
    import sentencepiece as spm
    model = os.path.join(pkg_dir, "model")
    sp = spm.SentencePieceProcessor(model_file=os.path.join(pkg_dir, "sentencepiece.model"))
    translator = ctranslate2.Translator(
        model,
        device="cpu",
        compute_type="int8",
        inter_threads=int(os.environ.get("LT_INTER", "4")),
        intra_threads=int(os.environ.get("LT_INTRA", "6")),
    )
    return sp, translator


def _load_argos(model_dir):
    from tok import ArgosTokenizer
    tz = ArgosTokenizer(model_dir)
    translator = ctranslate2.Translator(model_dir, device="cpu", compute_type="int8", inter_threads=2, intra_threads=4)
    return tz, translator


import ctranslate2  # noqa: E402  (after standard imports)


def engine():
    if _state["engine"] is None:
        official = os.path.join(MODELS, "argos-official", "translate-en_zh-1_9")
        argos = os.path.join(MODELS, "argos-en-zh")
        # The official Argos package (SentencePiece tokenizer) is the primary
        # engine: it gives the best en->zh quality of the local models.
        if os.path.exists(os.path.join(official, "model", "model.bin")):
            sp, tr = _load_argos_official(official)
            _state.update(engine="argos-sp", name="argos translate-en_zh 1.9 (SentencePiece + ct2 int8)", translator=tr, tok=sp)
        elif os.path.exists(os.path.join(argos, "model.bin")):
            tz, tr = _load_argos(argos)
            _state.update(engine="argos", name="argos-opus-mt-en-zh 1.9 (ct2 int8)", translator=tr, tok=tz)
        else:
            nllb = os.path.join(MODELS, "nllb-600m")
            if os.path.exists(os.path.join(nllb, "model.bin")):
                tok, tr = _load_nllb(nllb)
                _state.update(engine="nllb", name="nllb-200-distilled-600M (ct2 int8)", translator=tr, tok=tok)
            else:
                raise RuntimeError("no local translation model found under ./models")
    return _state


def _split_sentences(text):
    # split after . ! ? followed by whitespace, keep punctuation; also split on newlines
    out = []
    for para in text.split("\n"):
        if not para.strip():
            out.append("")
            continue
        start = 0
        for m in re.finditer(r"[.!?](?=\s|$)", para):
            end = m.end()
            out.append(para[start:end].strip())
            start = end
        if start < len(para):
            out.append(para[start:].strip())
    return [s for s in out if s]


def _translate_sentence_nllb(tok, tr, sent):
    tok.src_lang = NLLB_SOURCE
    toks = tok.convert_ids_to_tokens(tok(sent).input_ids)
    res = tr.translate_batch([toks], target_prefix=[[NLLB_TARGET]], beam_size=5, max_decoding_length=512, replace_unknowns=True)
    out = res[0].hypotheses[0][1:]  # drop forced target language token
    out = [t for t in out if t not in ("<s>", "</s>", "<pad>")]
    text = tok.decode(tok.convert_tokens_to_ids(out), skip_special_tokens=True)
    return text.strip()


def _apply_glossary(text):
    for pat, rep in GLOSSARY:
        text = re.sub(pat, rep, text)
    return _tidy_punctuation(text)


CJK = r"\u4e00-\u9fff\u3000-\u303f\uff00-\uffef"

def _tidy_punctuation(text):
    """Tidy half-width punctuation / spacing around Chinese text."""
    # punctuation after a CJK char: , . : ; ? ! -> full-width
    text = re.sub(rf"([{CJK}])\s*,\s*", r"\1，", text)
    text = re.sub(rf"([{CJK}])\s*\.\s*", r"\1。", text)
    text = re.sub(rf"([{CJK}])\s*:\s*", r"\1：", text)
    text = re.sub(rf"([{CJK}])\s*;\s*", r"\1；", text)
    text = re.sub(rf"([{CJK}])\s*\?\s*", r"\1？", text)
    text = re.sub(rf"([{CJK}])\s*!\s*", r"\1！", text)
    # remove spaces between two CJK chars
    text = re.sub(rf"([{CJK}])\s+([{CJK}])", r"\1\2", text)
    # no space before full-width punctuation
    text = re.sub(r"\s+([，。：；？！、])", r"\1", text)
    return text


def translate_text(text: str) -> str:
    st = engine()
    text = text.strip()
    if not text:
        return ""
    if st["engine"] == "argos-sp":
        sp = st["tok"]
        sentences = _split_sentences(text)
        toks = [sp.encode(s, out_type=str) for s in sentences if s]
        if not toks:
            return ""
        res = st["translator"].translate_batch(toks, beam_size=int(os.environ.get("LT_BEAM", "2")), length_penalty=0.2)
        outs = [sp.decode(r.hypotheses[0]).replace("▁", " ").strip() for r in res]
        return _apply_glossary(" ".join(o for o in outs if o))
    if st["engine"] == "nllb":
        sentences = _split_sentences(text)
        parts = []
        for s in sentences:
            if not s:
                parts.append("")
                continue
            parts.append(_translate_sentence_nllb(st["tok"], st["translator"], s))
        out = "".join(parts)
        return _apply_glossary(out)
    tz = st["tok"]
    tokens = tz.encode(text)
    res = st["translator"].translate_batch([tokens], beam_size=5, max_decoding_length=512)
    return _apply_glossary(tz.decode(res[0].hypotheses[0]).strip())


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt, *args):
        pass

    def _send(self, code, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path = self.path.split("?")[0].rstrip("/") or "/"
        if path == "/languages":
            self._send(200, [{"code": "en", "name": "English"}, {"code": "zh", "name": "Chinese"}])
        elif path in ("/", "/health"):
            try:
                st = engine()
                self._send(200, {"status": "ok", "service": "local-libretranslate", "model": st["name"]})
            except Exception as exc:
                self._send(500, {"status": "error", "error": str(exc)})
        else:
            self._send(404, {"error": "not found"})

    def do_POST(self):
        path = self.path.split("?")[0].rstrip("/")
        if path != "/translate":
            self._send(404, {"error": "not found"})
            return
        length = int(self.headers.get("Content-Length", "0") or 0)
        raw = self.rfile.read(length)
        ctype = self.headers.get("Content-Type", "")
        try:
            if "application/json" in ctype:
                params = json.loads(raw.decode("utf-8") or "{}")
            else:
                params = {k: v[0] for k, v in parse_qs(raw.decode("utf-8")).items()}
        except Exception:
            self._send(400, {"error": "invalid request body"})
            return
        q = params.get("q", params.get("text"))
        if isinstance(q, list):
            q = "\n".join(str(x) for x in q)
        if not q:
            self._send(400, {"error": "missing q"})
            return
        target = str(params.get("target", params.get("to_lang", "zh"))).lower()
        if target not in ("zh", "zh-cn", "zh_cn", "zh-hans"):
            self._send(400, {"error": "only en->zh is supported"})
            return
        t0 = time.time()
        try:
            out = translate_text(str(q))
        except Exception as exc:
            self._send(500, {"error": str(exc)})
            return
        self._send(200, {"translatedText": out, "detectedLanguage": {"confidence": 100, "language": "en"}, "elapsed": round(time.time() - t0, 3)})


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=5000)
    args = ap.parse_args()
    st = engine()
    print(f"[lt] model: {st['name']}", flush=True)
    try:
        translate_text("Hello world.")
    except Exception as exc:
        print("[lt] warmup failed:", exc, flush=True)
    print(f"[lt] listening on http://127.0.0.1:{args.port}", flush=True)
    ThreadingHTTPServer(("127.0.0.1", args.port), Handler).serve_forever()


if __name__ == "__main__":
    main()
