// Test normalization with corrected CNAB file
const fs = require('fs');

const content = fs.readFileSync('e:\\coisas\\SI\\projets\\erp\\backend\\json\\retorno_cnab_completo.txt', 'utf-8');
const lines = content.split('\n');
const lineSegT = lines[2]; // Segmento T

console.log("=== NORMALIZATION TEST ===\n");
console.log("Line 3 (Segmento T):", lineSegT.substring(0, 80));

// Extract pos 34-53 (substring 33-53)
const nosso = lineSegT.substring(33, 53).trim();
console.log("\n1. Extracted (Pos 34-53):", JSON.stringify(nosso));

// Remove non-digits
let temp = nosso.replace(/\D/g, '');
console.log("2. Remove non-digits:", JSON.stringify(temp));

// Take first 10
if (temp.length > 10) temp = temp.substring(0, 10);
console.log("3. Substring(0,10):", JSON.stringify(temp));

// Remove leading zeros
const noZeros = temp.replace(/^0+/, '') || '0';
console.log("4. Remove leading zeros:", JSON.stringify(noZeros));

// Pad to 8
const result = noZeros.padStart(8, '0');
console.log("5. PadStart(8):", JSON.stringify(result));

console.log("\n=== RESULT ===");
console.log("Input:", JSON.stringify(nosso));
console.log("Output:", JSON.stringify(result));
console.log("Expected: '00000075'");
console.log("Status:", result === "00000075" ? "✅ SUCCESS" : "❌ FAILED");
