# Cheap flight watch

[![Tests](https://github.com/jorgeboabaid/cheap-flight-watch/actions/workflows/test.yml/badge.svg)](https://github.com/jorgeboabaid/cheap-flight-watch/actions/workflows/test.yml)

A script that looks for cheap return flights over the next months and shows what is new or got cheaper since the last run. It reminds you of an old match after a week, or the number of days you choose.

I wrote it for trips between Europe and Brazil. Search sites kept showing tickets I would not buy: two separate bookings, or 50 minutes to clear immigration and catch the next flight. The script drops those.

## What it checks

- One ticket for the whole trip, with no change of airport.
- A stay between the minimum and maximum nights you set.
- Enough time at the first stop inside the destination country.
- A price limit that includes the cost of getting to each departure airport.

## Run it

You need Node 20.11 or later. There is nothing to install and no account to create.

```bash
node watch.mjs --dry-run
```

Edit `config.json` first. The values there are an example. A normal run, without `--dry-run`, saves what it showed in `state.json` so it does not repeat itself. I run mine twice a day from a scheduler.

Lines from a run on 23 December 2026, with the limit set to 800 euros and the booking links cut:

```
655 EUR (655 with transfer) | 2027-03-01 to 2027-03-18 | Iberia Airlines | LIS > MAD > GRU | no stop in the entry country
708 EUR (708 with transfer) | 2027-03-06 to 2027-03-23 | Air Europa | LIS > MAD > GRU | no stop in the entry country
```

`node --test` checks the rules for stops, dates and repeats without going online.

## Limits

Prices come from Kiwi.com's public MCP server. It blocks fast requests, so searches are spaced out and a full run takes a few minutes. Check the final price and the luggage rules on the booking page before you pay.

I built this with AI coding assistants.
