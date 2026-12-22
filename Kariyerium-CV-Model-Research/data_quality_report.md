# Data Quality and Privacy Report

Research date: 2026-11-02. No personal CV values are reproduced. No dataset files were downloaded or scanned; findings are based on upstream cards, viewers, metadata and the local schema.

## Decision matrix

| Dataset | Training | Validation/test | Document processing |
|---|---|---|---|
| Mehyaar | No | No | Conditional after rights review |
| md-zain | No | No | No |
| AuraATS v1 | No until license verified | No until license verified | Limited layout realism |
| AuraATS v2 | No until license verified | No until license verified | Limited layout realism |
| CareerCorpus | No for NER | Candidate after new schema annotation | Limited |
| Snehaan Bhawal | No | No | Yes, controlled temporary test only |
| DataTurks | No | No | No until license review |

## Quality findings

### AuraATS v1/v2
Programmatic spans and reproducible partitions are useful for controlled NER work. There is no independent human adjudication. Repeated generation patterns, synthetic histories and entities, limited realism, and lack of PDF/DOCX/OCR structure reduce transfer to real CVs. V2 reports many records exceed 256 WordPiece tokens; align character spans to the chosen tokenizer and consider 512-token handling. Synthetic test scores are not real-world performance evidence.

### Mehyaar
5,029 PDF-derived texts with manually annotated skill spans are useful for skill NER only. Extraction errors may affect offsets. Source PDFs come from LinkedIn profiles; rights and privacy need resolution before reuse.

### md-zain
14,635 structured records and broad target coverage are technically attractive. However, the README disclaims a common license across sources. Real samples can contain contact details, addresses, URLs and career history. Schema validity does not guarantee semantic correctness of generated annotations. Require source-level permissions, PII minimization and human audit before any use.

### CareerCorpus
302 anonymized examples and dual expert scores provide useful category evaluation, not entity-level ground truth. Category counts are small and agreement varies; AI-assisted standardization may change original text. It could become a limited external test set only after independent annotation against Kariyerium’s schema.

### Snehaan Bhawal
Text/HTML/PDF correspondence and 24 categories can exercise extraction pipelines. No field-level labels or split are provided. CC0 is declared, but scraped LiveCareer source and possible PII remain concerns. If used for a temporary document test, isolate access, avoid printing/logging extracted values, do not retain derived content, and do not redistribute.

### DataTurks
220 manually annotated Indeed resumes offer selected entity spans but no split. License is unresolved and real personal data risk is high. “10 classes” versus nine commonly named labels is an additional uncertainty. Exclude until rights and schema are verified.

## Privacy risks and controls
Real CVs can reveal names, email, phone, location, URLs, schools, employers and employment histories. Removing identifiers does not automatically eliminate model memorization. Do not send raw CVs to external APIs without suitable permission and data terms. Restrict access, minimize retained data, avoid raw-content logs, document deletion periods, and evaluate model outputs for memorized PII.

All seven reviewed sources are described as English. They do not satisfy the Turkish coverage goal. A separate consented Turkish/English corpus with section-heading and language diversity is necessary.

## Recommended use
1. Do not use AuraATS v1/v2 for training or evaluation until a clear license is verified; revisit them first after publisher confirmation.
2. Hold Mehyaar, md-zain and DataTurks out until provenance/license evidence is obtained.
3. Use Snehaan only for a temporary, controlled PDF/text extraction test if source terms and privacy safeguards allow it.
4. Consider CareerCorpus for a small external test only after new independent Kariyerium-schema labels are produced and attribution is preserved.
5. Create a separate, permissioned, double-annotated Turkish and English final test set, kept isolated from training.
