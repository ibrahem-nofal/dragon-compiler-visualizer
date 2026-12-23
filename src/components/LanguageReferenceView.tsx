import { useMemo, useState } from 'react';
import { BookMarked, Search } from 'lucide-react';
import { Token } from '../types/compiler';
import { REGULAR_DEFINITIONS } from '../compiler/presets';
import { TOKEN_BADGE_STYLES } from '../utils/tokenStyles';

interface LanguageReferenceViewProps {
  tokens: Token[];
}

interface ReservedEntry {
  lexeme: string;
  tokenName: string;
  category: Token['category'];
  attribute: string;
  description: string;
  example?: string;
}

const RESERVED_TYPES: ReservedEntry[] = [
  { lexeme: 'int', tokenName: 'type', category: 'type', attribute: 'INT', description: 'Integer data type specifier', example: 'int x;' },
  { lexeme: 'float', tokenName: 'type', category: 'type', attribute: 'FLOAT', description: 'Floating-point data type specifier', example: 'float v;' },
  { lexeme: 'bool', tokenName: 'type', category: 'type', attribute: 'BOOL', description: 'Boolean data type specifier', example: 'bool flag;' },
  { lexeme: 'char', tokenName: 'type', category: 'type', attribute: 'CHAR', description: 'Single character data type specifier', example: 'char c;' },
];

const RESERVED_KEYWORDS: ReservedEntry[] = [
  { lexeme: 'if', tokenName: 'keyword', category: 'keyword', attribute: 'IF', description: 'Conditional branch statement', example: 'if (expr) stmt' },
  { lexeme: 'else', tokenName: 'keyword', category: 'keyword', attribute: 'ELSE', description: 'Alternative branch for nearest if', example: 'else stmt' },
  { lexeme: 'while', tokenName: 'keyword', category: 'keyword', attribute: 'WHILE', description: 'Pre-test loop statement', example: 'while (expr) stmt' },
  { lexeme: 'do', tokenName: 'keyword', category: 'keyword', attribute: 'DO', description: 'Post-test loop statement', example: 'do stmt while (expr);' },
  { lexeme: 'for', tokenName: 'keyword', category: 'keyword', attribute: 'FOR', description: 'Counter-controlled loop statement', example: 'for (init; cond; upd) stmt' },
  { lexeme: 'break', tokenName: 'keyword', category: 'keyword', attribute: 'BREAK', description: 'Exit enclosing loop immediately', example: 'break;' },
];

const RESERVED_BOOLS: ReservedEntry[] = [
  { lexeme: 'true', tokenName: 'bool', category: 'bool', attribute: 'true', description: 'Boolean literal true', example: 'y = true;' },
  { lexeme: 'false', tokenName: 'bool', category: 'bool', attribute: 'false', description: 'Boolean literal false', example: 'y = false;' },
];

const RELATIONAL_OPS: ReservedEntry[] = [
  { lexeme: '<', tokenName: 'relop', category: 'relop', attribute: 'LT', description: 'Less than (1-char, retracts if next != "=")', example: 'i < 10' },
  { lexeme: '<=', tokenName: 'relop', category: 'relop', attribute: 'LE', description: 'Less than or equal (longest-match)', example: 'i <= 10' },
  { lexeme: '==', tokenName: 'relop', category: 'relop', attribute: 'EQ', description: 'Equal to (longest-match over "=")', example: 'i == 5' },
  { lexeme: '!=', tokenName: 'relop', category: 'relop', attribute: 'NE', description: 'Not equal to', example: 'n != 0' },
  { lexeme: '>=', tokenName: 'relop', category: 'relop', attribute: 'GE', description: 'Greater than or equal (longest-match)', example: 'i >= 5' },
  { lexeme: '>', tokenName: 'relop', category: 'relop', attribute: 'GT', description: 'Greater than (1-char, retracts if next != "=")', example: 'i > 0' },
];

const ARITHMETIC_AND_ASSIGN: (ReservedEntry & { precedence: string; assoc: string })[] = [
  { lexeme: '=', tokenName: 'assign', category: 'assign', attribute: '-', description: 'Assignment operator', precedence: 'Lowest (stmt)', assoc: 'Right' },
  { lexeme: '+', tokenName: 'operator', category: 'operator', attribute: '-', description: 'Addition (E\' → + T E\')', precedence: 'Additive', assoc: 'Left' },
  { lexeme: '-', tokenName: 'operator', category: 'operator', attribute: '-', description: 'Subtraction (E\' → - T E\')', precedence: 'Additive', assoc: 'Left' },
  { lexeme: '*', tokenName: 'operator', category: 'operator', attribute: '-', description: 'Multiplication (T\' → * F T\')', precedence: 'Multiplicative (higher)', assoc: 'Left' },
  { lexeme: '/', tokenName: 'operator', category: 'operator', attribute: '-', description: 'Division (T\' → / F T\')', precedence: 'Multiplicative (higher)', assoc: 'Left' },
];

