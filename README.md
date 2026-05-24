# Outreach System

Controlled B2B outreach workflow with role-based messaging, approval gates, scheduling, and CRM-ready status tracking.

## Why I Built This

I built this to model a safer version of outbound automation. The goal was not to create a spam tool; it was to show how lead data can be normalized, segmented, drafted, reviewed, and tracked in a controlled workflow before any message is sent.

## The Problem

Outreach breaks down when contact data is messy, messages are generic, and sending happens without review. Sales teams also need status visibility: who was contacted, what was approved, who replied, and what should happen next. Automation is useful only if it preserves quality, timing, and compliance controls.

## Workflow Stages

1. Import lead list.
2. Normalize fields.
3. Classify contacts by role and company type.
4. Generate message sequence.
5. Require human approval.
6. Schedule sending window.
7. Track replies and status.
8. Update CRM or export status.

## Workflow Infographics

- [Workflow](docs/infographics/outreach-workflow.svg)
- [Safety controls](docs/infographics/outreach-safety-controls.svg)
- [Architecture](docs/infographics/outreach-architecture.svg)

## Architecture

- TypeScript / Node.js command workflow.
- CSV/XLSX import, normalization, deduplication, and validation modules.
- Microsoft Graph / Azure email modules are implemented for sending and reply checks.
- Salesforce-style import detection exists for lead data, but full Salesforce API sync is an integration target rather than a completed production integration.
- Message drafting is template-based in this public version; GPT/Claude drafting can be connected through the same approval workflow.

## What I Built

I designed the outreach workflow, mapped the safety controls, structured the contact normalization layer, and built a portfolio-safe implementation that demonstrates the operating model without exposing real contacts or campaigns.

My focus was:
- converting manual prospecting into a controlled workflow
- defining approval gates before external communication
- handling timezones and rate limits
- keeping CRM-ready status fields structured
- making dry-run behavior the safe default for public/demo use

## Safety Controls

- Dry-run mode is supported so the workflow can be tested without sending.
- No real contacts are included in the repository.
- Messages should be approved before sending.
- Rate limits reduce risky batch behavior.
- Timezone windows avoid sending outside business hours.
- Unsubscribe and compliance handling are represented as required implementation points for production use.

## Architecture Decision Notes

- I kept lead import separate from message generation so bad source data can be cleaned before it affects communication.
- I used templates and sequence steps to make outreach behavior reviewable instead of opaque.
- I kept Microsoft Graph credentials in environment variables because email access is a high-risk integration.
- I treat CRM sync as a post-approval action because status updates should reflect reviewed communication.

## Security & Data Privacy

This repository is a portfolio-safe version of the system. All real client data, API keys, tender documents, CRM exports, generated proposals, calendar outputs, outreach lists, logs, and operational results have been removed.

Any files shown in `/examples`, `/test-fixtures`, or `/schemas` are dummy samples created only to demonstrate workflow structure.

The system is designed around:
- environment variables for secrets
- human approval gates before external actions
- empty placeholder folders for generated outputs
- no real production data in the public repository
- separation between demo data and private operational data

## Current Status

This is a portfolio-safe version of the system. The public repository demonstrates import, normalization, scheduling, message preparation, and status-tracking structure. Private contact lists, campaigns, credentials, and reply data have been removed.

Status:
- Workflow architecture: documented
- Demo schemas: included
- Sensitive outputs: removed
- Real credentials: not included
- Production contact data: not included

## How to Run Locally

1. Copy `.env.example` to `.env`.
2. Run `npm install`.
3. Keep `DRY_RUN=true` while testing.
4. Use dummy contacts only.
5. Run the commands in `package.json` for import, intel, outreach, and status flows.

## Future Improvements

- Add a web approval queue.
- Add explicit unsubscribe/compliance templates.
- Add CRM sync adapters after approval.
