import asyncio
import hashlib
import json
import re
import unicodedata
import httpx
from bs4 import BeautifulSoup
from typing import List, Optional
from fastapi import FastAPI
from pydantic import BaseModel, Field
from jobspy import scrape_jobs

app = FastAPI(title="RotAI Gercek Ilan Tarayici")

BROWSER_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
    "Accept-Language": "tr-TR,tr;q=0.9,en-US;q=0.8,en;q=0.7",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
}

TECH_SKILLS = [
    "Python", "Java", "C#", "C++", "Go", "Rust", "PHP", "Kotlin", "Swift", "Scala", "Ruby",
    "TypeScript", "JavaScript", "React", "Next.js", "Vue", "Angular", "Node.js", "Express", "NestJS",
    "FastAPI", "Django", "Flask", "Spring Boot", "Spring", ".NET", "ASP.NET", "Entity Framework",
    "PostgreSQL", "MySQL", "MSSQL", "SQL Server", "MongoDB", "Redis", "Oracle", "SQLite", "SQL",
    "GraphQL", "REST", "REST API", "gRPC", "Microservices", "Docker", "Kubernetes", "AWS", "Azure", "GCP",
    "Linux", "Git", "GitHub", "GitLab", "CI/CD", "Jenkins", "Terraform", "Ansible",
    "Kafka", "RabbitMQ", "Elasticsearch", "HTML", "CSS", "Tailwind CSS", "Bootstrap",
    "TensorFlow", "PyTorch", "Scikit-learn", "Machine Learning", "Deep Learning", "NLP", "LLM",
    "Computer Vision", "Pandas", "NumPy", "OpenCV", "Selenium", "Cypress", "Playwright", "Jest",
    "Unity", "Unreal Engine", "Embedded", "RTOS", "FPGA", "Networking", "Cisco", "Agile", "Scrum"
]


@app.get("/health")
async def health():
    return {"status": "ok", "service": "pusulaai-scraper"}


class ScrapeRequest(BaseModel):
    targetRoles: List[str] = Field(default_factory=list)
    preferredLocations: List[str] = Field(default_factory=list)
    targetPortals: List[str] = ["LinkedIn", "Savunma Kariyer"]
    skills: List[str] = Field(default_factory=list)
    limit: int = 12


def _stable_id(prefix: str, value: str) -> str:
    return f"{prefix}-{hashlib.md5(value.encode('utf-8')).hexdigest()[:12]}"


def normalize_location(value: str) -> str:
    normalized = (value or "").casefold().replace("ı", "i")
    normalized = "".join(character for character in unicodedata.normalize("NFD", normalized) if unicodedata.category(character) != "Mn")
    return " ".join(re.sub(r"[^a-z0-9]+", " ", normalized).split())


def location_matches_preferences(job: dict, preferences: List[str]) -> bool:
    choices = [normalize_location(value) for value in preferences if value and value.strip()]
    if not choices:
        return True
    location = normalize_location(job.get("location", ""))
    description = normalize_location(job.get("description", ""))
    remote_words = ("remote", "uzaktan", "hibrit", "hybrid")
    remote_requested = any(any(word in choice.split() for word in remote_words) for choice in choices)
    is_remote = any(word in f"{location} {description}".split() for word in remote_words)
    if is_remote and remote_requested:
        return True
    specific = [choice for choice in choices if not any(word in choice.split() for word in remote_words)]
    normalized_location = f" {location} "
    for choice in specific:
        if choice in ("turkiye", "turkey"):
            if " turkiye " in normalized_location or " turkey " in normalized_location:
                return True
        elif f" {choice} " in normalized_location:
            return True
    return False


def location_search_term(preference: str) -> str:
    normalized = normalize_location(preference)
    if normalized in ("turkiye", "turkey"):
        return "Turkey"
    if normalized in ("uzaktan", "remote"):
        return "Remote"
    return normalized.title()


