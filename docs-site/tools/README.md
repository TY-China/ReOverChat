# 本地中英翻译服务（LibreTranslate 兼容）

`lt_server.py` 是一个最小的本地 HTTP 服务，提供与 LibreTranslate 相同的接口约定：

- `POST /translate`：`{q | text, source: "en", target: "zh"}` → `{translatedText}`
- `GET /languages`、`GET /health`

引擎：Argos Translate `translate-en_zh` 1.9 语言包（SentencePiece + CTranslate2 int8）。
该语言包底层为 OPUS-MT（CC-BY 4.0），`models/argos-official/translate-en_zh-1_9/` 下需要：

```
translate-en_zh-1_9/
├── model/{config.json, model.bin, shared_vocabulary.json}
└── sentencepiece.model
```

也可从 <https://argos-net.com/v1/translate-en_zh-1_9.argosmodel>（或 HF 镜像
`caicaiapp/argos-opus-mt-en-zh-int8`）取得模型文件。运行：

```bash
python -m venv .venv && ./.venv/Scripts/pip install ctranslate2 sentencepiece
./.venv/Scripts/python lt_server.py --port 5000
```

可选环境变量：`LT_BEAM`（默认 2）、`LT_INTRA`（默认 6）、`LT_INTER`（默认 4）。

## 与文档翻译脚本配合

```bash
# reoverchat_docs 目录下
UAPIS_URL="http://127.0.0.1:5000/translate" \
UAPIS_PAGES="gateway/events.md" \
pnpm exec tsx scripts/TranslateWithUapis.ts
```

脚本会自动识别本机 LibreTranslate 端点（`/translate` 且非 uapis.cn），改用
`{q, source, target}` 请求体，并关闭限速等待（`UAPIS_MIN_INTERVAL_MS=0`）。
