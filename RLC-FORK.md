# Sastra — RLC versija

Tai [Sastra](https://github.com/Sastra-Cloud/sastra) kopija (forkas), kurią naudoja Reformatų literatūros centras (RLC).
Licencija ta pati — AGPL-3.0 (žr. `LICENSE`). Šios versijos šaltinio kodas viešas čia.

## Kuo skiriasi nuo oficialios

| Versija | Pakeitimai |
|---|---|
| `0.8.0-rlc.1` | Programa nepakeista. Tik versijos numeris ir vaizdo vieta: `ghcr.io/leviticus83/sastra` (`package.json`, `deploy/compose/*`). |
| (po `0.8.0-rlc.1`) | `release.yml`: paskutinis žingsnis „Audit the new tag…“ (oficialios Sastra saugumo ataskaitos paleidimas) forke praleidžiamas — jis forke nepavykdavo ir rodė raudoną kryželį, nors vaizdas būdavo pastatytas. |
| `0.8.0-rlc.2` | **Lietuviška sąsaja** su LT / EN perjungikliu (viršutinė juosta ir prisijungimo langas; slapukas `sastra_lang`, numatyta — lietuvių). Vertimo sluoksnis naršyklėje: `lib/rlc-i18n/` (variklis, žodynas `lt.json`, `<head>` skriptas), `components/rlc-i18n/` (sluoksnis, perjungiklis). Sastra komponentai nekeisti, išskyrus vieną eilutę `app/layout.tsx` (sluoksnis + `<head>`), šriftų `latin-ext` ir perjungiklį `components/topbar.tsx`, `components/auth/auth-card-shell.tsx`. Pagalba `content/help/language.md`. Žodynas — kasdienės sritys (~2 000 tekstų); kitos sritys verčiamos vėliau. |
| `0.8.0-rlc.3` | **Sakiniai nebemaišomi.** JSX sakinį, suskaidytą į kelis teksto mazgus (pvz. `{n} email {…} review`), sluoksnis verčia kaip visumą (tikslus atitikmuo ar šablonas); jei viso sakinio vertimo nėra — visas sakinys lieka angliškai. Sakinio gabalams nebetaikomas didžiosios raidės variantas. Testas `components/rlc-i18n/language-layer.test.tsx`. `i18n-extract.mjs` renka ir tokius sakinius kaip šablonus. **Žodynas +~3 300:** korespondencija, el. paštas, nustatymai, projektai, sutartys, asistentas, importai, pagalba, biudžetas, aukos, rėmimai. |

Planuojama (žr. RLC projekto dokumentą „RLC Vertimai ↔ Sastra: integracijos planas“):
- likusių sričių vertimas (spauda, Lectio, vikis, epizodai — jei RLC naudos), datų formatai;
- tiltas iš RLC Vertimų programos (`/api/bridge/v1/*`, su raktu): skyrių etapai, terminai, pažanga.

Taisyklė: savi pakeitimai — kiek įmanoma **naujuose failuose** ir 1–2 registracijos eilutėse, kad oficialius atnaujinimus būtų lengva perimti. Mokamų Sastra Cloud funkcijų (pvz. Lectio protokolo) neatrakiname.

## Versijos ir vaizdas

- Versijos žymimos `<oficiali versija>-rlc.<N>`, pvz. `0.8.0-rlc.3`.
- Išleidimas: tas pats numeris `package.json`, `deploy/compose/.env.example` (`SASTRA_TAG`) ir `deploy/compose/docker-compose*.yml`; tada GitHub'e **Releases → Draft a new release** su nauja žyme `v0.8.0-rlc.3` (pažymėti „pre-release“) → GitHub Actions („Release“) pastato `ghcr.io/leviticus83/sastra:0.8.0-rlc.3` (~20 min.). Žymių Claude iš savo aplinkos įkelti negali — leidimą sukuria Julius.
- Synology: `docker-compose.yml` vaizdas `ghcr.io/leviticus83/sastra:<versija>`, tada `docker compose pull && docker compose up -d` (prieš tai — atsarginė kopija).

## Lietuviška sąsaja: kaip papildyti žodyną

```bash
node scripts/rlc/i18n-extract.mjs --missing   # → /tmp/rlc-i18n-strings.json: dar neišversti tekstai
```
Vertimus įrašyti į `lib/rlc-i18n/lt.json`: `exact` — `{"English": "Lietuviškai"}`, `tmpl` — `[["{0} tasks", "Užduočių: {0}"], …]`. Verčiami tik tikslūs sutapimai, todėl žmonių įvestas tekstas nekeičiamas. Po oficialaus Sastra atnaujinimo paleisti `--missing` ir išversti naujus tekstus.

## Oficialių atnaujinimų perėmimas

```bash
git remote add upstream https://github.com/Sastra-Cloud/sastra.git   # vieną kartą
git fetch upstream --tags
git merge upstream/main          # arba konkreti žymė, pvz. v0.9.0
# sutvarkyti konfliktus (dažniausiai — versijos eilutės), paleisti testus,
# nauja versija: 0.9.0-rlc.1, išbandyti kopijoje, tik tada — gyvoje
```