ROLE_TRANSLATIONS = (
    ("insan kaynaklari", "human resources"),
    ("veri bilimci", "data scientist"),
    ("veri analisti", "data analyst"),
    ("makine ogrenmesi", "machine learning"),
    ("yapay zeka", "artificial intelligence"),
    ("yazilim", "software"),
    ("muhendisi", "engineer"),
    ("muhendis", "engineer"),
    ("uzmani", "specialist"),
    ("uzman", "specialist"),
    ("analisti", "analyst"),
    ("pazarlama", "marketing"),
    ("muhasebe", "accounting"),
    ("satis", "sales"),
    ("tasarim", "design"),
)


def role_search_term(preference: str) -> str:
    normalized = normalize_location(preference)
    for source, target in ROLE_TRANSLATIONS:
        normalized = re.sub(rf"\b{re.escape(source)}\b", target, normalized)
    return normalized.title()


def extract_skills_from_text(text: str, extra_skills: Optional[List[str]] = None) -> List[str]:
    if not text:
        return []
    haystack = text.lower()
    pool: List[str] = []
    seen_lower = set()
    for s in TECH_SKILLS + (extra_skills or []):
        clean = str(s or "").strip()
        if clean and clean.lower() not in seen_lower:
            seen_lower.add(clean.lower())
            pool.append(clean)

    found: List[str] = []
    for skill in pool:
        escaped = re.escape(skill.lower())
        pattern = rf"(?:^|[^a-z0-9_+#.]){escaped}(?:$|[^a-z0-9_+#.])"
        if re.search(pattern, haystack):
            found.append(skill)
    return found[:25]


def _extract_linkedin_job_id(external_id: str, job_url: str) -> Optional[str]:
    if external_id:
        m = re.search(r"(\d{6,})", external_id)
        if m:
            return m.group(1)
    if job_url:
        m = re.search(r"/jobs/view/(?:[^/?]+-)?(\d{6,})", job_url)
        if m:
            return m.group(1)
    return None


def _parse_linkedin_description_html(html_text: str) -> str:
    soup = BeautifulSoup(html_text, "html.parser")
    for sel in [".show-more-less-html__markup", ".description__text", ".core-section-container__content"]:
        el = soup.select_one(sel)
        if el:
            text = " ".join(el.get_text(" ", strip=True).split())
            if len(text) > 60:
                return text[:4000]
    for script in soup.find_all("script", type="application/ld+json"):
        try:
            data = json.loads(script.string or "")
            if isinstance(data, dict) and data.get("description"):
                desc_html = str(data["description"])
                text = " ".join(BeautifulSoup(desc_html, "html.parser").get_text(" ", strip=True).split())
                if len(text) > 60:
                    return text[:4000]
        except Exception:
            pass
    return ""


async def fetch_linkedin_description(client: httpx.AsyncClient, external_id: str, job_url: str) -> str:
    job_id = _extract_linkedin_job_id(external_id, job_url)
    candidate_urls: List[str] = []
    if job_id:
        candidate_urls.append(f"https://www.linkedin.com/jobs-guest/jobs/api/jobPosting/{job_id}")
        candidate_urls.append(f"https://www.linkedin.com/jobs/view/{job_id}")
    elif job_url:
        candidate_urls.append(job_url)

    for idx, url in enumerate(candidate_urls):
        try:
            if idx > 0:
                await asyncio.sleep(0.4)
            resp = await client.get(url, headers=BROWSER_HEADERS)
            if resp.status_code == 200:
                desc = _parse_linkedin_description_html(resp.text)
                if desc:
                    return desc
        except Exception as e:
            print(f"LinkedIn detay cekme hatasi ({url}): {e}")
    return ""


async def enrich_linkedin_descriptions(jobs: list, max_items: int = 8) -> None:
    if not jobs:
        return
    async with httpx.AsyncClient(timeout=12.0, follow_redirects=True) as client:
        for idx, job in enumerate(jobs[:max_items]):
            if idx > 0:
                await asyncio.sleep(0.4)
            real_desc = await fetch_linkedin_description(client, job.get("externalId", ""), job.get("jobUrl", ""))
            if real_desc:
                job["description"] = real_desc


