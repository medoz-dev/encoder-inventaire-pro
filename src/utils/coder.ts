/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Encodes a binary string safely to Base64 (supporting UTF-8 characters).
 */
export function encodeBase64Utf8(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
}

/**
 * Decodes a Base64 string safely back to UTF-8.
 */
export function decodeBase64Utf8(base64Str: string): string {
  const binaryString = window.atob(base64Str);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/**
 * Helper to reverse a string in a Unicode-safe way (supporting surrogate pairs/accented characters).
 */
export function reverseUnicode(str: string): string {
  return Array.from(str).reverse().join("");
}

/**
 * Helper to shift Unicode code points of a string by an offset (+2 or -2).
 */
export function shiftUnicode(str: string, offset: number): string {
  return Array.from(str)
    .map(char => {
      const cp = char.codePointAt(0);
      if (cp === undefined) return char;
      return String.fromCodePoint(cp + offset);
    })
    .join("");
}

/**
 * ENCODER: Original -> Reverse -> Shift +2 -> Prepend "V2-" -> Base64 Encode
 */
export function encodeVaultV2(text: string): { success: boolean; result: string; error?: string } {
  try {
    if (!text) {
      return { success: false, result: "", error: "Le texte à encoder est vide." };
    }

    // 1. Inversion (Reverse)
    const reversed = reverseUnicode(text);

    // 2. Décalage Positif (Shift +2)
    const shifted = shiftUnicode(reversed, 2);

    // 3. Ajout du préfixe "V2-"
    const withPrefix = "V2-" + shifted;

    // 4. Base64 Final
    const result = encodeBase64Utf8(withPrefix);

    return { success: true, result };
  } catch (e: any) {
    return { success: false, result: "", error: e.message || "Erreur d'encodage." };
  }
}

/**
 * DECODER: Base64 Decode -> Verify & Strip 'V2-' -> Shift ASCII -2 -> Reverse
 */
export function decodeVaultV2(vaultCode: string): { success: boolean; result: string; error?: string } {
  try {
    let cleanCode = vaultCode.trim().replace(/\s+/g, ""); // Remove whitespaces/newlines for robust copying
    if (!cleanCode) {
      return { success: false, result: "", error: "Le code est vide." };
    }

    // 1. Base64 padding correction
    const missingPadding = cleanCode.length % 4;
    if (missingPadding) {
      cleanCode += "=".repeat(4 - missingPadding);
    }

    // 2. Base64 validation
    const base64Regex = /^[A-Za-z0-9+/=]+$/;
    if (!base64Regex.test(cleanCode)) {
      return { success: false, result: "", error: "Le format Base64 est invalide (caractères non autorisés)." };
    }

    // 3. Base64 Decode
    let decodedStr = "";
    try {
      decodedStr = decodeBase64Utf8(cleanCode);
    } catch {
      // Fallback for non-utf8
      decodedStr = window.atob(cleanCode);
    }

    // 4. Prefix verification
    if (!decodedStr.startsWith("V2-")) {
      return { success: false, result: "", error: "Code invalide : le préfixe 'V2-' est manquant." };
    }

    const content = decodedStr.slice(3); // Remove 'V2-'

    // 5. Shift -2
    const shifted = shiftUnicode(content, -2);

    // 6. Reverse
    const original = reverseUnicode(shifted);

    return { success: true, result: original };
  } catch (e: any) {
    return { success: false, result: "", error: "Impossible de décoder ce code. Vérifiez qu'il s'agit d'un code M-Coder V2 valide." };
  }
}

