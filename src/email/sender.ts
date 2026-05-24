import * as fs from 'fs';
import fetch from 'node-fetch';
import { ConfidentialClientApplication } from '@azure/msal-node';
import { settings } from '../config/settings';
import { logger } from '../utils/logger';
import { EmailPayload } from './generator';

let _msalApp: ConfidentialClientApplication | null = null;
let _cachedToken: string | null = null;
let _tokenExpiry = 0;

function getMsalApp(): ConfidentialClientApplication {
  if (!_msalApp) {
    const { clientId, clientSecret, tenantId } = settings.azure;
    if (!clientId || !clientSecret || !tenantId) {
      throw new Error('Azure credentials not configured. Set AZURE_CLIENT_ID, AZURE_TENANT_ID, AZURE_CLIENT_SECRET in .env');
    }
    _msalApp = new ConfidentialClientApplication({
      auth: {
        clientId,
        authority: `https://login.microsoftonline.com/${tenantId}`,
        clientSecret,
      },
    });
  }
  return _msalApp;
}

export async function getAccessToken(): Promise<string> {
  if (_cachedToken && Date.now() < _tokenExpiry - 60_000) {
    return _cachedToken;
  }

  const app = getMsalApp();
  const result = await app.acquireTokenByClientCredential({
    scopes: ['https://graph.microsoft.com/.default'],
  });

  if (!result?.accessToken) {
    throw new Error('Failed to acquire access token from Azure AD');
  }

  _cachedToken = result.accessToken;
  _tokenExpiry = result.expiresOn ? result.expiresOn.getTime() : Date.now() + 3600_000;
  return _cachedToken;
}

export interface SendResult {
  messageId: string;
  success: boolean;
  error?: string;
}

export async function sendEmail(payload: EmailPayload): Promise<SendResult> {
  const senderEmail = settings.azure.senderEmail;
  if (!senderEmail) throw new Error('OUTLOOK_SENDER_EMAIL not set in .env');

  const token = await getAccessToken();

  // Build attachments array
  const graphAttachments = payload.attachments
    .filter(a => !a.useLink)
    .map(a => {
      const content = fs.readFileSync(a.filePath);
      return {
        '@odata.type': '#microsoft.graph.fileAttachment',
        name: a.fileName,
        contentType: getMimeType(a.fileName),
        contentBytes: content.toString('base64'),
      };
    });

  // If any PPT attachment should be a link, append it to the body
  let body = payload.body;
  const linkAttachments = payload.attachments.filter(a => a.useLink && a.linkUrl);
  if (linkAttachments.length > 0) {
    body += `\n\nPresentation: ${linkAttachments[0].linkUrl}`;
  }

  const message = {
    message: {
      subject: payload.subject,
      body: { contentType: 'Text', content: body },
      toRecipients: [{ emailAddress: { address: payload.to } }],
      attachments: graphAttachments,
    },
    saveToSentItems: true,
  };

  const url = `https://graph.microsoft.com/v1.0/users/${senderEmail}/sendMail`;
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(message),
  });

  if (response.status === 202 || response.status === 200) {
    logger.info(`Email sent to ${payload.to} step ${payload.step}`);
    return { messageId: '', success: true };
  }

  if (response.status === 429) {
    throw new Error('RATE_LIMITED');
  }

  const errorText = await response.text();
  throw new Error(`Graph API ${response.status}: ${errorText.substring(0, 200)}`);
}

function getMimeType(filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase();
  const types: Record<string, string> = {
    pdf: 'application/pdf',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  };
  return types[ext || ''] || 'application/octet-stream';
}

/** Verify auth works before starting a run */
export async function verifyAuth(): Promise<void> {
  await getAccessToken();
}
