# Sastra — RLC versija

Tai [Sastra](https://github.com/Sastra-Cloud/sastra) kopija (forkas), kurią naudoja Reformatų literatūros centras (RLC).
Licencija ta pati — AGPL-3.0 (žr. `LICENSE`). Šios versijos šaltinio kodas viešas čia.

## Kuo skiriasi nuo oficialios

| Versija | Pakeitimai |
|---|---|
| `0.8.0-rlc.1` | Programa nepakeista. Tik versijos numeris ir vaizdo vieta: `ghcr.io/leviticus83/sastra` (`package.json`, `deploy/compose/*`). |
| (po `0.8.0-rlc.1`) | `release.yml`: paskutinis žingsnis „Audit the new tag…“ (oficialios Sastra saugumo ataskaitos paleidimas) forke praleidžiamas — jis forke nepavykdavo ir rodė raudoną kryželį, nors vaizdas būdavo pastatytas. |

Planuojama (žr. RLC projekto dokumentą „RLC Vertimai ↔ Sastra: integracijos planas“):
- lietuviška sąsaja su LT / EN perjungikliu (atskiras vertimo sluoksnis, Sastra komponentai neliečiami);
- tiltas iš RLC Vertimų programos (`/api/bridge/v1/*`, su raktu): skyrių etapai, terminai, pažanga.

Taisyklė: savi pakeitimai — kiek įmanoma **naujuose failuose** ir 1–2 registracijos eilutėse, kad oficialius atnaujinimus būtų lengva perimti. Mokamų Sastra Cloud funkcijų (pvz. Lectio protokolo) neatrakiname.

## Versijos ir vaizdas

- Versijos žymimos `<oficiali versija>-rlc.<N>`, pvz. `0.8.0-rlc.2`.
- Išleidimas: tas pats numeris `package.json`, `deploy/compose/.env.example` (`SASTRA_TAG`) ir `deploy/compose/docker-compose*.yml`; tada GitHub'e **Releases → Draft a new release** su nauja žyme `v0.8.0-rlc.2` (pažymėti „pre-release“) → GitHub Actions („Release“) pastato `ghcr.io/leviticus83/sastra:0.8.0-rlc.2` (~20 min.). Žymių Claude iš savo aplinkos įkelti negali — leidimą sukuria Julius.
- Synology: `docker-compose.yml` vaizdas `ghcr.io/leviticus83/sastra:<versija>`, tada `docker compose pull && docker compose up -d` (prieš tai — atsarginė kopija).

## Oficialių atnaujinimų perėmimas

```bash
git remote add upstream https://github.com/Sastra-Cloud/sastra.git   # vieną kartą
git fetch upstream --tags
git merge upstream/main          # arba konkreti žymė, pvz. v0.9.0
# sutvarkyti konfliktus (dažniausiai — versijos eilutės), paleisti testus,
# nauja versija: 0.9.0-rlc.1, išbandyti kopijoje, tik tada — gyvoje
```
