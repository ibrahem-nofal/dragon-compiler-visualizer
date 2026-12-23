# DragonLens — Compiler Front-End Visualizer (Short Report)

## 1. Overview
**DragonLens** is an interactive web application that visually simulates the front-end phases of a compiler based on **Chapters 1–4 of the Dragon Book**:
- **Lexical Analysis (Scanner)**
- **Symbol Table Management (Chained Scopes)**
- **Syntax Analysis (Predictive LL(1) Recursive-Descent Parser)**
- **Parse Tree (CST) & Abstract Syntax Tree (AST)**
- **Intermediate Code Preview (Three-Address Code — TAC)**

**Tech Stack:** React (Vite), TypeScript, Tailwind CSS, Lucide Icons.

---

## 2. Supported Mini-Language
- **Data Types:** `int`, `float`, `bool`, `char`
- **Keywords:** `if`, `else`, `while`, `do`, `for`, `break`, `true`, `false`
- **Statements:** Declarations (with optional initialization `type id (= expr)? ;`), assignments, nested blocks `{ ... }`, `if / else`, `while`, `do-while`, `for`, `break;`
- **Expressions (with precedence & associativity):**
  - Relational: `<`, `<=`, `==`, `!=`, `>=`, `>`
  - Additive: `+`, `-` (left-associative)
  - Multiplicative: `*`, `/` (left-associative)
  - Grouping: `( expr )`
- **Ignored:** Whitespace, single-line comments (`// ...`), and multi-line comments (`/* ... */`).

---

## 3. Compiler Phases & Key Features

1. **Lexical Analysis (`src/compiler/lexer.ts`, `LexicalView.tsx`)**
   - Hand-written scanner using transition-diagram logic and longest-match rules.
   - Displays **Token Stream** badges (`<id, 1>`, `<num, 60>`, `<relop, LT>`) and the **Lexemes & Tokens Table** (revealed row-by-row during `Run All`).
   - Includes a **Step Scanner** showing `lexemeBegin` (`B`) and `forward` (`F`) pointers and a collapsible **Pattern Reference** drawer.
   - Hovering over any token highlights its exact lexeme in the code editor.

2. **Symbol Table Management (`src/compiler/parser.ts`, `SymbolTableView.tsx`)**
   - Implements chained `Env` symbol tables with `prev` pointers for nested block scopes `{ ... }`.
   - Tracks scope entry/exit, declarations, variable shadowing (e.g., `char y` outer vs. `bool y` inner), and references with step-by-step playback.

3. **Syntax Analysis & Trees (`src/compiler/parser.ts`, `SyntaxView.tsx`)**
   - Recursive-descent predictive parser using an LL(1)-friendly grammar (left recursion eliminated: `E → T E'`, `T → F T'`).
   - Handles **dangling-else** deterministically by binding each `else` to the nearest enclosing `if`.
   - Interactive SVG tree with **zoom, pan, collapsible nodes**, **CST / AST toggle**, **node-by-node animated drawing**, **Leftmost Derivation Log**, and **Grammar Inspector** (comparing transformed LL(1) vs. original left-recursive rules).

4. **Pipeline Summary & TAC Preview (`src/compiler/tac.ts`, `PipelineSummaryView.tsx`)**
   - Compact view of the Dragon Book Fig. 1.7 flow: Character Stream → Token Stream → Syntax Tree → Symbol Table → Three-Address Code (using temporaries `t1, t2, ...` and labels `L1, L2, ...`).

5. **Additional Utilities**
   - **Tokens & Reserved Reference Page** (`LanguageReferenceView.tsx`): searchable list of all reserved keywords, types, operators, delimiters, and regex patterns with live usage counts.
   - **Diagnostics Console** (`ConsolePanel.tsx`): real-time lexical, syntax, and semantic error/warning messages with exact line and column numbers.
   - **Animated `Run All` & Speed Control:** walks smoothly through every phase and step with selectable speed (`0.25×` to `4×`).

---

## 4. Architecture Summary

```
Source Code (CodeEditor)
   ↓
compileSource() [src/compiler/index.ts]
   ├── tokenize()     [src/compiler/lexer.ts]   → Tokens + LexSteps + Diagnostics
   ├── parse()        [src/compiler/parser.ts]  → Chained Env + CST + AST + Derivation + SymbolEvents
   └── generateTac()  [src/compiler/tac.ts]     → Three-Address Code (TAC)
   ↓
UI Views (TopBar, LexicalView, SymbolTableView, SyntaxView, PipelineSummaryView, LanguageReferenceView, ConsolePanel)
```

---

## 5. How to Run
```bash
npm install
npm run dev      # Development server
npm run build    # Production build
```

