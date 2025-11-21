

const fs = require('fs');
const path = require('path');

function digitValue(ch) {
  const c = ch.toLowerCase();
  if (c >= '0' && c <= '9') return c.charCodeAt(0) - 48;
  if (c >= 'a' && c <= 'z') return c.charCodeAt(0) - 87; // 'a' -> 10
  throw new Error(`Invalid digit character: ${ch}`);
}

function parseBigIntFromBase(str, baseNum) {
  if (typeof str !== 'string') throw new Error('value must be string');
  const base = BigInt(baseNum);
  let result = 0n;
  for (let i = 0; i < str.length; ++i) {
    const ch = str[i];
    if (ch === '_') continue; // allow underscores if present
    const dv = BigInt(digitValue(ch));
    if (dv >= base) throw new Error(`Digit ${ch} out of range for base ${baseNum}`);
    result = result * base + dv;
  }
  return result;
}

function multiplyByLinear(polyCoeffs, root) {
  
  const n = polyCoeffs.length;
  const newCoeffs = new Array(n + 1).fill(0n);
  newCoeffs[0] = -root * polyCoeffs[0];
  for (let i = 1; i <= n; ++i) {
    const fromX = polyCoeffs[i - 1];
    const fromNegRoot = (i < n) ? (-root * polyCoeffs[i]) : 0n;
    newCoeffs[i] = fromX + fromNegRoot;
  }
  return newCoeffs;
}

function computePolynomialCoeffs(roots) {
  let coeffs = [1n]; 
  for (const r of roots) coeffs = multiplyByLinear(coeffs, r);
  return coeffs; 
}

function main() {
  const argv = process.argv.slice(2);
  if (argv.length < 1) {
    console.error('Usage: node expand.js input.json [output.json]');
    process.exit(1);
  }
  const infile = path.resolve(argv[0]);
  const outfile = path.resolve(argv[1] || 'output.json');

  if (!fs.existsSync(infile)) {
    console.error(`Input file not found: ${infile}`);
    process.exit(1);
  }

  const raw = fs.readFileSync(infile, 'utf8');
  let data;
  try { data = JSON.parse(raw); } 
  catch (e) { console.error('Invalid JSON:', e.message); process.exit(1); }

  const n = Number(data.keys?.n);
  const k = Number(data.keys?.k);
  if (!Number.isInteger(n) || !Number.isInteger(k)) {
    console.error('Invalid or missing keys.n / keys.k');
    process.exit(1);
  }

  // Collect numbered entries (exclude 'keys'), sort by numeric index
  const entries = Object.keys(data)
    .filter(kname => kname !== 'keys')
    .map(kname => ({ idx: Number(kname), entry: data[kname] }))
    .filter(e => Number.isFinite(e.idx))
    .sort((a, b) => a.idx - b.idx);

  if (entries.length < k) {
    console.error(`Not enough roots provided (${entries.length}) for k=${k}`);
    process.exit(1);
  }

  const selected = entries.slice(0, k); 
  const roots = [];
  try {
    for (const e of selected) {
      const base = Number(e.entry.base);
      const valueStr = e.entry.value;
      if (!valueStr || !base) throw new Error(`Bad entry for key ${e.idx}`);
      const big = parseBigIntFromBase(valueStr, base);
      roots.push(big);
    }
  } catch (err) {
    console.error('Error parsing roots:', err.message);
    process.exit(1);
  }

  // Compute polynomial coefficients
  const coeffsLowFirst = computePolynomialCoeffs(roots);
  const degree = coeffsLowFirst.length - 1;

  // prepare output as decimal strings, highest-first
  const coeffsHighFirst = [...coeffsLowFirst].reverse().map(x => x.toString());

  const out = {
    degree: degree,
    coefficients: coeffsHighFirst, // [a_m, a_{m-1}, ..., a_0] as decimal strings
    usedRoots: selected.map((e, i) => ({
      key: e.idx,
      base: Number(e.entry.base),
      value: e.entry.value,
      value_decimal: roots[i].toString()
    }))
  };

  fs.writeFileSync(outfile, JSON.stringify(out, null, 2), 'utf8');
  console.log(`Wrote output to ${outfile}`);
  console.log(`Degree = ${degree}. Coefficients length = ${coeffsHighFirst.length}`);
  console.log('Used root keys:', selected.map(e => e.idx).join(', '));
}

main();
