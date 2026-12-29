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

{ "version": 1, "document": { "schemaVersion": 1, "diagramType": "uml-use-case", "...": "..." } }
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

`version` je obavezan cijeli broj: verzija na kojoj se dokument temelji, iz
zadnjeg odgovora servera. Dokument se sprema samo ako je ona i dalje zadnja, i
tada `version` raste za 1. `schemaVersion` pored dokumenta se smije poslati, ali
se ignorira.

Ako je dijagram u međuvremenu spremljen drugdje, odgovor je 409, a spremljeni
dokument ostaje netaknut:

```json
{
  "message": "The diagram was changed elsewhere since it was loaded.",
  "code": "version_conflict",
  "version": 3,
  "updated_at": "2026-12-29T13:20:00.000000Z"
}
```

`version` i `updated_at` su trenutno stanje na serveru. Dokument nije u odgovoru;
dohvaća se s `GET /api/diagrams/{diagram}`. Za namjerno prepisivanje klijent
ponovi PUT s verzijom iz ovog odgovora. Klijent koji na raniji PUT nije dobio
odgovor može dobiti 409 zbog vlastitog spremanja, pa prvo usporedi dokument.

PATCH (preimenovanje) ne mijenja `version`, pa nikad ne izaziva sukob.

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
| 409 | Dijagram je spremljen drugdje (`code: version_conflict`) |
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
