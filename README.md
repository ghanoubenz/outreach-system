# Outreach System

AI-assisted B2B outreach workflow for importing leads, segmenting contacts, drafting personalized messages, and tracking follow-ups with human approval.

## Problem

B2B outreach is repetitive, but unsafe automation can damage relationships if messages are inaccurate or sent without review. Teams also lose context when lead data, message drafts, and CRM updates are managed in separate places. A practical outreach system needs personalization, approval controls, and clear tracking.

## Solution

This repository shows a portfolio-safe outreach automation system. It imports approved lead data, segments contacts, drafts role-aware messages, schedules approved email sequences, and records follow-up state without exposing real contact or campaign data.

## Workflow Infographic

![Outreach workflow](docs/infographic.svg)

## System Architecture

- TypeScript command workflow for lead import, normalization, messaging, and status checks.
- Template-driven message generation by audience type.
- Email sending and reply-checking modules designed for Outlook/Azure-style integration.
- Deduplication, validation, rate limiting, and follow-up sequencing.

## Tools Used

Claude/GPT-style AI generation, Microsoft Outlook/Azure concepts, CRM/Salesforce-style workflow, TypeScript, approval gates, and structured templates.

## Key Features

- Lead source import and validation.
- Segmentation by role and company type.
- AI-assisted message drafting.
- Human approval before sending.
- Scheduled follow-up sequence logic.
- Reply tracking and CRM update workflow.

## Example Workflow

1. Import a safe dummy contact file.
2. Normalize and deduplicate leads.
3. Select a segment and message template.
4. Generate draft outreach.
5. Approve, schedule, track replies, and update CRM status.

## Business Impact

The system demonstrates how a sales team can turn manual prospecting into a repeatable workflow while keeping control over quality and compliance. It is built to improve speed, consistency, and follow-up discipline without exposing real email lists or client data.

## Security & Data Privacy

This repository is a portfolio-safe version of the system. All real client data, API keys, tender documents, CRM exports, generated proposals, calendar outputs, and operational results have been removed. Any files shown are empty placeholders or dummy samples created only to demonstrate the workflow structure.

## How to Run Locally

1. Copy `.env.example` to `.env` and add your own local credentials.
2. Run `npm install`.
3. Use only dummy contacts from `examples/contacts.sample.csv`.
4. Run the TypeScript commands defined in `package.json`.

## Future Improvements

- Add a lightweight dashboard for approval queues.
- Add CRM sync adapters.
- Add automated A/B test reporting using dummy-safe metrics.
