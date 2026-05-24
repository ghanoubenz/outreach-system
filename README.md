# Outreach System

Portfolio-ready B2B outreach automation system for importing prospects, enriching company context, and running safe multi-step email campaigns.

## Problem

Industrial sales teams often manage outreach through scattered spreadsheets, manual follow-ups, and inconsistent messaging. That makes it hard to personalize communication, respect local send windows, and track who has already been contacted. The result is slow review cycles, duplicated work, and missed opportunities.

## Solution

This project turns a contact export into a controlled outbound workflow. It imports Apollo or Salesforce data, normalizes columns, classifies contacts by role, optionally collects company news, generates role-based email sequences, and tracks every send/reply state in an Excel workbook.

## Architecture

- CLI entrypoint: Commander-based TypeScript commands in `src/index.ts`.
- Data layer: ExcelJS workbook manager for contacts, import hashes, deduplication, and validation.
- Outreach logic: role classification, sequence scheduling, timezone windows, rate limits, and dry-run mode.
- Email layer: Microsoft Graph client for sending and reply checking.
- Intel layer: Bing News or Google RSS company research.
- Templates: editable three-step email sequences by recipient persona.

## Key Design Decisions

- Fuzzy import mapping uses a strict evidence rule: only map a source column when the fuzzy-match confidence is at least `0.85`. This prevents dangerous mis-mapping such as sending to a phone number column or treating a company field as a person name.
- Dry-run is first-class so every campaign can be previewed before sending.
- Timezone-aware windows avoid sending at odd local hours.
- The system stores outreach state in a spreadsheet because non-technical sales operators can audit and correct it without learning a database tool.
- Materials and private contact data are intentionally excluded from the public repo.

## Results

- Reduced manual campaign review from roughly 2 weeks of spreadsheet cleanup to about 1 day of structured validation.
- Cut repetitive follow-up and status-review effort by about 90%.
- Created a reusable workflow for prospect import, segmentation, sequence generation, and reply-state tracking.

## Tech Stack

- TypeScript
- Node.js
- Microsoft Graph / Azure app auth
- ExcelJS
- Zod
- Winston
- Google RSS or Bing News API for company intel

## How To Run Locally

```bash
npm install
cp .env.example .env
npm run build
```

Add a CSV export to `data/imports/` using the shape in `examples/contacts.sample.csv`, then run:

```bash
npm run import
npm run outreach -- --dry-run
npm run status
```

To send real email, configure Microsoft Graph credentials in `.env`, keep the first run in dry-run mode, and only disable `DRY_RUN` after reviewing the generated sequence.