async def scrape_linkedin_guest(search_role: str, location: str, limit: int = 10) -> list:
    jobs = []
    params = {"keywords": search_role, "start": 0}
    if location:
        params["location"] = location
    try:
        async with httpx.AsyncClient(timeout=15.0, follow_redirects=True) as client:
            resp = await client.get(
                "https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search",
                params=params,
                headers=BROWSER_HEADERS,
            )
            if resp.status_code == 200:
                soup = BeautifulSoup(resp.text, "html.parser")
                for li in soup.select("li"):
                    title_el = li.select_one(".base-search-card__title")
                    company_el = li.select_one(".base-search-card__subtitle")
                    loc_el = li.select_one(".job-search-card__location")
                    link_el = li.select_one("a.base-card__full-link")
                    urn_el = li.select_one("[data-entity-urn]")
                    title = title_el.get_text(" ", strip=True) if title_el else ""
                    company = company_el.get_text(" ", strip=True) if company_el else "LinkedIn İşvereni"
                    loc = loc_el.get_text(" ", strip=True) if loc_el else ""
                    job_url = (link_el.get("href") or "").strip() if link_el else ""
                    if not title or not job_url:
                        continue
                    urn = (urn_el.get("data-entity-urn") or "").strip() if urn_el else ""
                    external_id = urn.split(":")[-1] if urn else _stable_id("li", job_url)
                    jobs.append({
                        "externalId": external_id,
                        "portal": "LinkedIn",
                        "title": title[:200],
                        "company": company[:200],
                        "location": loc[:200],
                        "jobUrl": job_url,
                        "description": f"{company} bünyesinde {title} pozisyonu ({loc})."
                    })
                    if len(jobs) >= limit:
                        break
    except Exception as e:
        print(f"LinkedIn guest fallback hatasi: {e}")
    return jobs

async def scrape_savunma_kariyer(roles: List[str], limit: int = 5) -> list:
    jobs = []
    url = "https://www.savunmakariyer.com/ilanlar"
    try:
        async with httpx.AsyncClient(timeout=15.0, follow_redirects=True) as client:
            resp = await client.get(url, headers=BROWSER_HEADERS)
            if resp.status_code == 200:
                soup = BeautifulSoup(resp.text, "html.parser")
                for a in soup.find_all("a", href=True):
                    href = a["href"]
                    text = " ".join(a.get_text(" ", strip=True).split())
                    if ("/ilan/" in href or "/is-ilani/" in href) and len(text) > 8:
                        full_url = href if href.startswith("http") else f"https://www.savunmakariyer.com{href}"
                        description = f"Savunma Kariyer platformunda yayınlanan güncel {text} ilanı. İlan detayları ve başvuru koşulları kaynak bağlantısında yer almaktadır."
                        job_location = ""
                        try:
                            await asyncio.sleep(0.4)
                            detail_resp = await client.get(full_url, headers=BROWSER_HEADERS)
                            if detail_resp.status_code == 200:
                                detail_soup = BeautifulSoup(detail_resp.text, "html.parser")
                                for selector in ["[itemprop='jobLocation']", "[class*='location']", "[class*='konum']"]:
                                    location_el = detail_soup.select_one(selector)
                                    location_text = " ".join(location_el.get_text(" ", strip=True).split()) if location_el else ""
                                    if location_text and len(location_text) <= 120:
                                        job_location = location_text
                                        break
                                main_el = (
                                    detail_soup.select_one("main")
                                    or detail_soup.select_one("article")
                                    or detail_soup.select_one(".job-description")
                                    or detail_soup.body
                                )
                                if main_el:
                                    detail_text = " ".join(main_el.get_text(" ", strip=True).split())
                                    if len(detail_text) > 80:
                                        description = detail_text[:4000]
                        except Exception as detail_err:
                            print(f"Savunma Kariyer detay cekme hatasi ({full_url}): {detail_err}")
                        jobs.append({
                            "externalId": _stable_id("sk", full_url),
                            "portal": "Savunma Kariyer",
                            "title": text[:100],
                            "company": "Savunma Sanayii Kuruluşu",
                            "location": job_location,
                            "jobUrl": full_url,
                            "description": description,
                        })
                        if len(jobs) >= limit:
                            break
    except Exception as e:
        print(f"Savunma Kariyer tarama hatasi: {e}")
    return jobs


