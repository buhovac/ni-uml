# API za projekte i dijagrame

JSON API koji koristi editor. Ista sesija kao ostatak aplikacije: korisnik se
prijavi kroz `/login`, a zahtjevi koji mijenjaju podatke nose CSRF token
(`X-XSRF-TOKEN` iz cookieja `XSRF-TOKEN`, ili `X-CSRF-TOKEN`). Nema API tokena.

## Endpointi

| Metoda | Putanja | Ime | Uspjeh |
| --- | --- | --- | --- |
| GET | `/api/projects` | `api.projects.index` | 200, vlastiti projekti |
| POST | `/api/projects` | `api.projects.store` | 201 |
| GET | `/api/projects/{project}` | `api.projects.show` | 200 |
| PATCH | `/api/projects/{project}` | `api.projects.update` | 200, preimenovanje |
| DELETE | `/api/projects/{project}` | `api.projects.destroy` | 204, soft delete |
| GET | `/api/projects/{project}/diagrams` | `api.projects.diagrams.index` | 200, bez dokumenata |
| POST | `/api/projects/{project}/diagrams` | `api.projects.diagrams.store` | 201, s dokumentom |
| GET | `/api/diagrams/{diagram}` | `api.diagrams.show` | 200, s dokumentom |
| PATCH | `/api/diagrams/{diagram}` | `api.diagrams.update` | 200, preimenovanje |
| PUT | `/api/diagrams/{diagram}/document` | `api.diagrams.document.update` | 200, spremanje |
| DELETE | `/api/diagrams/{diagram}` | `api.diagrams.destroy` | 204, soft delete |

Liste su poredane od zadnje izmijenjenog i nemaju paginaciju. Novi projekt ide u
osobni workspace korisnika. Dijagrami obrisanog projekta nisu dostupni.

## Projekt

```http
POST /api/projects

{ "name": "Webshop" }
```

```json
{
  "data": {
    "id": "01a2c1f0-0ed1-7099-b290-96969dce3734",
    "name": "Webshop",
    "created_at": "2026-12-29T13:14:24.000000Z",
    "updated_at": "2026-12-29T13:14:24.000000Z"
  }
}
```

## Dijagram

```http
POST /api/projects/{project}/diagrams

{ "name": "Naručivanje", "document": { "schemaVersion": 1, "...": "..." } }
```

`document` je opcionalan; bez njega nastaje prazan valjani dokument čiji je
naslov ime dijagrama. Odgovor ima metapodatke (kao niže) i polje `document`.

PATCH mijenja samo `name`. Dokument (i njegov `metadata.title`) i `version`
ostaju isti.

## Spremanje dokumenta

```http
PUT /api/diagrams/{diagram}/document

{ "document": { "schemaVersion": 1, "diagramType": "uml-use-case", "...": "..." } }
```

```json
{
  "data": {
    "id": "01a2c1f0-0ed3-7168-a05f-5d28aa91f9a8",
    "project_id": "01a2c1f0-0ed1-7099-b290-96969dce3734",
    "name": "Naručivanje",
    "diagram_type": "uml-use-case",
    "schema_version": 1,
    "version": 2,
    "created_at": "2026-12-29T13:14:24.000000Z",
    "updated_at": "2026-12-29T13:14:24.000000Z"
  }
}
```

Svako spremanje povećava `version` za 1. Zadnje spremanje pobjeđuje: `version` i
`schemaVersion` pored dokumenta (oblik iz `docs/plan.md`) smiju se poslati, ali
se ignoriraju dok Etapa 9 ne uvede provjeru sukoba.

Dokument se vraća s istim sadržajem, ali redoslijed ključeva u objektima nije
sačuvan (JSONB).

### Šta server provjerava

1. Veličina: tijelo zahtjeva do `diagrams.max_document_bytes`
   (`config/diagrams.php`, 2 MB). PHP `post_max_size` mora biti barem toliki;
   ako je manji ili jednak, prevelik zahtjev odbija PHP limit, također s 413.
2. `schemaVersion`: samo verzije koje server poznaje (trenutno 1).
3. Struktura: `schemas/diagram-document.v1.schema.json`, isti fajl kao frontend.
4. Integritet: `source` i `target` veze te `parentId` upućuju na postojeće
   elemente, a roditelji ne čine ciklus.

Sljedeća provjera se radi tek kad prethodna prođe. Vraća se najviše 20 grešaka.

## Greške

| Kod | Kada |
| --- | --- |
| 401 | Korisnik nije prijavljen |
| 404 | Resurs ne postoji, obrisan je ili je tuđi (namjerno isti odgovor) |
| 413 | Dokument je prevelik |
| 419 | CSRF token nedostaje ili je istekao |
| 422 | Neispravni podaci ili dokument |

Ključevi u `errors` su putanje do problema; indeksi kreću od 0. Kad polje
nedostaje, putanja pokazuje na objekt u kojem ga nema.

```json
{
  "message": "The data (integer) must match the type: string (and 1 more error)",
  "errors": {
    "document.elements.0.data.label": ["The data (integer) must match the type: string"],
    "document.elements.1": ["The required properties (zIndex) are missing"]
  }
}
```
