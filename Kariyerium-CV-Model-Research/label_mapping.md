# Label Mapping

The local schema was read from backend/src/services/ai.service.ts. No application file was changed.

## Kariyerium output
- personalInfo: firstName, lastName, email, phone, location, linkedIn, website
- summary
- skills[]: name, standardizedName, category, optional level, evidenceText, optional section, confidence
- experiences[]: position, company, period, durationMonths, isCurrent, description, sourceSnippet
- educations[]: school, department, degree, period, sourceSnippet
- projects[]: title, description, technologies, link, sourceSnippet
- certificates[]: name, issuer, period, sourceSnippet
- languages[]: name, proficiency, sourceSnippet
- scoreBreakdown, scoreRationale, overallScore, strengths, weaknesses, recommendations

## Dataset crosswalk

| Kariyerium field | Mehyaar | md-zain | AuraATS | CareerCorpus | Snehaan | DataTurks |
|---|---|---|---|---|---|---|
| Name | — | personal_information.full_name | PERSON/NAME if present | anonymized/placeholders | free text | Name |
| Email/phone | — | email, phone_numbers | EMAIL/PHONE | placeholders | free text | Email Address; phone uncertain |
| Location | — | city, region, address | LOCATION | inferable from text, no entity gold | free text | Location |
| URL | — | LinkedIn/website | URL/profile type if present | uncertain | free text | not listed |
| Summary | — | professional_summary/objective | SUMMARY/OBJECTIVE if present | text only | text only | — |
| Skills | SKILL spans | skills list | SKILL | skills and scores, not spans | text only | Skills |
| Experience | — | work_experience/roles | COMPANY, TITLE, DATE, EXPERIENCE types if present | text only | text only | Companies, Designation, Years of Experience |
| Education | — | education list | INSTITUTION, DEGREE, FIELD, DATE types if present | text only | text only | College Name, Degree, Graduation Year |
| Projects | — | projects list | project types if present | text only | text only | — |
| Certificates | — | certifications | certification type if present | text only | text only | — |
| Languages | — | languages | LANGUAGE if present | text only | text only | — |
| Awards/publications/additional | — | awards, publications, additional_sections | exact subtypes not confirmed | text only | text only | — |

A dash means no direct field/entity label was verified. “If present” means the high-level dataset card supports the field but did not provide a complete exact label inventory in the reviewed sample.

## Fit
- md-zain has the broadest structured-output mapping, but its source license chain blocks use.
- AuraATS is suitable for NER pretraining; turning spans into Kariyerium’s nested records needs relation grouping and normalization.
- Mehyaar and DataTurks cover only selected entities, not full resume sections.
- CareerCorpus labels are occupational classes and expert scores, not entity spans.
- Snehaan has only occupation categories and raw content.

The current schema has no separate awards, publications, volunteering, memberships, references or additionalInfo properties. Its summary corresponds to professional summary; technical/social skills can be distinguished through skills.category. This research did not alter the schema.

Potential future annotation taxonomy: PERSON_NAME, EMAIL, PHONE, LOCATION, URL, SUMMARY, JOB_TITLE, COMPANY, DATE_RANGE, JOB_DESCRIPTION, SCHOOL, DEGREE, FIELD_OF_STUDY, SKILL_TECHNICAL, SKILL_SOCIAL, PROJECT_NAME, PROJECT_DESCRIPTION, CERTIFICATE, LANGUAGE, PROFICIENCY, AWARD, PUBLICATION, VOLUNTEERING, MEMBERSHIP, OTHER_SECTION. Relationships among role/company/date/description must also be annotated.
