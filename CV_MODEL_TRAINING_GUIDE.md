# SmartCareer CV Intelligence Model v1

Colab-first, QLoRA supervised fine-tuning and inference starter for Turkish and English CV information extraction. The included examples are intentionally synthetic. Training has not been run and no model quality/accuracy is claimed.

## Architecture and decisions

| Candidate | Approx. parameters | Colab Pro fit | Decision |
|---|---:|---|---|
| Qwen2.5-1.5B-Instruct | 1.54B | Easiest, low VRAM and fast; lower extraction headroom | Baseline only |
| Qwen2.5-3B-Instruct | 3.09B | 4-bit QLoRA, sequence length 4096, micro-batch 1 is a practical starting point on a 16 GB GPU; allow smaller sequence length if needed | **Selected** |
| Qwen2.5-7B-Instruct | 7.61B | Stronger candidate but 4-bit weights plus activations/optimizer/runtime overhead are tight on common 16 GB Colab GPUs | Upgrade only after an apples-to-apples held-out evaluation |

The 3B selection is a controlled compromise, not a claim that it outperforms 7B. It supports the Qwen chat template and multilingual instruction following; it is documented for 32K context. Start at 4096 tokens to keep VRAM predictable. Set max tokens based on actual tokenized CV lengths; never silently truncate a CV. The notebook reports truncation counts and filters or flags overlength examples.

QLoRA settings: NF4 and nested/double quantization; BF16 compute when the active GPU supports it, otherwise FP16. BF16 reduces FP16 overflow risk; finite checks still fail loudly. LoRA r=16, alpha=32, dropout=0.05 targets Qwen attention and MLP linear layers. Gradient checkpointing trades speed for activation memory. Start with micro-batch 1, accumulation 8, LR 1e-4, warmup ratio 0.05, 2 epochs, max gradient norm 1.0. These are conservative starting values for a tiny demonstration corpus, not universal optima. Use eager attention initially to reduce kernel compatibility variability; switch only after parity and health checks.

Estimated weight storage only (4-bit, idealized): 3B ~1.5 GB, 7B ~3.8 GB. Actual VRAM is substantially higher because of quantization metadata, activations, temporary attention buffers, adapters and CUDA context. Verify runtime GPU name/free memory before loading. If load/forward OOMs, first reduce MAX_LENGTH to 2048, then retain batch size 1 and checkpointing; do not change model mid-run.

## Data and schema

`dataset_creation.py` creates a small synthetic starter set covering Turkish, English, mixed language, entry-level, experienced, software, data, AI, security, academic, multi-role, projects, certificates, missing fields and missing dates. It is not production-grade and must not be used to claim accuracy. Splits are group-based and test is never passed to the trainer. Existing `Kariyerium-CV-Model-Research/` records unresolved licensing/provenance for real sources; none are silently included.

`cv_schema.json` is the API contract. Compared with the requested sketch, skills are split into technical, soft, programming_languages, tools and spoken languages/levels because these are distinct requested concepts and useful backend fields. Experience includes explicit responsibilities/current status and education includes separate dates. No score, match, suitability or recommendations fields are added.

## Files and Colab order

1. Upload this directory to Colab or clone/copy it into Drive. Enable a GPU runtime, then run notebook cells top-to-bottom.
2. Inspect GPU and versions. Install `requirements.txt` without replacing Colab's CUDA-matched torch.
3. Add a Hugging Face token only if access policy requires it; the selected model is public. Never print or commit the token.
4. Run base-model load, parameter/logit/forward/generation finite checks. Stop at the first error; do not suppress it.
5. Generate the synthetic data, inspect records, verify group splits, tokenize and inspect max lengths.
6. Attach QLoRA and run a tiny one-batch forward/backward health check. Then start training; checkpoints and adapter are saved to Drive when mounted.
7. Review validation loss and plots. Only then run the isolated test split and qualitative cases. Training does not report test metrics as accuracy unless gold comparisons are implemented.
8. Load the saved adapter with `inference.py`; test text and PDF paths. Image-only/low-text PDFs raise an OCR-needed error.

If a Colab session disconnects, remount Drive and resume from the latest `checkpoint-*` via `trainer.train(resume_from_checkpoint=...)`; do not regenerate/overwrite checkpoints. Only resume with the same base model, dataset split, tokenizer and training configuration.

## Inference contract

`inference.py` exposes `extract_pdf_text`, `analyze_text`, `analyze_pdf`, strict JSON parsing, and JSON Schema validation. It never strips invalid Markdown/fences to disguise a malformed model response. PDF OCR itself is intentionally not included; scan-only documents return a clear OCR-required message. This module can later be wrapped by FastAPI and called by the Node.js/TypeScript backend without changing that backend now.

The Colab dependency cell pins BitsAndBytes 0.50.2. If an older BitsAndBytes package was previously imported in a runtime, restart the runtime after installation so Python unloads the old native `.so` library before model loading.

## Limitations

No real CV dataset was found to be approved for this v1. Synthetic examples teach output shape but do not establish extraction ability, privacy safety, or real-world quality. Before deployment, collect consented or otherwise rights-cleared, de-identified Turkish and English CVs, independently annotate a held-out test set, measure field-level precision/recall and unsupported-field rate, and review legal/privacy terms. Model-generated JSON validation does not prove facts are correct.
