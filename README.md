# Public-Data Consoles

**[Open the console catalog](https://patrickiben.github.io/public-data-consoles/)** · [Browse by topic](#consoles) · [Response plan guide](https://patrickiben.github.io/public-data-consoles/response-plans/guide.html)

**Replay Hurricane Helene at the St. Petersburg tide gauge.** Compare water levels with ground elevations at 131 published wastewater lift-station locations. Open [Station priorities](https://patrickiben.github.io/public-data-consoles/consoles/coastal-water-resilience/index.html#priorities) and inspect why a site appears on the list. The comparison screens for exposure. Actual flooding, pump failure and service loss remain unknown.

The **36 self-contained, browser-only dashboards** also let you compare electricity demand with forecasts, explore hospital waits in Scotland, follow market stress and find local services. Each console runs from a single HTML file with no installation or account.

**[Watch the Coastal Water Resilience tutorial · 35:50](https://youtu.be/gxUPbaMbeeY)** · [User’s guide](https://patrickiben.github.io/public-data-consoles/tutorials/coastal-water-resilience/) · [Transcript](https://patrickiben.github.io/public-data-consoles/tutorials/coastal-water-resilience/transcript.html) · [Practice lab](https://patrickiben.github.io/public-data-consoles/tutorials/coastal-water-resilience/practice.html)

## Where the data come from

The consoles use public feeds and dated snapshots. Grid, Coastal, NHS Scotland and Market Stress Telemetry also check for published updates. Embedded measurements remain available offline. See the [dashboard update guide](https://patrickiben.github.io/public-data-consoles/data-updates.html) for what each console can populate automatically and which inputs remain personal or modeled.

These are **descriptive decision-support** tools. Official forecasts retain their source scope and validity;
no unsupported outcome forecast is inferred. Each console labels its data as
*measured* (public observations, with timestamps), *modeled* (published estimates, cited), or *demo* (clearly-labeled
placeholder data). Nothing in this repository contains protected health information or proprietary data.

## Featured

**[Coastal Water Resilience — open the console](https://patrickiben.github.io/public-data-consoles/consoles/coastal-water-resilience/)**
follows the St. Petersburg tide gauge, the NOAA water-level forecast, NHC storms and NWS alerts, and
connects them to 131 officially published lift-station locations, including 82 City-owned/maintained
stations, with County evacuation-zone matches and USGS NAVD88 terrain estimates. Projected impacts and
ten-parameter response plans share this real station scope and the remaining NOAA forecast peak, or a
scenario level the user selects. Eight of the ten planning dimensions can use public geographic data when
coverage is complete; probabilistic free-energy and hydraulic leakage remain unknown. Projected impacts
combine the remaining NOAA forecast, public terrain, source-defined sewer basins, Census block populations
and published annual treatment flows; population is geographic context, and throughput remains a
whole-facility historical reference. Public context layers (flood zones, wastewater facilities, river
gauges, red-tide samples and others) load onto a map with the tide gauge marked. The backtest
replays Idalia, Helene and Milton from recorded NOAA gauge data, the NHC best track and archived NWS
alerts, and shows which gauge's surge led the others. Terrain screening does not establish flooding,
pump failure or service loss.

**Coastal downloads** · [Quick reference (PDF)](https://patrickiben.github.io/public-data-consoles/tutorials/coastal-water-resilience/Quick_Reference.pdf) · [User’s guide (PDF)](https://patrickiben.github.io/public-data-consoles/tutorials/coastal-water-resilience/Users_Guide.pdf) · [Workbook (PDF)](https://patrickiben.github.io/public-data-consoles/tutorials/coastal-water-resilience/Workbook.pdf)

The coastal monitor reads forecast and past positions from NOAA’s
[Tropical Weather Summary](https://mapservices.weather.noaa.gov/tropical/rest/services/tropical/NHC_tropical_weather_summary/MapServer)
(layers 5 and 10). The optional local track layer uses the same NOAA past positions.
Coverage follows NHC and Central Pacific products. Track proximity and phase suggestions
are local calculations. Consult [official advisories](https://www.nhc.noaa.gov/) for warnings.

[Market Stress Telemetry](https://patrickiben.github.io/public-data-consoles/consoles/resilience-telemetry/)
has a [guide](https://patrickiben.github.io/public-data-consoles/consoles/resilience-telemetry/wiki.html)
that explains its methods.

## Live demo

[Open the Coastal practice lab](https://patrickiben.github.io/public-data-consoles/tutorials/coastal-water-resilience/practice.html) to work through an example alongside the [console](https://patrickiben.github.io/public-data-consoles/consoles/coastal-water-resilience/).

## Experimental composite measures

Each of the 36 consoles has a summary for its own question. Open **Breakdown** to see the inputs, weights and how much the result changes when you remove one measure. Some pages need a location, selection or current report before they can show a number. Compare like reports within a console. Scores have different meanings across pages.

[See all 36 definitions and the spatial CRT methods behind them](response-plans/composites/)

## Ten-parameter response plans

**[Resident guide](https://patrickiben.github.io/public-data-consoles/resident-guide/)** · [Full PDF](https://patrickiben.github.io/public-data-consoles/resident-guide/resident-guide.pdf) · [EPUB](https://patrickiben.github.io/public-data-consoles/resident-guide/resident-guide.epub) · [Plain text](https://patrickiben.github.io/public-data-consoles/resident-guide/resident-guide.txt)

Each console links to its own topic and a three-page PDF. Use **Reading options** to change type, spacing, line length or colors, or read one question at a time. Jump to a question heading. **Play steps** goes straight to the actions and the resource name. **Play answer** includes the question and explanation. Both stop on their own. Use **Download audio** beneath a question to save either MP3. Where a guide opens with urgent instructions, **Play safety steps** reads just those instructions. You can also listen to the full topic, adjust the speed or use large print, an ebook or plain text. The recordings use a locally synthesized voice and play only when you choose.

Choose **View all 10 checks**, then **Find a question** to go straight to the issue you face.
Each question explains what the information means, gives two steps and links to a service or a guide.
For example, the Coastal plan links to Pinellas County shelter openings and gives a phone number
for use during emergency activations. **Print 10 checks** keeps the web addresses on paper and
leaves out your search and current readings.

The **Response plan** shortcut opens the shared checklist; Coastal has its own **Response plan** tab, and Community Resilience builds its own native plan for the searched place: Prepare, Watch, Warning, Impact and Recovery, each with public and operator checklists for the hazards that lead there. Its public steps follow the linked official pages (Ready.gov, the National Weather Service, NOAA, USGS, CDC and Avalanche.org). No emergency manager or clinician has reviewed them yet, and the page says so. Its operator steps are planning prompts written for the page, and the page labels them that way.
Each dimension shows the domain condition or numerical proxy, required inputs, analytical mitigation
and practical next steps. Public and professional-operator tracks use the same evidence with different
responsibilities, escalation routes and verify/prepare/respond/review phases.

A **Do next** preview now leads to a ranked live action checklist on all 34 shared consoles.
Each step identifies the selected place or record, the data behind its priority, timing, escalation
trigger and responsible contact, and when to recheck. Public and operator priorities update with
selection, evidence and expiry. Current official warnings can lead; historical reports support
planning. Source gaps produce verification steps. The full ten-dimension follow-up stays available.

The **Review impacts and source records** button opens the public quantities behind the plan:
source gauge observations and forecasts, official modeled exposure, reported grid demand,
NHS/CDC service and surveillance counts, annual health indicators, and dated agency/reference records.
Each item retains its source, reporting period, scope and method. Counts derived from rates require
an exact-year population with the right definition; missing inputs remain unestimated. Historical
reports and elapsed forecast benchmarks are context, not future impact forecasts.

Unsupported dimensions are **unknown**, with the inputs needed to assess them. Historical reports
support planning. A proxy is labeled with its units and limits,
and has no cross-domain validation. Check marks clear when the information or your selection
changes. Before sharing a full export, check the file for places you searched.
The checklist labels conditions as **Review**, **Context · condition not met**, or **Unknown**; none is an all-clear.
See the [field guide](https://patrickiben.github.io/public-data-consoles/response-plans/guide.html) for interpretation and the
[maintainer contract](response-plans/CONTRACT.md) for adaptation rules. The
[public-data coverage matrix](response-plans/PUBLIC_DATA_COVERAGE.md) lists what each dashboard can support.

## Consoles

Select a console name to open it in your browser. The source link opens its files on GitHub.

**Hazards & Early Warning**

| Console | Data | Sources |
|---|---|---|
| [Earthquake Consequence](https://patrickiben.github.io/public-data-consoles/consoles/quake-consequence/) · [Source](consoles/quake-consequence/) | Live, global | USGS PAGER / ShakeMap / ground-failure / DYFI, OSM/Overpass lifelines |
| [River Flood Propagation](https://patrickiben.github.io/public-data-consoles/consoles/river-flood-propagation/) · [Source](consoles/river-flood-propagation/) | Live, U.S. | NOAA National Water Prediction Service (NWPS) |
| [River Flood Network](https://patrickiben.github.io/public-data-consoles/consoles/river-flood-network/) · [Source](consoles/river-flood-network/) | Live, U.S. | USGS NLDI (network-linked data index) |
| [Hazards Near You](https://patrickiben.github.io/public-data-consoles/consoles/us-local-hazards/) · [Source](consoles/us-local-hazards/) | Live, U.S. | NWS, NOAA SPC/NHC/Tides, USGS, FEMA NFHL, keyless EPA AirNow observations, U.S. Drought Monitor |
| [Coastal Water Resilience](https://patrickiben.github.io/public-data-consoles/consoles/coastal-water-resilience/) · [Source](consoles/coastal-water-resilience/) | Live feeds + dated real-station register + modeled exercises | NOAA/NHC/NWS; City public wastewater GIS; County evacuation zones; USGS 3DEP terrain |
| [Community Resilience](https://patrickiben.github.io/public-data-consoles/consoles/community-resilience/) · [Source](consoles/community-resilience/) | Live feeds + dated federal inventories, U.S. and Puerto Rico | FEMA NRI / OpenFEMA / NFHL / NSS, NWS (alerts, experimental HeatRisk), NOAA SPC/NHC/CO-OPS/NWPS, USGS, NIFC, AirNow, Census TIGERweb / ACS, CDC/ATSDR SVI, EPA SDWIS, ORNL ODIN, EIA, CMS, HRSA, BTS NBI; Nominatim for street addresses |
| [U.S. Grid Strain](https://patrickiben.github.io/public-data-consoles/consoles/us-grid-strain/) · [Source](consoles/us-grid-strain/) | Automatically updated public reports, U.S. | Official keyless EIA-930 downloads; source timestamps and offline fallback |
| [Global Outbreak & Emerging-Threat Tracker](https://patrickiben.github.io/public-data-consoles/consoles/global-outbreak-tracker/) · [Source](consoles/global-outbreak-tracker/) | Live + snapshot | OWID (mpox), CDC (measles), disease.sh, curated WHO / Africa CDC watch |

**Health-System Strain & Consequence**

| Console | Data | Sources |
|---|---|---|
| [NHS Scotland — Hospital Strain](https://patrickiben.github.io/public-data-consoles/consoles/nhs-scotland-strain/) · [Source](consoles/nhs-scotland-strain/) | Automatically updated reports + what-if, Scotland | Public Health Scotland reports, with separate reporting periods |
| [USAID Withdrawal — Consequence](https://patrickiben.github.io/public-data-consoles/consoles/usaid-consequence/) · [Source](consoles/usaid-consequence/) | Agency reports + dated scenarios | USAspending API + cited published estimates |
| [VA Medical Center — Strain](https://patrickiben.github.io/public-data-consoles/consoles/va-strain/) · [Source](consoles/va-strain/) | Demo template | Labeled demo data + hooks for internal feeds |

**U.S. Public Health**

| Console | Data | Sources |
|---|---|---|
| [U.S. Overdose Surveillance](https://patrickiben.github.io/public-data-consoles/consoles/us-overdose-surveillance/) · [Source](consoles/us-overdose-surveillance/) | Provisional reports + snapshot, U.S. | CDC VSRR provisional overdose counts |
| [U.S. Respiratory Virus Surveillance](https://patrickiben.github.io/public-data-consoles/consoles/us-respiratory-surveillance/) · [Source](consoles/us-respiratory-surveillance/) | Weekly surveillance + snapshot, U.S. | CDC NSSP / RESP-NET / NWSS wastewater |

**Global Health Atlas**

| Console | Data | Sources |
|---|---|---|
| [Global Health Atlas](https://patrickiben.github.io/public-data-consoles/consoles/global-health-atlas/) · [Source](consoles/global-health-atlas/) | Annual public data + snapshot | World Bank Indicators API |
| [Global Cancer Burden](https://patrickiben.github.io/public-data-consoles/consoles/global-cancer/) · [Source](consoles/global-cancer/) | Modeled | IARC GLOBOCAN 2022 |
| [HIV, TB & Malaria](https://patrickiben.github.io/public-data-consoles/consoles/global-hiv-tb-malaria/) · [Source](consoles/global-hiv-tb-malaria/) | Annual public data + snapshot | World Bank Open Data |
| [Global NCD Burden & Risk Factors](https://patrickiben.github.io/public-data-consoles/consoles/global-ncd-burden/) · [Source](consoles/global-ncd-burden/) | Annual public data + snapshot | World Bank Indicators API |
| [Global Mental Health & Suicide](https://patrickiben.github.io/public-data-consoles/consoles/global-mental-health/) · [Source](consoles/global-mental-health/) | Annual public data + snapshot | World Bank Indicators API |
| [Global Nutrition & Food Security](https://patrickiben.github.io/public-data-consoles/consoles/global-nutrition/) · [Source](consoles/global-nutrition/) | Annual public data + snapshot | World Bank Open Data |
| [Global Immunization & Vaccine Coverage](https://patrickiben.github.io/public-data-consoles/consoles/global-immunization/) · [Source](consoles/global-immunization/) | Annual public data + snapshot | World Bank (WHO/UNICEF WUENIC) |
| [Maternal, Newborn & Child Health](https://patrickiben.github.io/public-data-consoles/consoles/global-maternal-child-health/) · [Source](consoles/global-maternal-child-health/) | Annual public data + snapshot | World Bank Indicators API |
| [Neglected Tropical Diseases](https://patrickiben.github.io/public-data-consoles/consoles/global-ntds/) · [Source](consoles/global-ntds/) | Modeled | WHO NTD programme |
| [Global Demographic Transition & Aging](https://patrickiben.github.io/public-data-consoles/consoles/global-demographic-transition/) · [Source](consoles/global-demographic-transition/) | Annual public data + snapshot | World Bank Indicators API |
| [Global Health Systems & Financing](https://patrickiben.github.io/public-data-consoles/consoles/global-health-systems/) · [Source](consoles/global-health-systems/) | Annual public data + snapshot | World Bank Indicators API |
| [Global Road Safety & Injury](https://patrickiben.github.io/public-data-consoles/consoles/global-road-safety/) · [Source](consoles/global-road-safety/) | Annual public data + snapshot | World Bank / WHO comparable estimates |
| [Air Pollution & Environmental Health](https://patrickiben.github.io/public-data-consoles/consoles/global-air-pollution/) · [Source](consoles/global-air-pollution/) | Annual public data + snapshot | World Bank Indicators API |
| [Global WASH](https://patrickiben.github.io/public-data-consoles/consoles/global-wash/) · [Source](consoles/global-wash/) | Annual public data + snapshot | World Bank / WHO-UNICEF JMP |
| [Antimicrobial Resistance](https://patrickiben.github.io/public-data-consoles/consoles/antimicrobial-resistance/) · [Source](consoles/antimicrobial-resistance/) | Modeled | GRAM/IHME + CDC AR Threats |

**Markets**

| Console | Data | Sources |
|---|---|---|
| [Market Stress Telemetry](https://patrickiben.github.io/public-data-consoles/consoles/resilience-telemetry/) · [Source](consoles/resilience-telemetry/) | Live + automatically updated macro reports + snapshot | Binance.US, Frankfurter FX, official FRED downloads and equity fallback |

**Affording Care**

| Console | Data | Sources |
|---|---|---|
| [Prescription Savings Finder](https://patrickiben.github.io/public-data-consoles/consoles/prescription-savings/) · [Source](consoles/prescription-savings/) | Current-release references | CMS NADAC acquisition-cost records and referenced assistance options |
| [Medical Cost Abroad](https://patrickiben.github.io/public-data-consoles/consoles/medical-cost-abroad/) · [Source](consoles/medical-cost-abroad/) | Illustrative planning ranges | Procedure, flight and lodging ranges; verify actual provider/travel quotes |
| [Medical Debt Assistant](https://patrickiben.github.io/public-data-consoles/consoles/medical-debt-assistant/) · [Source](consoles/medical-debt-assistant/) | Reference | FDCPA / FCRA rights and nonprofit-hospital charity-care guidance |

**Get Help**

| Console | Data | Sources |
|---|---|---|
| [Free Clinic Finder](https://patrickiben.github.io/public-data-consoles/consoles/free-clinic-finder/) · [Source](consoles/free-clinic-finder/) | Live listings | HRSA health center sites (sliding fee, not necessarily free, with the HRSA data load date), OpenStreetMap clinics via Overpass (a very small, unverified set shown as possibly free; no clinic is labeled free outright), plus a link to the free and charitable clinic locator |
| [Human Trafficking — Get Help](https://patrickiben.github.io/public-data-consoles/consoles/human-trafficking/) · [Source](consoles/human-trafficking/) | Reference | Verified hotlines + Polaris / UNODC / ILO–Walk Free / CTDC (badge-framed) |
| [Food Desert Oases](https://patrickiben.github.io/public-data-consoles/consoles/food-desert-oases/) · [Source](consoles/food-desert-oases/) | Live listings + dated tract atlas | USDA ERS Food Access Research Atlas tract flags (2025 SNAP-authorized Retailer Access Map, released July 2026, on 2020 census tracts), USDA FNA SNAP retailer locator data (SNAP-authorized stores and SNAP-authorized farmers markets, with the list's data date), USDA Local Food Directories farmers market directory (a dated copy in this repository, built with `scripts/build_farmers_markets.py` from USDA's own download), OpenStreetMap-tagged food banks (partial coverage) |
| [Free Public Bathroom Finder](https://patrickiben.github.io/public-data-consoles/consoles/public-bathroom-finder/) · [Source](consoles/public-bathroom-finder/) | Live listings | Refuge Restrooms (crowd-sourced listings, each with its date), OpenStreetMap amenity=toilets via Overpass (partial coverage; "free" only where tagged fee=no and not customers only) |

## No visitor API keys

All public consoles open without a visitor account or provider key. Maps use standard OpenStreetMap
tiles with visible attribution; mapping failures leave the data panels usable. Air quality uses EPA's
[public reporting-area observation file](https://files.airnowtech.org/airnow/today/reportingarea.dat),
labeled preliminary and credited to the reporting agency, in the official AQI colors, with observation time,
reporting-area distance and freshness checks. U.S. Grid Strain opens immediately
on embedded EIA measurements and checks a same-origin public data file for updates. GitHub Actions
checks EIA's keyless downloads every six hours; an open, visible dashboard checks the published file
every 15 minutes. Neither visitors nor the scheduled job need an EIA key. These are **delayed public
reports**, with measurement dates shown, rather than a real-time operational feed. Food Desert Oases
uses keyless USDA ArcGIS services, OpenStreetMap Nominatim and Overpass queries, and a dated copy of USDA's farmers market directory kept in this repository; each list shows its own
source data date, and a failed source is shown as unavailable, never as zero.
Free Public Bathroom Finder uses the keyless Refuge Restrooms API and OpenStreetMap Nominatim and Overpass queries; each result shows its source and data date, and a failed source is shown as unavailable, never as zero.

## How they work

Most consoles fetch public APIs **client-side**, directly from your browser. Grid EIA files, Coastal
context, NHS Scotland reports and Resilience FRED series are also processed by scheduled GitHub
Actions jobs and published with the site, avoiding browser CORS and provider-key requirements. Running on a real
`https://` origin (GitHub Pages) is usually *more* reliable than opening the file locally, because some
public APIs reject `file://` requests. A few feeds are rate-limited or CORS-restricted and degrade
gracefully (the console falls back to an embedded snapshot or shows a clear message).

## Caveats

- **Coincident, not predictive.** A high fragility / strain reading means "large or tightly coupled
  *today*," not a forecast. It can persist for a long time with nothing happening, or drop with no warning.
- **No autopilot.** These flag and rank; a human makes the decision.
- **Public data only.** Where real operational data is internal (VA strain, etc.), the console ships with
  demo data and documents exactly what to wire in.

## License

[MIT](LICENSE) for the dashboard code. Underlying data belongs to its respective public providers and is
subject to their terms.

## Catalog checks

Run `python3 scripts/check_catalog.py` (Python 3.12+ and Node.js required). It checks that
all console entrypoints appear in both the landing page and README, that their counts agree,
and that every inline JavaScript program parses. It does not verify external feeds or establish
medical, legal, financial, or predictive validity. GitHub Actions runs these checks on changes.

Run `python3 -m unittest discover -s tests -v` for source/credential regressions and snapshot checks.
For browser checks, run `npm ci`, `npx playwright install --only-shell chromium`, then `npm test`.
These exercise keyless startup, public-data fixtures, all 36 response plans and unavailable map/feed states. External requests
are intercepted; automated tests do not download OpenStreetMap tiles. Normal interactive maps follow
the [OSM tile policy](https://operations.osmfoundation.org/policies/tiles/).

When Google Chrome is already installed, use `CHROME_CHANNEL=chrome npm test` instead of installing
the bundled Chromium. Run `python3 scripts/embed_response_plans.py --check` to verify that the
single-file consoles contain the current shared checklist and domain adapters. After editing those
maintainer sources, regenerate with `python3 scripts/embed_response_plans.py` before testing/publishing.

The World Bank and CDC public-data helpers are also embedded into the single-file pages. Run
`python3 scripts/embed_worldbank_runtime.py --check` and
`python3 scripts/embed_health_runtime.py --check` to check their maintained sources; omit `--check`
after editing a helper to regenerate its pages. Browser checks include dated/partial source data,
automatic refresh, source failures and location-selection races.

Pages publication runs only after **both** catalog/Python checks and the complete browser suite pass.
The dependent deploy job packages the exact tested commit, rejects a superseded main revision, and
publishes a `build-info.json` commit marker. Scheduled source publishers explicitly dispatch this same
workflow using the built-in token, then verify both the marker and their exact public JSON payloads.
A failed validation leaves the previous site published; a later unchanged refresh can retry deployment.

## Automatic EIA grid updates

The [grid update workflow](https://github.com/patrickiben/public-data-consoles/actions/workflows/update-grid.yml)
checks the official keyless EIA-930 downloads at **04:17, 10:17, 16:17 and 22:17 UTC**. GitHub schedules
are best effort and can run late. A maintainer can also choose **Run workflow** there. No EIA key,
personal access token or additional repository secret is needed.

The refresh discovers published balance and interchange files from EIA's manifest, including prior
reporting periods when needed. It validates schemas, coverage and timestamps, runs the catalog,
Python and browser checks, and commits only changed grid data. It explicitly requests and verifies a
gated validation/deployment workflow because commits made with GitHub's built-in token do not start push workflows themselves.
An unchanged run still checks deployment so a previous publishing failure can recover.

The same validated payload is embedded in the HTML and published at
[`consoles/us-grid-strain/data/latest.json`](consoles/us-grid-strain/data/latest.json).
The dashboard checks this file at startup, with **Check public updates**, every 15 minutes while visible and when
returning to the page. Failed, invalid or older responses leave the last good measurements on screen.
Local `file://` views use the embedded data. An optional personal EIA connection remains available.

The displayed measurement dates are separate from capture and update-check times. EIA publishes
different measurements at different speeds; its [publication notes](https://www.eia.gov/electricity/930-content/about.html)
explain the generation and bilateral-interchange delays. Checking every six hours does not guarantee
new source data on each run. The page warns about aging measurements or an old published capture.

For a local refresh, run `python3 scripts/refresh_grid_snapshot.py --automated`. It records source URLs,
response modification dates, SHA-256 hashes and the actual capture time. Only raw reported values are
used; forecasts are aligned with each authority's latest actual-demand hour, and missing values remain
missing. Source files with regressing or unexpectedly incomplete coverage stop the refresh and preserve
the packaged measurements.

To replay a saved capture, put `balance.csv`, `interchange.csv` and their optional `.headers` files
in one folder and pass `--files /path/to/capture --period 2026_Jul_Dec --captured-at ISO_TIMESTAMP`.
Use the original retrieval timestamp only for an archived replay. Review the data diff, run the catalog,
unit and browser checks above, and inspect the page before publishing.

## Automatic Coastal impact inputs

[Coastal projected impacts](https://patrickiben.github.io/public-data-consoles/consoles/coastal-water-resilience/#impact)
open in automatic public-data mode; no example button, account or provider key is needed. The page
reselects the highest remaining valid NOAA OFS sample within 48 hours and screens the actual published
station terrain at the converted gauge datum. A selected scenario level can also use the public inputs.
The displayed forecast-sample span is a reference time window, never an assumed outage duration.

For screened locations, the page selects distinct official station basin IDs, unions their Census block
IDs and sums each population once. The source is the **2020 Census**, assigned using block internal
points inside the City's published basin geometry. This is a geographic footprint estimate, not a
customer roster, a count of flooded residents or a service-loss prediction. Source labels are retained
when station points and their published basin polygons disagree; no nearest-basin substitution is made.

FDEP's annual reuse inventory supplies the three named facilities' **actual average annual wastewater
throughput**, kept separate from permitted capacity and from distributed reclaimed-water volume. An
equivalent volume over the real forecast-sample span is whole-facility reference arithmetic; no flow is
allocated to screened stations or Census populations. Measurement periods, formulas and source links
are shown. Repair costs, downtime and funding shares remain optional local inputs where public data
cannot establish them.

The [coastal source workflow](https://github.com/patrickiben/public-data-consoles/actions/workflows/update-coastal.yml)
reacquires the official station register, county zone intersections and basin/Census services, and
discovers the latest published FDEP annual workbook **weekly**, using GitHub's built-in token and no
additional secret. Unchanged coordinates retain their independently verified terrain samples and
original acquisition/retrieval dates; new or moved points require a successful USGS/datum check.
Source count/ID/aggregate controls,
geometry coverage, workbook schema and all automated checks must pass before both portable JSON files
and offline HTML are committed together and Pages is explicitly verified. A fingerprint binds the
geographic context to the exact station inventory; a page with an older inventory asks for a reload
instead of mixing editions. Source failure preserves the last good
publication. A visible page checks the same-origin context at startup, every six hours and on return
to the foreground; malformed, incomplete or older updates retain its last good context. Local files use
the embedded reference data. A new retrieval does not change the displayed Census or flow reference year.

Maintainers can run `python3 scripts/refresh_coastal_impact.py` to reacquire the public inputs and
`python3 scripts/refresh_coastal_impact.py --check` for the offline publication guard. The portable
payloads are [public-stations.json](consoles/coastal-water-resilience/data/public-stations.json) and
[impact-context.json](consoles/coastal-water-resilience/data/impact-context.json). Use `--refresh-terrain`
for a deliberate full USGS resampling; ordinary refreshes preserve unchanged valid samples. Collectors
use Python's standard library; no spreadsheet or GIS package is required on the runner.

## St. Petersburg station priorities

The [operator guide](https://patrickiben.github.io/public-data-consoles/consoles/coastal-water-resilience/St_Pete_Operator_Wiki.html) explains the controls and limits for each view.

In [Station priorities](https://patrickiben.github.io/public-data-consoles/consoles/coastal-water-resilience/index.html#priorities), choose a forecast
peak or a total water level in feet above mean lower low water (MLLW). For a first comparison,
choose City-owned, 6 ft and ±0.45 ft. The three counts use the published ground heights.
Choose a station name to see its public record. The scope and central level follow you into
Projected impact and Response plan. A missing forecast leaves the comparison unavailable until
you choose a scenario.

**Terrain and ordering.** For each station, subtract the water plane from the ground elevation.
The plane is the total gauge level minus 1.48 ft, using the [St. Petersburg gauge datums](https://tidesandcurrents.noaa.gov/datums.html?id=8726520).
A margin at or below zero puts the station on the screened list. A positive margin up to and
including 1 ft puts it on watch. The console compares decimal readings in integer millionths of
a foot when representable. A lower margin ranks earlier, with station ID deciding ties.
Rank extremes put that station and its peers at opposite ends of their respective height ranges.
The ±0.20 ft height scenario uses the stated nonvegetated accuracy from the 2018–19 survey
period. The acquisition date is a proxy for survey membership. No site-specific error limit is
known. Heights without a comparable statistic stay fixed, which can narrow the displayed range.

**What to check first.** Low, chosen and high water each give a set of attainable station lists.
At each water level the program varies eligible heights independently down, unchanged or up.
It counts distinct joint classifications by taking products of per-station choices and
subtracting overlaps between water levels using inclusion-exclusion. It repeats that count
with each possible answer fixed. Checks that can change screened membership take precedence,
then changes in watch membership, then the smallest worst-case number of lists left. Water
wins exact ties, followed by terrain rank. The counts give no probability to any outcome.

**Geography and assignments.** Each side's distance summary integrates the share with an
opposite-group station within a radius, uniformly over 0.5 to 5 km. The pooled value weights by
group size. Entering a resource type creates one hypothetical need of that type per centrally
screened site. For each type, flow optimization first minimizes gaps at consistently screened
sites, then total gaps. Among those solutions it finds both distance extremes using straight-line
distances rounded to 0.0001 km. Exclusions remove edges. The limit per type is 130 nodes including
two endpoints and 4,096 eligible depot–station edges. Confirm actual needs, roads and routes
separately. Depot data and solutions stay out of downloads.

**Historical comparison.** The [retained peak pairs](consoles/coastal-water-resilience/data/peak-pairs.json)
contain UTC start day as YYYYMMDD, adjusted TBOFS model peak and observed NOAA 8726520 peak,
both in feet MLLW. The hourly observation window starts one hour after the model window.
Runs overlap. Use these data for sensitivity analysis only. The app displays the measured share
inside the selected band separately from the unrounded 90th percentile.

Maintain the four calculation modules in `public-data-runtime/coastal-*.js`. Run
`python3 scripts/embed_coastal_runtime.py` after changes and add `--check` to verify the page.
To regenerate the fixed 2015–2026 comparison, `node scripts/coastal_peak_pairs.mjs /absolute/archive /absolute/new.json`
requires the separately retained manifest, CO-OPS hourly height JSON under `raw/`, TBOFS
`step7/run_list.json` and dated station extracts under `step7/raw/`. The script verifies the
pinned edition and refuses an existing output. A different edition requires review of inputs,
checksums, dates, scenario settings and tests. The weekly register refresh leaves this archive fixed.
Run `node --test --test-concurrency=1 tests/coastal-*.mjs` after installing the locked dependencies
and Playwright Chromium. Run `python3 -m unittest discover -s tests -p 'test_coastal*.py'` for source checks.

## Automatic NHS Scotland reports

[NHS Scotland](https://patrickiben.github.io/public-data-consoles/consoles/nhs-scotland-strain/)
populates A&E, all-specialty board occupancy and delayed-discharge reports automatically. Its
[workflow](https://github.com/patrickiben/public-data-consoles/actions/workflows/update-nhs.yml)
checks the official PHS downloads every **Tuesday at 13:43 UTC**. Complete CSV record counts are
checked against CKAN; exact category selections avoid overlapping attendance, specialty and age/reason
aggregates. Thirty ED weeks, territorial-board coverage, source identities and counts must validate
before the embedded page and portable JSON are published.

The page checks updates on opening, every six visible hours, on return when due and by button. It
retains last-good reports on incomplete, regressed or unavailable updates and preserves scenario
selection. Weekly A&E, quarterly beds and monthly delays keep separate periods. The 95% line is a
planning reference for the Type-1 subset, not an assessment of the full A&E access standard. The
composite score and what-if adjustments remain interpretive; no mortality or live-bed estimate is inferred.

Run `python3 scripts/refresh_nhs.py` to collect and `python3 scripts/refresh_nhs.py --check` to verify
portable/embedded agreement. [Source definitions and operator guide](https://patrickiben.github.io/public-data-consoles/consoles/nhs-scotland-strain/wiki.html).

## Automatic public indicators across the other consoles

The 12 World Bank dashboards now request through the current calendar year and select the latest
nonmissing observation for each country/indicator. Complete pagination, source identity, finite values
and individual reporting years are checked before updates; a new download does not make an annual
estimate a current incident. Open pages check again every six visible hours. USAID's economic-dependency
panel uses the same public-data checks while preserving its separate dated funding and health scenarios.
Older source editions are rejected, and missing/older country observations retain labeled last-good values.

Respiratory surveillance refreshes ED, RESP-NET and wastewater sources independently, so one unavailable
feed cannot freeze the others. Wastewater summaries are unweighted derived means of site categories,
not an official national WVAL. Overdose downloads use bounded pagination and retain individual
jurisdiction/category periods; missing or regressed records keep labeled last-good values. Both consoles
check on opening, by button and every six visible hours.

Prescription searches select the latest weekly NADAC release before matching records, and show NDC,
unit and individual effective dates. Acquisition costs are not retail quotes. Broad FDA name-query
results do not establish product-level equivalence or substitution; an exact professional product
check remains necessary. Annual dataset discovery refreshes automatically, while a drug search is
still required because medication selection is a personal input.

River plans now use NOAA's local stage thresholds and published impact statements where supplied,
with observation/forecast basis and times. Earthquake plans include official USGS PAGER modeled
population exposure. Those products do not establish actual outages, losses or casualties. The
[update guide](https://patrickiben.github.io/public-data-consoles/data-updates.html) covers all 36 consoles,
including public-reference and synthetic modules that cannot obtain real operational or personal inputs.

## Automatic macro updates and manual FRED replay

Market Stress Telemetry checks all 19 official FRED CSVs daily at **23:43 UTC** through
[its scheduled workflow](https://github.com/patrickiben/public-data-consoles/actions/workflows/update-fred.yml).
The browser checks the public macro package at startup, hourly while visible, on foreground return and
through its update button. Complete validated updates recompute existing macro-dependent panels; failures
preserve last-good data. Measurement periods remain separate from retrieval time. Equity/crypto/FX feeds
and the dated CAPE/model reference are separate. Run `python3 scripts/refresh_fred.py --automated`
for a bounded keyless source refresh.

The macro data has a portable
[snapshot and source manifest](consoles/resilience-telemetry/data/fred_snapshot.json),
including official URLs, actual retrieval date and SHA-256 of each input CSV. Market prices and
CAPE are separate snapshots. To update FRED, download all 19 official CSVs named by
`python3 scripts/refresh_fred.py --list-series` from
`https://fred.stlouisfed.org/graph/fredgraph.csv?id=SERIES` into one folder as `SERIES.csv`, then run:

```bash
python3 scripts/refresh_fred.py --csv-dir /path/to/fred-csv --retrieved YYYY-MM-DD
python3 scripts/refresh_fred.py --check
python3 scripts/check_catalog.py
python3 -m unittest discover -s tests -v
```

Use the date the CSVs were actually retrieved. Manual replay is offline and validates every file before
writing, preserves pinned starts and the four daily series' every-fifth-observation stride, retains
older ICE spread history when the source window is truncated, and keeps claims in thousands.
Missing files, invalid numbers, shifted sampling, stale tails and interior deletions stop the refresh
without changing packaged outputs. Review the diff and browser rendering before publishing; the
script updates the FRED data/vintage labels and portable provenance, never market data or algorithms.


### Additional public-data dimensions

The [response-plan field guide](https://patrickiben.github.io/public-data-consoles/response-plans/guide.html) documents the new supported
calculations: population/land-area comparisons, NHS residence-to-treatment stays,
river observation histories, grid demand windows, PAGER country exposure, market
return-density comparisons and matched-period CDC scale checks. Missing or incomplete
comparisons remain unknown; none supplies a causal effect or an operational clearance.

Coastal now opens on its **real public station map** and defaults its checklist to
City-owned public terrain. The station and layer maps include a generalized local
basemap derived from [U.S. Census Bureau 2025 TIGER/Line files](https://www2.census.gov/geo/tiger/TIGER2025/).
Select Streets online to switch on OpenStreetMap tiles. The shaded water and road lines
are for orientation only. They have no effect on calculated station results.

To reproduce the basemap, obtain the seven pinned ZIP files in
[scripts/coastal_basemap.py](scripts/coastal_basemap.py) from the STATE, AREAWATER
and ROADS directories. Run the script with the archive directory and a fresh output
filename. It subtracts water polygons from Florida, simplifies the coast, and draws
roads in the Tampa Bay area, with local streets around St. Petersburg. The stored
paths use relative Web Mercator coordinates. Compile the lossless SVG filter with
`rustc --edition=2021 -O scripts/pack_coastal_basemap.rs -o pack_map` and run
`./pack_map < fresh.json > packed.json` on the new file. It verifies that removing
spaces before negative numbers preserves every coordinate. Compare the result with
`consoles/coastal-water-resilience/data/basemap-land.json` and its inline copy in the
console. The browser tests cover both as well as land and water control points.
Map points are official published locations; no real pipe connections are inferred.

Real station review links connect the map, impact screen and ten-parameter plan. Each future NOAA
sample shows the count of terrain-screened public stations; this is not a prediction of flooding or
outage duration. Public and operator checklists retain all ten questions, with explicit verification
actions when required evidence is unavailable. Public population comparisons use deduplicated Census
blocks in source-labeled basins, never an inferred customer-to-station or station-to-plant allocation.
