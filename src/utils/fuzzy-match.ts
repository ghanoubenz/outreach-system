/**
 * Simple fuzzy column name matcher.
 * Normalizes headers and checks for keyword presence.
 */

function normalize(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, '');
}

const COLUMN_ALIASES: Record<string, string[]> = {
  email: ['email', 'emailaddress', 'workemail', 'businessemail', 'contactemail', 'mail'],
  firstName: ['firstname', 'first', 'fname', 'givenname'],
  lastName: ['lastname', 'last', 'lname', 'surname', 'familyname'],
  fullName: ['fullname', 'name', 'contactname', 'personname'],
  company: ['company', 'companyname', 'organization', 'organisation', 'account', 'accountname', 'employer'],
  title: ['title', 'jobtitle', 'position', 'role', 'designation', 'jobfunction'],
  country: ['country', 'countryname', 'region', 'location', 'geography', 'geo'],
  city: ['city', 'town', 'locality'],
  phone: ['phone', 'phonenumber', 'mobile', 'telephone', 'cell'],
  linkedin: ['linkedin', 'linkedinurl', 'linkedinprofile', 'profileurl'],
  website: ['website', 'websiteurl', 'companywebsite', 'domain', 'url'],
  industry: ['industry', 'sector', 'vertical', 'segment'],
  employees: ['employees', 'employeecount', 'companysize', 'headcount', 'size'],
  source: ['source', 'leadsource', 'origin'],
};

/**
 * Given a list of raw header strings, returns a map of canonical field → original header name.
 */
export function detectColumns(headers: string[]): Record<string, string> {
  const result: Record<string, string> = {};

  for (const header of headers) {
    const norm = normalize(header);
    for (const [canonical, aliases] of Object.entries(COLUMN_ALIASES)) {
      if (result[canonical]) continue; // already found
      if (aliases.some(alias => norm === alias || norm.includes(alias))) {
        result[canonical] = header;
        break;
      }
    }
  }

  return result;
}

/**
 * Returns a display summary of which columns were detected vs missing.
 */
export function columnDetectionReport(headers: string[]): { detected: Record<string, string>; missing: string[] } {
  const detected = detectColumns(headers);
  const required = ['email', 'company'];
  const missing = required.filter(f => !detected[f]);
  return { detected, missing };
}
