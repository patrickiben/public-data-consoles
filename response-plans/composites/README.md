# How to read the experimental composites

[Open the 36 consoles](https://patrickiben.github.io/public-data-consoles/) · [Find a calculation below](#what-each-console-measures) · [Check the implementation](#reproduce-the-calculation)

Start with the name and date beside the number. A high value can mean widespread strain, better access, or simply a more complete directory. **Compare readings only within the same measure, population, period and reference group.** A score of 80 carries no universal warning level, probability or recommendation. Follow official guidance and consult the underlying sources.

**Read the direction in words.** For exposure, strain, burden and other adverse measures, the arc deepens from ochre to red as the score increases. There are no alert thresholds. Blue describes listed access or a price advantage. Violet marks population structure or the completeness of documentation and contact options. Green measures questionnaire progress. An empty gray dial with **No score** is distinct from a measured **0.0**. Neither state establishes safety.

Use the controls next to the reading to change its inputs. Some open the search, scenario or source panel. A fixed reference stays put when you filter unrelated records. On Coastal, change the water level or planning stations. Two water levels can reach the same stations and give exactly the same result. The site and basin counts show why.

For earthquakes, read the two modeled probabilities separately. The dial averages them on a 0–100 scale. Even a reading of 100 cannot confirm actual losses or assign an alert. The [USGS PAGER alert](https://earthquake.usgs.gov/data/pager/background.php) has its own definitions and remains in the earthquake details.

Open **Breakdown** with a click, Enter or Space. Each row shows the original value, its scale or reference group, its weight, and the points it contributes. **Without this measure** answers a practical question. Would the conclusion depend on one ingredient? It removes that row and divides the remaining points by the remaining weight, keeping the other weights in proportion. A large change calls for a closer look at that input. Rounding happens at display time.

**No score** means the page lacks a required selection, comparable observations, or the local calculation engine. The message explains the next step. A missing observation never earns zero by default. A score may use a dated snapshot, even on a page that also loads live reports. Check the stated period each time. The existing charts, response plans, data and advisories keep their own meanings.

## From observations to points

- A bounded measure earns `100 × (value − low) / (high − low)`. If a lower value indicates more of the named quantity, subtract the result from 100. Source rules such as the NHS scales may cap an input first.
- A comparison uses the share of **other** observations below the chosen value, counting equal values by half. With 2, 4, 4 and 9, either 4 earns 50 points. The selected record must belong to the group. Each ranked input needs at least three observations in total and some variation.
- Each score is the sum of points times each fractional weight. Equal weights give the listed dimensions equal influence by default. This is a design choice. It makes no assumption that the dimensions are independent, equally consequential, or predictive. Coastal shares weight across two related station measures. NHS and VA retain their existing index definitions.
- The omission calculation holds the reference set fixed. Dropping one row can leave its influence in another correlated row. No omission result supplies an error bar or establishes cause.

## What comes from the spatial CRT work

The [spatial cluster randomized trial study](https://github.com/patrickiben/crt-design-demo#what-changed-in-the-december-2026-rework) examined what happens when several design criteria share information or depend on a chosen geographic scale. The [design console](https://patrickiben.github.io/crt-design-demo/) illustrates the earlier engine. The [reworked lab](https://patrickiben.github.io/crt-design-demo/education/CRT_HSORM_Interactive_Lab.html) and [methods supplement, sections 2–3](https://github.com/patrickiben/crt-design-demo/blob/main/online_resources/ESM_2.tex) explain the study and the limitations of its composite. These pages adapt three ideas.

1. **Examine a range of distances.** Coastal compares a scenario or NOAA peak with station terrain in a common vertical datum. The score gives 50% to the share of distinct basin IDs touched, 25% to the share of screened stations and 25% to spatial reach. Each screened station counts fully toward reach. For an above-plane station at distance `d` km from its nearest screened neighbor, the contribution is `(5 − d) / 4.5` bounded to [0, 1]. This integrates proximity over radii from 0.5 to 5 km. Divide by the full station count. With no stations screened, reach is zero. With all screened, it is one. This calculation requires complete geometry and terrain. Straight-line distance cannot show hydraulic connections, service disruption or actual flooding.
2. **Challenge the weights.** Where all columns share the same observations, **Try weights based on variation and correlation** compares the default to an alternative. Orient each column in the score direction and map its observed range to [0, 1]. For column j, CRITIC gives `Cⱼ = SDⱼ × Σₖ(1 − rⱼₖ)` using signed Pearson correlations. With p equal to each scaled observation divided by its column sum, entropy gives `Dⱼ = 1 + Σ p log(p) / log(n)` with zero terms omitted. Normalize the cube roots of `Cⱼ × Dⱼ` to sum to one. The study’s third factor was constant across columns, so it cancels. The cube root retains its original exponent. The comparison is unavailable for degenerate inputs or incompatible reference groups. It applies these weights to the same rank points and never imports trial-specific weights.
3. **Check sensitivity one component at a time.** The study examined how removing a criterion changed rankings. Here every scored breakdown shows how removing a criterion changes the selected reading. A changed value indicates sensitivity. Agreement between formulas cannot independently validate a health, financial or safety outcome.

**Market example.** A third of the weight goes to the fraction of the 48 non-crypto markets at or above 60 on their existing fragility scale. Another third ranks the variance absorbed by the leading components against 252-session windows sampled every 21 sessions plus the current window. The last third ranks the most recent squared multivariate distance against the same 252 returns used to estimate covariance. The comparison groups differ, so fitting a correlation across those groups would be misleading. Both windows must end on the same day, bounded by the replay date. The 51-market network can have an earlier common date. The observed score is withheld during simulations.

## What each console measures

The console link opens the application. **Inputs** opens the exact selection, unit, date and exclusion rules. All 12 World Bank comparisons initially use the latest period with complete inputs for the selected country and at least two other countries in the dashboard sample. By default, changing a chart year alone leaves that comparison fixed. Choose **Chart year** next to the score to follow the slider instead. Missing observations then withhold the score for that year. Road Safety uses the selected year and the two preceding years. The countries included can vary by period and measure.

| Console | What raises the reading | Calculation |
| --- | --- | --- |
| [Market Stress Telemetry](https://patrickiben.github.io/public-data-consoles/consoles/resilience-telemetry/) | More widespread fragility, greater shared movement and more unusual returns. See the historical example above. | [Inputs](inputs/resilience-telemetry.js) |
| [Coastal Water Resilience](https://patrickiben.github.io/public-data-consoles/consoles/coastal-water-resilience/) | More screened terrain, more basins touched and greater reach across the chosen station group. A scenario can run without a forecast. | [Inputs](inputs/coastal-water-resilience.js) |
| [Earthquake Consequence](https://patrickiben.github.io/public-data-consoles/consoles/quake-consequence/) | More modeled probability above the lowest fatality and economic loss bands in USGS PAGER. The average cannot give their joint probability. | [Inputs](inputs/quake-consequence.js) |
| [River Flood Propagation](https://patrickiben.github.io/public-data-consoles/consoles/river-flood-propagation/) | A higher observed category at the selected gauge and more other reporting gauges at minor flood stage or above. No travel time is inferred. | [Inputs](inputs/river-flood-propagation.js) |
| [River Flood Network](https://patrickiben.github.io/public-data-consoles/consoles/river-flood-network/) | A higher observed category at the selected gauge and more other reporting gauges at action stage or above. Both river scores use equal category steps from 0 to 4. | [Inputs](inputs/river-flood-network.js) |
| [Hazards Near You](https://patrickiben.github.io/public-data-consoles/consoles/us-local-hazards/) | More flags across active weather alerts, AQI above 100 and recent nearby fire reports. Coverage areas differ. A single event can trigger multiple flags. | [Inputs](inputs/us-local-hazards.js) |
| [Community Resilience](https://patrickiben.github.io/public-data-consoles/consoles/community-resilience/) | More hazard types with positive annual loss among known entries, greater social vulnerability and lower community resilience. FEMA county tiers use five equally spaced levels. | [Inputs](inputs/community-resilience.js) |
| [U.S. Grid Strain](https://patrickiben.github.io/public-data-consoles/consoles/us-grid-strain/) | Higher demand relative to recent peak, import share and signed forecast difference among non-aggregate authorities reporting the same hour. | [Inputs](inputs/us-grid-strain.js) |
| [Global Outbreak & Emerging-Threat Tracker](https://patrickiben.github.io/public-data-consoles/consoles/global-outbreak-tracker/) | Larger cumulative mpox case and death counts in the listed OWID countries on a common date. Refreshing WHO data leaves the selected source unchanged. The WHO case-only view cannot support a paired reading. | [Inputs](inputs/global-outbreak-tracker.js) |
| [NHS Scotland, Hospital Strain](https://patrickiben.github.io/public-data-consoles/consoles/nhs-scotland-strain/) | Four-hour shortfall (40%), waits over 12 hours (20%), bed occupancy (15%) and delayed discharge (25%). Waits overlap. Reports cover different periods and scenarios are labeled. | [Inputs](inputs/nhs-scotland-strain.js) |
| [USAID Withdrawal, Consequence](https://patrickiben.github.io/public-data-consoles/consoles/usaid-consequence/) | More listed countries with falling obligations and a greater relative decline in the combined amount from FY2024 to FY2025. | [Inputs](inputs/usaid-consequence.js) |
| [VA Medical Center, Strain](https://patrickiben.github.io/public-data-consoles/consoles/va-strain/) | More strain among the four highest-scoring simulated units. The first carries 55%, the next three 15% each. Training example only. | [Inputs](inputs/va-strain.js) |
| [U.S. Overdose Surveillance](https://patrickiben.github.io/public-data-consoles/consoles/us-overdose-surveillance/) | A higher death count rank and a larger share involving synthetic opioids over the same 12 months. Jurisdiction sizes differ. | [Inputs](inputs/us-overdose-surveillance.js) |
| [U.S. Respiratory Virus Surveillance](https://patrickiben.github.io/public-data-consoles/consoles/us-respiratory-surveillance/) | Higher mean wastewater activity categories for SARS-CoV-2, influenza A and RSV in one week. Reporting sites can vary by virus. | [Inputs](inputs/us-respiratory-surveillance.js) |
| [Global Health Atlas](https://patrickiben.github.io/public-data-consoles/consoles/global-health-atlas/) | Higher under-five mortality and lower third-dose DTP coverage. | [Inputs](inputs/global-health-atlas.js) |
| [Global Cancer Burden](https://patrickiben.github.io/public-data-consoles/consoles/global-cancer/) | More new diagnoses and deaths worldwide among cancer sites present in both 2022 lists. These annual counts cannot establish survival. | [Inputs](inputs/global-cancer.js) |
| [HIV, TB & Malaria](https://patrickiben.github.io/public-data-consoles/consoles/global-hiv-tb-malaria/) | Higher HIV prevalence, TB incidence and malaria incidence. Ranks preserve each indicator’s population denominator. | [Inputs](inputs/global-hiv-tb-malaria.js) |
| [Global NCD Burden & Risk Factors](https://patrickiben.github.io/public-data-consoles/consoles/global-ncd-burden/) | Higher premature mortality risk from four chronic diseases and more smoking. | [Inputs](inputs/global-ncd-burden.js) |
| [Global Mental Health & Suicide](https://patrickiben.github.io/public-data-consoles/consoles/global-mental-health/) | Higher male and female suicide mortality rates, with equal default influence for each group. | [Inputs](inputs/global-mental-health.js) |
| [Global Nutrition & Food Security](https://patrickiben.github.io/public-data-consoles/consoles/global-nutrition/) | Greater population undernourishment and a higher share of underweight children. | [Inputs](inputs/global-nutrition.js) |
| [Global Immunization & Vaccine Coverage](https://patrickiben.github.io/public-data-consoles/consoles/global-immunization/) | Lower DTP third-dose and measles first-dose coverage. | [Inputs](inputs/global-immunization.js) |
| [Maternal, Newborn & Child Health](https://patrickiben.github.io/public-data-consoles/consoles/global-maternal-child-health/) | Higher maternal and neonatal mortality rates. | [Inputs](inputs/global-maternal-child-health.js) |
| [Neglected Tropical Diseases](https://patrickiben.github.io/public-data-consoles/consoles/global-ntds/) | Better **documentation** of count type, time basis and observation year in the visible chart labels. Filter the eight estimates to compare subsets. The underlying populations and units cannot support a single disease burden total. | [Inputs](inputs/global-ntds.js) |
| [Global Demographic Transition & Aging](https://patrickiben.github.io/public-data-consoles/consoles/global-demographic-transition/) | A larger share aged 65 or older and fewer births per woman. This describes population structure. | [Inputs](inputs/global-demographic-transition.js) |
| [Global Health Systems & Financing](https://patrickiben.github.io/public-data-consoles/consoles/global-health-systems/) | Less health spending per person and more reliance on direct household payments as a share of spending. | [Inputs](inputs/global-health-systems.js) |
| [Global Road Safety & Injury](https://patrickiben.github.io/public-data-consoles/consoles/global-road-safety/) | Higher road death rates across three consecutive years compared with the same countries each year. This measures persistence in one series. | [Inputs](inputs/global-road-safety.js) |
| [Air Pollution & Environmental Health](https://patrickiben.github.io/public-data-consoles/consoles/global-air-pollution/) | Higher fine particle exposure and greater mortality attributed to air pollution. These reflect related aspects of one burden. | [Inputs](inputs/global-air-pollution.js) |
| [Global WASH](https://patrickiben.github.io/public-data-consoles/consoles/global-wash/) | Less access to safely managed drinking water and sanitation. | [Inputs](inputs/global-wash.js) |
| [Antimicrobial Resistance](https://patrickiben.github.io/public-data-consoles/consoles/antimicrobial-resistance/) | A larger share of infections and deaths in the urgent tier across 11 U.S. threats with paired estimates. Historical CDC report. | [Inputs](inputs/antimicrobial-resistance.js) |
| [Prescription Savings Finder](https://patrickiben.github.io/public-data-consoles/consoles/prescription-savings/) | A larger nonnegative generic discount relative to the highlighted brand and a larger share of other matched pairs with a lower generic price. Acquisition benchmarks can differ from patient costs. | [Inputs](inputs/prescription-savings.js) |
| [Medical Cost Abroad](https://patrickiben.github.io/public-data-consoles/consoles/medical-cost-abroad/) | Higher procedure, airfare and nightly lodging estimates and a longer stay among destinations for the same procedure. | [Inputs](inputs/medical-cost-abroad.js) |
| [Medical Debt Assistant](https://patrickiben.github.io/public-data-consoles/consoles/medical-debt-assistant/) | More questions answered within each of three equally weighted topics. This measures progress only, including uncertain answers. | [Inputs](inputs/medical-debt-assistant.js) |
| [Free Clinic Finder](https://patrickiben.github.io/public-data-consoles/consoles/free-clinic-finder/) | A nearer center, more regular sites across the search, and more phone listings among selected sites. Confirm hours, services and fees directly. | [Inputs](inputs/free-clinic-finder.js) |
| [Human Trafficking, Get Help](https://patrickiben.github.io/public-data-consoles/consoles/human-trafficking/) | More directory entries listing phone, web and text or TTY options across five services. Immediate help comes first. Coverage cannot measure a person’s danger. | [Inputs](inputs/human-trafficking.js) |
| [Food Desert Oases](https://patrickiben.github.io/public-data-consoles/consoles/food-desert-oases/) | More USDA tract flags for low income, store distance and limited vehicle access. Distance tests can overlap. | [Inputs](inputs/food-desert-oases.js) |
| [Free Public Bathroom Finder](https://patrickiben.github.io/public-data-consoles/consoles/public-bathroom-finder/) | Shorter distance and higher shares marked free and wheelchair accessible, using each tag’s known records before filters. | [Inputs](inputs/public-bathroom-finder.js) |

## Reproduce the calculation

[score.rs](score.rs) implements scaling, weighting and omission checks. [display.js](display.js) reads the selected page through its input adapter, passes numeric rows to the embedded WebAssembly module, and renders the result. The composite uses the same source controls and runs locally. [Annual comparisons](annual.js) share a country and reporting-period selector. [The builder](embed.rs) assigns each console its own score direction and requires an explicit choice for each new console. If WebAssembly is unavailable the panel explains why it cannot calculate a score.

Run these checks from the repository root with stable Rust. Use the browser setup in the [catalog checks](../../README.md#catalog-checks) for the last line.

```sh
set -eu
src="$PWD/response-plans/composites"
out="$(mktemp -d)"
rustc --edition=2021 -D warnings -C overflow-checks=yes --test "$src/score.rs" -o "$out/score-tests"
"$out/score-tests"
rustc --edition=2021 -D warnings -C overflow-checks=yes "$src/embed.rs" -o "$out/embed"
"$out/embed" --check
node tests/composites-browser.mjs
```

To rebuild the engine, install the `wasm32-unknown-unknown` target and continue in the same shell. Different Rust toolchains can produce different bytes.

```sh
rustc "$src/score.rs" -O -C overflow-checks=yes -D warnings --edition=2021 \
  --crate-type=cdylib --target=wasm32-unknown-unknown -Cstrip=symbols \
  -Copt-level=s -Cpanic=abort -Clto=fat -Ccodegen-units=1 \
  --remap-path-prefix="$src=/scores" -o "$out/score.wasm"
base64 < "$out/score.wasm" | tr -d '\r\n' > "$out/engine.b64"
tr -d '\r\n' < "$src/engine.b64" | cmp - "$out/engine.b64"
```

After intentional changes, review the engine bytes, update `engine.b64` if needed, then use `"$out/embed" --write` to regenerate the consoles. Repeat the checks, including the repository test suite. The embedding check verifies synchronization. Testing the arithmetic and interpreting the inputs are separate tasks.
