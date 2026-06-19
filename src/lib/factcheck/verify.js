/**
 * Deep investigative verify — sends claim text to Anthropic's API.
 * ONLY called from `irn facts verify "<claim>" --live`.
 * Never runs automatically. Requires ANTHROPIC_API_KEY env var.
 *
 * Trust boundary: this is the ONLY function in this package that goes off-device.
 * Everything else (check, list, log, audit) is local-only.
 */

export async function verifyClaimLive(claim) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error(
      'ANTHROPIC_API_KEY is not set.\n' +
      'Export it before running: export ANTHROPIC_API_KEY=sk-ant-...'
    );
  }

  const body = {
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 1024,
    system: [
      'You are a fact-checking assistant for IRN (Injustice Reform Network), a Baltimore-based abolitionist civil rights organization.',
      'Your job is to evaluate claims about criminal justice, reentry, housing, trans rights, and related policy areas.',
      'For each claim:',
      '1. State whether it is VERIFIED, FLAGGED (uncertain/unclear sourcing), or DISPUTED (contradicted by evidence).',
      '2. Cite the best available source.',
      '3. Note any important caveats (jurisdiction, date, population scope).',
      '4. If the claim cannot be verified without jurisdiction-specific data, say so explicitly.',
      'Be precise. Do not fill gaps with confident-sounding estimates. If you don\'t know, say so.',
    ].join('\n'),
    messages: [
      {
        role: 'user',
        content: `Please fact-check the following claim:\n\n"${claim}"`,
      },
    ],
  };

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Anthropic API error ${res.status}: ${text}`);
  }

  const data = await res.json();
  return data.content?.[0]?.text ?? '(no response)';
}
