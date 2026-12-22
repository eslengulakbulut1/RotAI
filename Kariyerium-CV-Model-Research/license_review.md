# License Review

Research date: 2026-11-02. This is a technical license review, not legal advice. A repository license does not automatically establish rights over third-party CV text or personal data.

| Dataset | Declared license | Provenance finding | Decision |
|---|---|---|---|
| Mehyaar | MIT on Hugging Face | Maintainer says source PDFs came from public LinkedIn profiles; no rights chain for underlying profiles shown | Do not train until rights/provenance are resolved |
| md-zain | No single blanket license | README identifies multiple source datasets, each with its own terms; no per-record license chain | Do not use until resolved |
| AuraATS v1/v2 | SPDX license not verified in inspected card | Described as fully synthetic, programmatically generated, with no external resume source disclosed | Good synthetic research training candidates; confirm explicit license before redistribution or commercial deployment |
| CareerCorpus | CC BY 4.0 on Mendeley | Derived from Kaggle/LiveCareer and LinkedIn; PII anonymization declared; source rights still merit confirmation | Evaluation candidate with attribution, after re-annotation |
| Snehaan Bhawal | CC0 declared on Kaggle | Resume examples scraped from LiveCareer; uploader’s declaration does not by itself settle third-party rights/privacy | Temporary document-processing test only |
| DataTurks | Dataset license not verified | 220 Indeed resumes; notebook Apache-2.0 is not dataset license | Do not use until license and provenance are resolved |

## Rules applied
1. Only mark a source usable when the applicable license and provenance are clear.
2. Code or notebook licenses do not transfer to data files.
3. Public accessibility is not consent to reuse personal information.
4. CC0/CC BY declarations do not automatically resolve rights held by source sites or individuals.
5. Training and redistribution are separate permissions; model memorization and privacy risks remain even when data reuse is licensed.

## Recommended next steps
- Prefer purpose-built synthetic Turkish/English CVs or consented, de-identified resumes with written use rights.
- Ask AuraATS publishers to confirm the license and rights for the exact released versions; until then, limit use to internal synthetic research and do not redistribute.
- Preserve CC BY attribution for CareerCorpus and clarify source rights with its maintainers before broader use.
- Do not copy or train on Mehyaar, md-zain or DataTurks until upstream rights evidence is obtained.
- Treat Snehaan only as a controlled format pipeline test if privacy and source terms permit; do not add it to training.

References:
- https://huggingface.co/datasets/Mehyaar/Annotated_NER_PDF_Resumes
- https://huggingface.co/datasets/md-zain/resume-parser-dataset
- https://huggingface.co/datasets/sanaullah7964/AuraATS-Synthetic-Resume-NER-12K
- https://huggingface.co/datasets/sanaullah7964/AuraATS-Synthetic-Resume-NER-12K-v2
- https://data.mendeley.com/datasets/wzzwn37gmd/1
- https://www.kaggle.com/snehaanbhawal/resume-dataset/metadata
- https://www.kaggle.com/datasets/dataturks/resume-entities-for-ner
