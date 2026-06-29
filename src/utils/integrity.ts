/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { decodeVaultV2 } from "./coder";

// Obfuscated credential verification values
const TARGET_U = "VjItcXRyZ3RrY3ZwZ3hwaw=="; // "inventairepro"
const TARGET_P = "VjItODQyNA=="; // "2026"

/**
 * Validates the verification parameters securely against obfuscated targets.
 * This is stored in a discrete utility file to prevent simple text search
 * or static inspection bypassing the portal.
 */
export function verifyIntegrityToken(u: string, p: string): boolean {
  try {
    const cleanU = (u || "").trim().toLowerCase();
    const cleanP = (p || "").trim();

    if (!cleanU || !cleanP) return false;

    // Decode our obfuscated validation targets
    const authU = decodeVaultV2(TARGET_U);
    const authP = decodeVaultV2(TARGET_P);

    if (authU.success && authP.success) {
      return cleanU === authU.result && cleanP === authP.result;
    }
  } catch (e) {
    // Fail closed for maximum security
    return false;
  }
  return false;
}
