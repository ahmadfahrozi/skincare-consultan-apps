# Ingredient and benefit source data

These JSON files are the source files for the ingredient-benefit catalog. Edit them as data, then run `npm run db:seed:ingredient-catalog` to update only ingredient, benefit, relation, and evidence tables.

- `ingredients.json`: display name, INCI label, aliases, short description, and limitations.
- `benefits.json`: controlled benefit names used by products and recommendations.
- `ingredient-benefit-evidence.json`: one ingredient-benefit pair per row, with source names/links, evidence summary, limitations, and review status.

The first import was prepared from `referensi_bahan_skincare_xai.csv` and the existing ingredient-benefit seed mappings. The CSV lists source organizations and databases in general terms rather than exact papers, monographs, sections, or regulatory annexes. Therefore every imported relation is marked `needs_review` / `unverified`. These links are candidate discovery locations; they do not prove the individual benefit claim.

Before marking a row reviewed, update it with a source that directly supports that ingredient-benefit pair. Prefer a document title plus DOI/PMID or official document number, a direct URL, a short evidence summary, and the formulation/concentration limitations. Leave `reviewStatus` as `needs_review` until that check is complete. `approved` can be used after a human reviewer confirms the specific claim and source.

The normal full seed (`npm run db:seed`) also reads these files. The focused command above avoids reseeding unrelated users, brands, categories, and products.
