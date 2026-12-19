# College lists (one file per state)

File name: the state in lower case with hyphens, for example `karnataka.json`, `tamil-nadu.json`.
```json
{ "schemaVersion": 1, "state": "Karnataka", "source": "AISHE / NMC (name the official list)", "updated": "2026-12-01",
  "colleges": [
    { "name": "College name", "district": "District", "city": "City", "type": "Government",
      "courses": ["mbbs-medicine"], "url": "https://official-site/" } ] }
```
- `courses` lists course ids from `courses.json`. Leave it out for a general college that offers many courses.
- `url` must be https. Use the college's official site.
- Build the list from official sources (AISHE, NMC, AICTE, UGC). Do not copy from private ranking sites.
- `npm run explore:validate` checks every file. Until a state has a file, the app shows links to the official directories instead.