const DELIMITERS: ReservedEntry[] = [
  { lexeme: ';', tokenName: 'punctuation', category: 'punctuation', attribute: '-', description: 'Terminates statements and declarations' },
  { lexeme: ',', tokenName: 'punctuation', category: 'punctuation', attribute: '-', description: 'Comma separator' },
  { lexeme: '(', tokenName: 'punctuation', category: 'punctuation', attribute: '-', description: 'Opening parenthesis for grouping / conditions' },
  { lexeme: ')', tokenName: 'punctuation', category: 'punctuation', attribute: '-', description: 'Closing parenthesis' },
  { lexeme: '{', tokenName: 'punctuation', category: 'punctuation', attribute: '-', description: 'Opens block & pushes new Env scope' },
  { lexeme: '}', tokenName: 'punctuation', category: 'punctuation', attribute: '-', description: 'Closes block & pops current Env scope' },
];

export function LanguageReferenceView({ tokens }: LanguageReferenceViewProps) {
  const [query, setQuery] = useState('');

  const usageCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of tokens) {
      map.set(t.lexeme, (map.get(t.lexeme) ?? 0) + 1);
    }
    return map;
  }, [tokens]);

  const q = query.trim().toLowerCase();
  const matches = (entry: ReservedEntry) =>
    !q ||
    entry.lexeme.toLowerCase().includes(q) ||
    entry.tokenName.toLowerCase().includes(q) ||
    entry.attribute.toLowerCase().includes(q) ||
    entry.description.toLowerCase().includes(q);

  const totalReserved =
    RESERVED_TYPES.length +
    RESERVED_KEYWORDS.length +
    RESERVED_BOOLS.length +
    RELATIONAL_OPS.length +
    ARITHMETIC_AND_ASSIGN.length +
    DELIMITERS.length;

  const renderSectionTable = (title: string, badge: string, items: ReservedEntry[], showExample = true) => {
    const filtered = items.filter(matches);
    if (q && filtered.length === 0) return null;
    return (
      <section className="rounded-card border border-border bg-card overflow-hidden shadow-card">
        <div className="px-3.5 py-2 border-b border-border flex items-center justify-between gap-2 bg-sunken">
          <h3 className="text-xs font-semibold text-ink-soft uppercase tracking-wider">{title}</h3>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-control bg-card text-accent-fg border border-border">
            {badge} · {filtered.length}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-border text-[11px] font-medium text-muted">
                <th className="py-1.5 px-3 w-24">Lexeme</th>
                <th className="py-1.5 px-3 w-28">Token Name</th>
                <th className="py-1.5 px-3 w-24">Attribute</th>
                <th className="py-1.5 px-3">Description</th>
                {showExample && <th className="py-1.5 px-3 w-44">Example</th>}
                <th className="py-1.5 px-3 w-24 text-right">In Code</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border font-mono">
              {filtered.map((item) => {
                const count = usageCounts.get(item.lexeme) ?? 0;
                return (
                  <tr key={`${title}-${item.lexeme}`} className="hover:bg-hover transition-colors">
                    <td className="py-1.5 px-3 text-ink font-semibold">{item.lexeme}</td>
                    <td className="py-1.5 px-3">
                      <span className={`px-1.5 py-0.5 rounded-control border text-[10px] ${TOKEN_BADGE_STYLES[item.category]}`}>
                        {item.tokenName}
                      </span>
                    </td>
                    <td className="py-1.5 px-3 text-info">{item.attribute}</td>
                    <td className="py-1.5 px-3 font-sans text-ink-soft">{item.description}</td>
                    {showExample && <td className="py-1.5 px-3 text-ok text-[11px]">{item.example ?? '—'}</td>}
                    <td className="py-1.5 px-3 text-right">
                      {count > 0 ? (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-control bg-ok-soft text-ok border border-ok-border">
                          ×{count} used
                        </span>
                      ) : (
                        <span className="text-[10px] text-faint">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    );
  };

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Sub-header */}
      <div className="shrink-0 px-4 py-2.5 border-b border-border flex flex-wrap items-center justify-between gap-2 bg-card">
        <div className="flex items-center gap-2">
          <BookMarked className="w-4 h-4 text-accent-fg" />
          <h2 className="text-sm font-semibold text-ink">All Reserved Words & Tokens</h2>
          <span className="text-[11px] font-mono px-2 py-0.5 rounded-pill bg-sunken text-muted border border-border">
            {totalReserved} reserved · {REGULAR_DEFINITIONS.length} patterns
          </span>
        </div>

        {/* Search filter */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-faint absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter tokens, keywords..."
            className="pl-8 pr-3 py-1 rounded-control text-xs bg-sunken border border-border text-ink placeholder:text-faint outline-none focus:border-accent-fg w-52"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {renderSectionTable('Reserved Data Types', 'TYPES', RESERVED_TYPES)}
        {renderSectionTable('Reserved Control Keywords', 'KEYWORDS', RESERVED_KEYWORDS)}
        {renderSectionTable('Boolean Literals', 'BOOL', RESERVED_BOOLS)}
        {renderSectionTable('Relational Operators', 'RELOP', RELATIONAL_OPS)}

        {/* Arithmetic & Assignment with Precedence */}
        {(!q || ARITHMETIC_AND_ASSIGN.some(matches)) && (
          <section className="rounded-card border border-border bg-card overflow-hidden shadow-card">
            <div className="px-3.5 py-2 border-b border-border flex items-center justify-between gap-2 bg-sunken">
              <h3 className="text-xs font-semibold text-ink-soft uppercase tracking-wider">
                Assignment & Arithmetic Operators
              </h3>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-control bg-card text-accent-fg border border-border">
                OPERATORS · {ARITHMETIC_AND_ASSIGN.filter(matches).length}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-border text-[11px] font-medium text-muted">
                    <th className="py-1.5 px-3 w-20">Lexeme</th>
                    <th className="py-1.5 px-3 w-28">Token Name</th>
                    <th className="py-1.5 px-3 w-40">Precedence</th>
                    <th className="py-1.5 px-3 w-24">Assoc.</th>
                    <th className="py-1.5 px-3">Description</th>
                    <th className="py-1.5 px-3 w-24 text-right">In Code</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border font-mono">
                  {ARITHMETIC_AND_ASSIGN.filter(matches).map((item) => {
                    const count = usageCounts.get(item.lexeme) ?? 0;
                    return (
                      <tr key={`op-${item.lexeme}`} className="hover:bg-hover transition-colors">
                        <td className="py-1.5 px-3 text-ink font-semibold">{item.lexeme}</td>
                        <td className="py-1.5 px-3">
                          <span className={`px-1.5 py-0.5 rounded-control border text-[10px] ${TOKEN_BADGE_STYLES[item.category]}`}>
                            {item.tokenName}
                          </span>
                        </td>
                        <td className="py-1.5 px-3 font-sans text-ok text-[11px]">{item.precedence}</td>
                        <td className="py-1.5 px-3 font-sans text-info text-[11px]">{item.assoc}</td>
                        <td className="py-1.5 px-3 font-sans text-ink-soft">{item.description}</td>
                        <td className="py-1.5 px-3 text-right">
                          {count > 0 ? (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-control bg-ok-soft text-ok border border-ok-border">
                              ×{count} used
                            </span>
                          ) : (
                            <span className="text-[10px] text-faint">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {renderSectionTable('Punctuation & Delimiters', 'PUNCTUATION', DELIMITERS, false)}

        {/* Dynamic Token Patterns (Regular Definitions) */}
        <section className="rounded-card border border-accent-border bg-tinted overflow-hidden">
          <div className="px-3.5 py-2 border-b border-accent-border flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-accent-fg uppercase tracking-wider">
              Dynamic Token Patterns & Ignored Rules (Ch. 3)
            </h3>
            <span className="text-[10px] font-mono text-muted">Regular Definitions</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 p-3">
            {REGULAR_DEFINITIONS.filter(
              (d) =>
                !q ||
                d.name.toLowerCase().includes(q) ||
                d.pattern.toLowerCase().includes(q) ||
                d.notes.toLowerCase().includes(q),
            ).map((def) => (
              <div
                key={def.name}
                className="px-3 py-2 rounded-card bg-card border border-border flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="font-mono text-xs">
                    <span className="text-accent-fg font-semibold">{def.name}</span>
                    <span className="text-faint mx-1.5">→</span>
                    <span className="text-ok">{def.pattern}</span>
                  </div>
                  <p className="text-[11px] text-muted mt-0.5">{def.notes}</p>
                </div>
                <span className="text-[10px] font-mono text-ink-soft bg-sunken px-1.5 py-0.5 rounded-control border border-border shrink-0">
                  {def.example}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
