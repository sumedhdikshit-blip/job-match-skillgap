"""AI matching by meaning, using the pre-trained model all-MiniLM-L6-v2.

The model turns a sentence into 384 numbers. Sentences that mean similar
things get similar numbers, even when they share no words.
"""
import re
from functools import lru_cache

import numpy as np

MODEL = "sentence-transformers/all-MiniLM-L6-v2"
# how similar two sentences must be (0 to 1)
# (chosen from a few sample sentences, so treat them as a rough guide)
STRONG = 0.40
PARTIAL = 0.28


@lru_cache(maxsize=1)
def load_model():
    # imported here so the rest of the app still works without these
    import onnxruntime
    from huggingface_hub import hf_hub_download
    from tokenizers import Tokenizer

    # downloaded from Hugging Face the first time, then read from disk
    tokenizer = Tokenizer.from_file(hf_hub_download(MODEL, "tokenizer.json"))
    tokenizer.enable_truncation(256)
    tokenizer.enable_padding()
    session = onnxruntime.InferenceSession(
        hf_hub_download(MODEL, "onnx/model.onnx"), providers=["CPUExecutionProvider"]
    )
    return tokenizer, session


def embed(sentences):
    tokenizer, session = load_model()
    encoded = tokenizer.encode_batch(sentences)
    ids = np.array([e.ids for e in encoded], dtype=np.int64)
    mask = np.array([e.attention_mask for e in encoded], dtype=np.int64)
    words = session.run(None, {"input_ids": ids, "attention_mask": mask,
                               "token_type_ids": np.zeros_like(ids)})[0]
    # average the word vectors, then make each sentence vector length 1
    weight = mask[:, :, None]
    vectors = (words * weight).sum(axis=1) / weight.sum(axis=1)
    return vectors / np.linalg.norm(vectors, axis=1, keepdims=True)


def split_sentences(text, limit):
    parts = re.split(r"[\n;•●▪]+|(?<=[.!?])\s+", text)
    parts = [part.strip(" \t-*.:,") for part in parts]
    # very short pieces are headings such as "Skills"
    return [part for part in parts if len(part.split()) >= 2][:limit]


def meaning_match(resume, job):
    needs = split_sentences(job, 30)
    lines = split_sentences(resume, 150)
    if not needs or not lines:
        return {"score": None, "matches": []}
    similarity = embed(needs) @ embed(lines).T
    matches = []
    for need, row in zip(needs, similarity):
        best = int(row.argmax())
        value = float(row[best])
        level = "strong" if value >= STRONG else "partial" if value >= PARTIAL else "none"
        matches.append({"requirement": need, "level": level, "similarity": round(value, 2),
                        "evidence": lines[best] if level != "none" else ""})
    return {"score": meaning_score(matches), "matches": matches}


def meaning_score(matches):
    points = {"strong": 1, "partial": 0.5, "none": 0}
    return round(sum(points[m["level"]] for m in matches) / len(matches) * 100)
