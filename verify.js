// verify.js
// Usage: node verify.js input.json output.json

const fs = require('fs');
const path = require('path');

// Convert polynomial coefficients (highest-first) to lowest-first
function toLow(coeffHigh) {
  return coeffHigh.slice().reverse().map(x => BigInt(x));
}

function digitValue(ch) {
  const c = ch.toLowerCase();
  if (c >= '0' && c <= '9') return c.charCodeAt(0) - 48;
  if (c >= 'a' && c <= 'z') return c.charCodeAt(0) - 87;
  throw new Error(`Invalid digit char: ${ch}`);
}

function parseBigIntFromBase(str, baseNum) {
  baseNum = BigInt(baseNum);
  let result = 0n;
  for (let c of str.toLowerCase()) {
    const dv =
      c >= '0' && c <= '9'
        ? BigInt(c.charCodeAt(0) - 48)
        : BigInt(c.charCodeAt(0) - 87);
    result = result * baseNum + dv;
  }
  return result;
}

// Horner method: P(x)
function evaluate(polyLow, x) {
  let res = 0n;
  for (let i = polyLow.length - 1; i >= 0; i--) {
    res = res * x + polyLow[i];
  }
  return res;
}

function main() {
  const infile = path.resolve(process.argv[2]);
  const polyfile = path.resolve(process.argv[3]);

  const input = JSON.parse(fs.readFileSync(infile, 'utf8'));
  const output = JSON.parse(fs.readFileSync(polyfile, 'utf8'));

  const coeffHigh = output.coefficients;
  const polyLow = toLow(coeffHigh);

  const k = Number(input.keys.k);

  console.log("\nChecking roots...\n");

  const entries = Object.keys(input)
    .filter(k => k !== "keys")
    .map(k => ({
      idx: Number(k),
      base: Number(input[k].base),
      value: input[k].value
    }))
    .sort((a, b) => a.idx - b.idx)
    .slice(0, k);

  let allGood = true;

  entries.forEach(e => {
    const r = parseBigIntFromBase(e.value, e.base);
    const val = evaluate(polyLow, r);

    if (val === 0n) {
      console.log(`✔️ Root ${e.idx} : OK`);
    } else {
      console.log(`❌ Root ${e.idx} : FAIL (P(r) = ${val})`);
      allGood = false;
    }
  });

  console.log(
    "\nFinal Verdict:",
    allGood ? "✅ ALL CORRECT" : "❌ SOME ROOTS FAILED"
  );
}

main();
