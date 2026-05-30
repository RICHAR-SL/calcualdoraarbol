// src/utils/mathParser.js

// 1. Sanitizador de texto (Corrige errores comunes del OCR)
export function sanitizeFormula(raw) {
  return raw
    .replace(/\s+/g, '')         
    .replace(/[xX×]/g, '*')      
    .replace(/[÷]/g,  '/')       
    .replace(/[oO]/g, '0')       
    .replace(/[lI]/g, '1')       
    .replace(/[^0-9+\-*/().^]/g, '') 
    .trim();
}

// 2. Tokenizador
export function tokenize(expr) {
  const tokens = []; let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\d|\./.test(ch)) {
      let num = '';
      while (i < expr.length && /[\d.]/.test(expr[i])) num += expr[i++];
      tokens.push({ type: 'NUM', val: parseFloat(num) });
    } else if (['+','-','*','/','(',')','^'].includes(ch)) {
      tokens.push({ type: ch }); i++;
    } else { i++; }
  }
  return tokens;
}

// 3. Parser Jerárquico
let tokens = [], pos = 0;
const peek = () => tokens[pos];
const consume = () => tokens[pos++];

function parseExpr() {
  let left = parseTerm();
  while (peek() && (peek().type === '+' || peek().type === '-')) {
    left = { op: consume().type, left, right: parseTerm() };
  }
  return left;
}

function parseTerm() {
  let left = parsePow();
  while (peek() && (peek().type === '*' || peek().type === '/')) {
    left = { op: consume().type, left, right: parsePow() };
  }
  return left;
}

function parsePow() {
  let base = parseUnary();
  if (peek() && peek().type === '^') { consume(); return { op: '^', left: base, right: parsePow() }; }
  return base;
}

function parseUnary() {
  if (peek() && peek().type === '-') { consume(); return { op: 'neg', left: parsePrimary() }; }
  return parsePrimary();
}

function parsePrimary() {
  const t = peek();
  if (!t) throw new Error('Incompleto');
  if (t.type === 'NUM') { consume(); return { val: t.val }; }
  if (t.type === '(') { consume(); const n = parseExpr(); consume(); return n; }
  throw new Error('Sintaxis inválida');
}

export function buildTree(expr) { 
  tokens = tokenize(expr); 
  pos = 0; 
  const tree = parseExpr();
  if (pos < tokens.length) throw new Error('Expresión mal formada');
  return tree;
}

// 4. Evaluador Puro
export function evalTree(node) {
  if (node.val !== undefined) return node.val;
  const l = evalTree(node.left), r = node.right ? evalTree(node.right) : null;
  switch (node.op) {
    case '+': return l + r; 
    case '-': return l - r; 
    case '*': return l * r;
    case '/': if (r === 0) throw new Error('Div/0'); return l / r;
    case '^': return Math.pow(l, r); 
    case 'neg': return -l;
  }
}

// 5. Módulo de Geometría y Layout Espacial para el Canvas
const NODE_R = 26;
const LEVEL_GAP = 90;
const MIN_H_GAP = 70;

export function subtreeWidth(node) {
  if (!node) return 0;
  if (node.val !== undefined) return NODE_R * 2 + 10;
  return Math.max(subtreeWidth(node.left) + subtreeWidth(node.right) + MIN_H_GAP, NODE_R * 2 + 10);
}

export function assignPositions(node, cx, cy) {
  if (!node) return;
  node.x = cx;
  node.y = cy;
  if (node.val !== undefined) return;

  const lw = subtreeWidth(node.left);
  const rw = subtreeWidth(node.right);

  if (node.right) {
    assignPositions(node.left,  cx - rw / 2 - 10, cy + LEVEL_GAP);
    assignPositions(node.right, cx + lw / 2 + 10, cy + LEVEL_GAP);
  } else {
    assignPositions(node.left,  cx, cy + LEVEL_GAP);
  }
}

// 6. Generador de Pasos de Animación (Postorden: Hojas -> Raíz)
export function buildSteps(node, steps = []) {
  if (!node) return steps;
  buildSteps(node.left, steps);
  buildSteps(node.right, steps);
  steps.push(node);
  return steps;
}