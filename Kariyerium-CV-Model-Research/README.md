# Kariyerium CV Model Research

This folder contains a desk review of seven candidate sources for Turkish/English CV information extraction.

## Files
- [dataset_inventory.md](dataset_inventory.md): formats, quantity, labels, language and splits
- [license_review.md](license_review.md): declared licenses and provenance chain
- [label_mapping.md](label_mapping.md): source labels mapped to Kariyerium’s current JSON schema
- [data_quality_report.md](data_quality_report.md): quality, privacy and recommended use

## Summary
No Turkish content was verified in these seven sources. AuraATS v1 and v2 are the strongest technical synthetic NER candidates, but their license metadata was not verified, so they are not currently approved for training or evaluation. md-zain has broad structured output but unresolved upstream licensing. Mehyaar and DataTurks have real CV and privacy concerns; DataTurks license was not verified. Snehaan is only a controlled document-processing test candidate. CareerCorpus declares CC BY 4.0 and anonymization, but its annotations are category scores rather than CV-field spans.

## Decisions
- Training: no dataset approved until license is verified; revisit AuraATS v1/v2 first after publisher confirmation.
- Validation/test: none currently approved; CareerCorpus is a candidate only after new gold annotations and rights review.
- Document processing test: Snehaan, controlled and temporary.
- Not currently suitable: Mehyaar, md-zain, DataTurks.
- Turkish training/test: none of these sources; collect permissioned Turkish examples.

## Scope
This is a metadata/card and schema review. Dataset archives were not downloaded, no PII scanning or model training was performed, and no dataset was redistributed. Sample structures were assessed from published README/viewer metadata. No code, frontend/backend files or Prisma schema were modified. License conclusions are not legal advice.

Research date: 2026-11-02.
