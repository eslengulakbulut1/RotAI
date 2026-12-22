# SmartCareer CV Intelligence Model v1 — Evaluation Report

## Status

**Pipeline prepared; training not run.** No Colab GPU session was available in this workspace, so no training loss, validation loss, JSON validity rate, extraction accuracy, generation result, or PDF result is claimed. The synthetic dataset is a pipeline fixture, not an evaluation benchmark.

## Pre-training checks to record in Colab

- GPU model, VRAM, CUDA, PyTorch, Transformers, TRL, PEFT and BitsAndBytes versions.
- Successful tokenizer/model load and attention implementation.
- No NaN/Inf in parameters, prompt logits or generated logits; finite baseline generation.
- Synthetic outputs validate against `cv_schema.json`; split group IDs do not overlap.
- One finite loss and gradient norm before full training.

## Required post-training evaluation

Run only after model save. Do not feed test rows into training or hyperparameter selection.

| Measure | Method | Result |
|---|---|---|
| JSON validity rate | strict JSON parse / all test outputs | Not measured |
| Schema validity rate | JSON Schema valid / all parsed outputs | Not measured |
| Field extraction accuracy | field-level precision/recall/F1 against independently annotated gold | Not measured; no real gold corpus |
| Skills / education / experience extraction | per-section precision/recall/F1 against gold | Not measured |
| Unsupported-field rate | extracted non-null facts lacking evidence in CV / extracted facts | Not measured |
| Train and validation loss | Trainer history and curves | Not measured |
| Turkish, English, incomplete, multi-job, project, long-CV cases | manually review generated JSON and source evidence | Not measured |
| Empty, corrupt and image-only PDF behavior | `inference.py` error and OCR-needed paths | Not measured in Colab |

## Interpretation and next gate

The starter dataset has 16 hand-authored synthetic templates and deliberately low volume. A model fine-tuned only on it may memorize phrasing and produce convincing but unsupported output. Do not connect it to production CV processing based on successful training or schema validation alone. The next release gate is a permissioned, de-identified bilingual corpus with independently checked gold labels, disjoint person/document splits, a minimum held-out test set, and documented privacy retention controls. Publish numeric accuracy only after that evaluation.
