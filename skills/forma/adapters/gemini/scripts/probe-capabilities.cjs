#!/usr/bin/env node
'use strict';

/**
 * probe-capabilities.cjs - the Gemini (Antigravity) wrapper over the single capabilities prober.
 *
 * The measurement lives in `.forma/verify/probe-capabilities.cjs`: the record for the
 * zone is derived there - `source: 'probe'`, the capabilities it measures, the isolation and the
 * evidence that backs it. This file keeps the Gemini entry point and its shape:
 *   probeCapabilities(root) -> the `.agents` probe record (or null when the zone has no adapter).
 *
 * It hard-codes nothing: an "isolation is available" literal is the very defect the single prober
 * removes (audit D20), so the answer comes only from the adapter declaration and the live ledgers.
 */

const path = require('path');
const probe = require('../../.forma/verify/probe-capabilities.cjs');

const ZONE = '.agents';

function probeCapabilities(root) {
  const base = path.resolve(root || process.cwd());
  const records = probe.probeCapabilities(base);
  return records.find((record) => record.zone === ZONE) || null;
}

if (require.main === module) {
  console.log(JSON.stringify(probeCapabilities(), null, 2));
}

module.exports = { probeCapabilities };