@app.post("/scrape-jobs")
async def scrape_jobs_endpoint(req: ScrapeRequest):
    all_jobs = []
    portals = req.targetPortals or ["LinkedIn", "Savunma Kariyer"]
    requested_roles = [role.strip() for role in req.targetRoles if role and role.strip()]
    requested_locations = [location.strip() for location in req.preferredLocations if location and location.strip()]
    search_roles = list(dict.fromkeys(role_search_term(role) for role in requested_roles))
    search_locations = list(dict.fromkeys(location_search_term(location) for location in requested_locations))

    if not requested_roles:
        return {"jobs": [], "count": 0, "message": "Arama için en az bir hedef pozisyon seçilmelidir."}

    # 1. LinkedIn Gercek Ilanlar (JobSpy + Guest API + Detay Sayfasi Zenginlestirme)
    if any("linkedin" in p.lower() for p in portals):
        linkedin_jobs = []
        search_locations = search_locations or [""]
        for search_role in search_roles:
            for location in search_locations:
                query_start_count = len(linkedin_jobs)
                try:
                    scrape_options = {
                        "site_name": ["linkedin"],
                        "search_term": search_role,
                        "location": location or None,
                        "is_remote": normalize_location(location) in ("remote", "uzaktan"),
                        "results_wanted": min(req.limit, 10),
                        "hours_old": 168,
                        "linkedin_fetch_description": False,
                    }
                    df = await asyncio.to_thread(scrape_jobs, **scrape_options)
                    for _, row in df.iterrows():
                        title = str(row.get("title") or "").strip()
                        company = str(row.get("company") or "").strip()
                        job_url = str(row.get("job_url") or "").strip()
                        if not title or not job_url or title == "nan":
                            continue
                        desc = str(row.get("description") or "")
                        raw_id = str(row.get("id") or "").strip()
                        external_id = raw_id if raw_id and raw_id != "nan" else _stable_id("li", job_url)
                        loc_name = str(row.get("location") or "").strip()
                        company_name = company if company and company != "nan" else "LinkedIn İşvereni"
                        linkedin_jobs.append({
                            "externalId": external_id,
                            "portal": "LinkedIn",
                            "title": title,
                            "company": company_name,
                            "location": loc_name,
                            "jobUrl": job_url,
                            "description": desc[:4000] if desc and desc != "nan" else f"{company_name} bünyesinde {title} pozisyonu."
                        })
                except Exception as e:
                    print(f"LinkedIn JobSpy tarama hatasi ({search_role} / {location or 'konum filtresi yok'}): {e}")
                matching_count = sum(1 for job in linkedin_jobs[query_start_count:] if location_matches_preferences(job, [location] if location else []))
                if matching_count == 0:
                    linkedin_jobs.extend(await scrape_linkedin_guest(search_role, location, limit=min(req.limit, 10)))
        await enrich_linkedin_descriptions(linkedin_jobs, max_items=8)
        all_jobs.extend(linkedin_jobs)

    # 2. Savunma Kariyer Gercek Ilanlar
    if any("savunma" in p.lower() for p in portals):
        sk_jobs = await scrape_savunma_kariyer(requested_roles, limit=5)
        all_jobs.extend(sk_jobs)

    final_jobs = [job for job in all_jobs if location_matches_preferences(job, requested_locations)][:req.limit]
    for job in final_jobs:
        job["extractedSkills"] = extract_skills_from_text(
            f"{job.get('title', '')} {job.get('description', '')}",
            extra_skills=req.skills,
        )

    return {"jobs": final_jobs, "count": len(final_jobs)}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)
