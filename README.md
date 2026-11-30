# Country Indicators Explorer

Compare GDP, purchasing power, price levels, human development, life expectancy, population, and GDP growth across economies and U.S. states. The world map includes searchable country rankings, indicator and year controls, and year playback.

- Search by place name or code. Use the arrow keys to browse results and Enter to add a place. Click a selected place to remove it.
- Pick exact years or use the 10-year, 25-year, and full-history shortcuts. The available years follow the selected indicator and geography.
- Toggle series below the chart, download a labeled PNG, or export the selected data as CSV. Hold Ctrl while scrolling to zoom on the year axis or use a pinch gesture.

## Run locally

From the repository root, start a static HTTP server.

```sh
python -m http.server 8000
```

Open [localhost:8000](http://localhost:8000). The charts load Chart.js from jsDelivr. The map loads [Natural Earth boundaries packaged as GeoJSON](https://github.com/datasets/geo-countries) the first time you open it. Rankings can still load if the boundary request fails.

## Data

| Coverage | Source and methodology |
| --- | --- |
| Country GDP, PPP, and population through 2025. Country life expectancy through 2024. | [World Development Indicators, November 2026](https://datatopics.worldbank.org/world-development-indicators/release-note/nov-2026.html). Bundled CSV exports dated November 11, 2026. Series include `NY.GDP.PCAP.CD`, `NY.GDP.PCAP.KD`, `NY.GDP.PCAP.PP.CD`, `NY.GDP.PCAP.PP.KD`, `SP.POP.TOTL`, and `SP.DYN.LE00.IN`. |
| HDI and its components, 1990–2023. | [UNDP 2025 Human Development Report time series](https://hdr.undp.org/data-center/documentation-and-downloads). |
| U.S. state and D.C. population and GDP through 2025. | [BEA Regional Data](https://apps.bea.gov/iTable/?acrdn=5&reqid=70&step=1). GDP per capita uses GDP from SASUMMARY divided by resident population from SAINC1. Constant-price state GDP uses chained 2017 dollars. The World Bank series uses constant 2015 dollars. Total GDP is calculated from GDP per capita and population. |
| U.S. state and D.C. purchasing-power estimates through 2024. | Current-price estimates divide nominal GDP per capita by the BEA all-items regional price parity relative to the national level. Constant-price estimates also apply the U.S. ratio of constant to current PPP GDP per capita from the World Bank. |
| U.S. state and D.C. life expectancy through 2023. | The historical series includes total-population observations from the CDC [2022 state life tables](https://www.cdc.gov/nchs/data/nvsr/nvsr74/nvsr74-12.pdf) and [2023 state life tables](https://www.cdc.gov/nchs/data/nvss/2023-us-state-life-tables-methodology.pdf). |

Coverage varies by place and indicator. The price level index divides current-dollar GDP per capita by current PPP GDP per capita. The chart reports annual GDP per capita growth and the map reports five-year growth.
