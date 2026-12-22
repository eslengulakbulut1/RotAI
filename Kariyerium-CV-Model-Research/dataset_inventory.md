# Dataset Inventory

Research date: 2026-11-02. No dataset files were downloaded; sample structures were reviewed through upstream dataset cards and viewers. Real personal values are omitted.

| Dataset | Structure, volume, labels and splits | Language | Decision |
|---|---|---|---|
| Mehyaar/Annotated_NER_PDF_Resumes | PDF-derived text in JSON; 5,029 CVs; character spans with one IT skill label; no verified split | English | Not suitable yet: upstream CV rights/provenance unresolved |
| md-zain/resume-parser-dataset | raw/extracted/annotated/curated stages; JSONL with resume_text and target_json; 14,635 total; train 12,440, validation 732, test 1,463 | English | Not suitable yet: source dataset licenses are mixed/unresolved |
| AuraATS v1 | JSONL train/validation/test; 12,000 synthetic CVs; 13 entities, 27 BIO tags; 9,600/1,200/1,200 | English | Not suitable until an explicit license is verified |
| AuraATS v2 | JSONL; 12,000 synthetic CVs; 464,327 spans; expanded vocabulary/layouts; split files | English | Not suitable until an explicit license is verified |
| CareerCorpus | Single XLSX; 302 anonymized resumes across six occupations, dual expert scores; no NER split | English | Candidate for external test only after Kariyerium schema annotation |
| Kaggle Snehaan Bhawal | CSV text/HTML plus PDFs; 2,400+ (2,485 listed files); 24 categories; no entity labels/split | English | Document processing tests only |
| Kaggle DataTurks Resume Entities for NER | JSON; 220 resumes, about 330 KB per Kaggle metadata; manual span annotations; no split | English | Not suitable yet: license unclear and real PII risk |

## Source notes

### Mehyaar
Dataset card: https://huggingface.co/datasets/Mehyaar/Annotated_NER_PDF_Resumes. Fields are text and annotations as start/end/label spans. Labeling targets IT skills only. Card reports MIT and English. Dataset discussion says source PDFs were publicly accessible LinkedIn profile PDFs; MIT does not prove rights to underlying profile text. The sample structure is adequate for skill NER, not full CV extraction.

### md-zain
Dataset card and README: https://huggingface.co/datasets/md-zain/resume-parser-dataset. Folders preserve raw, extracted, annotated and curated stages. JSONL records contain resume_id, category, resume_text, target_json. Target schema covers contacts, summary/objective, roles, work history, education, skills, certifications, projects, awards, publications, volunteering, memberships, references and additional sections. README explicitly states source datasets have their own licenses and no blanket license is asserted. Sources include Mehyaar, opensporks/resumes and Kaggle hadikp PDF resumes. Sample viewer reveals PII fields; actual values are not reproduced here.

### AuraATS v1 and v2
Cards: https://huggingface.co/datasets/sanaullah7964/AuraATS-Synthetic-Resume-NER-12K and https://huggingface.co/datasets/sanaullah7964/AuraATS-Synthetic-Resume-NER-12K-v2. Flat files include train.jsonl, validation.jsonl, test.jsonl and generator/validation reports. Both describe fully synthetic English data, programmatic spans, offsets and regex-token BIO labels. No independent human annotation. V1 counts 12,000 resumes, 380,920 spans, 13 entity categories/27 BIO labels, split 9,600/1,200/1,200. V2 has 464,327 spans, broader vocabulary and layout families. V2 reports 256 WordPiece tokens insufficient for many records; use span-to-token alignment with the actual tokenizer. Neither is a real-world benchmark. Dataset license metadata was not independently verified; synthetic data is a strong research training candidate, but do not assume commercial redistribution rights.

### CareerCorpus
Mendeley record: https://data.mendeley.com/datasets/wzzwn37gmd/1. One XLSX with 302 anonymized resumes in six occupational classes, dual expert scoring. CC BY 4.0 is declared. Sources include Kaggle/LiveCareer and LinkedIn; record reports PII replacement, normalization and deduplication. Annotations are category/scores, not gold CV entity spans. No published train/validation/test split.

### Snehaan Bhawal
Kaggle metadata: https://www.kaggle.com/snehaanbhawal/resume-dataset/metadata. CSV has ID, Resume_str, Resume_html and Category; PDFs are in category folders. 24 occupation categories. CC0 is declared, while description says examples were scraped from LiveCareer. No field-level labels or split. Use only as a controlled, temporary document format test candidate, not training data.

### DataTurks
Kaggle page: https://www.kaggle.com/datasets/dataturks/resume-entities-for-ner. One JSON file with content, annotation, extras; 220 manually annotated Indeed resumes. Labels include Name, College Name, Degree, Graduation Year, Years of Experience, Companies worked at, Designation, Skills, Location, Email Address. Project descriptions say 10 classes but commonly list nine names; verify from the source file before any use. Dataset license could not be verified. An Apache-2.0 Kaggle notebook covers notebook code, not the dataset.

## Source links
- https://huggingface.co/datasets/Mehyaar/Annotated_NER_PDF_Resumes
- https://huggingface.co/datasets/md-zain/resume-parser-dataset
- https://huggingface.co/datasets/sanaullah7964/AuraATS-Synthetic-Resume-NER-12K
- https://huggingface.co/datasets/sanaullah7964/AuraATS-Synthetic-Resume-NER-12K-v2
- https://data.mendeley.com/datasets/wzzwn37gmd/1
- https://www.kaggle.com/snehaanbhawal/resume-dataset/metadata
- https://www.kaggle.com/datasets/dataturks/resume-entities-for-ner
