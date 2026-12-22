import { AstNode, TacInstruction } from '../types/compiler';

export function generateTac(ast: AstNode | null): TacInstruction[] {
  if (!ast) return [];

  const instructions: TacInstruction[] = [];
  let tempCount = 1;
  let labelCount = 1;

  const newTemp = () => `t${tempCount++}`;
  const newLabel = () => `L${labelCount++}`;

  const emit = (instr: Omit<TacInstruction, 'index'>) => {
    instructions.push({
      index: instructions.length + 1,
      ...instr,
    });
  };

  const genExpr = (node: AstNode): string => {
    if (node.kind === 'leaf') {
      return node.sublabel ?? node.label;
    }
    if (node.kind === 'op' && node.children.length === 2) {
      const left = genExpr(node.children[0]);
      const right = genExpr(node.children[1]);
      const t = newTemp();
      emit({
        result: t,
        arg1: left,
        op: node.label,
        arg2: right,
        text: `${t} = ${left} ${node.label} ${right}`,
      });
      return t;
    }
    return '?';
  };

  const genStmt = (node: AstNode) => {
    if (node.kind === 'program' || node.kind === 'block') {
      for (const child of node.children) genStmt(child);
      return;
    }
    if (node.kind === 'decl') {
      // If initialized (e.g., int x = 6;), lower to Three-Address Code assignment
      if (node.children.length === 2) {
        const target = node.children[0].sublabel ?? node.children[0].label;
        const rhs = genExpr(node.children[1]);
        emit({
          result: target,
          arg1: rhs,
          text: `${target} = ${rhs}`,
        });
      }
      return;
    }
    if (node.kind === 'op' && node.label === '=' && node.children.length === 2) {
      const target = node.children[0].sublabel ?? node.children[0].label;
      const rhs = genExpr(node.children[1]);
      emit({
        result: target,
        arg1: rhs,
        text: `${target} = ${rhs}`,
      });
      return;
    }
    if (node.label === 'if' && node.children.length >= 2) {
      const cond = genExpr(node.children[0]);
      const lEnd = newLabel();
      if (node.children.length === 3) {
        const lElse = newLabel();
        emit({ text: `ifFalse ${cond} goto ${lElse}` });
        genStmt(node.children[1]);
        emit({ text: `goto ${lEnd}` });
        emit({ text: `${lElse}:`, isLabel: true });
        genStmt(node.children[2]);
        emit({ text: `${lEnd}:`, isLabel: true });
      } else {
        emit({ text: `ifFalse ${cond} goto ${lEnd}` });
        genStmt(node.children[1]);
        emit({ text: `${lEnd}:`, isLabel: true });
      }
      return;
    }
    if (node.label === 'while' && node.children.length >= 2) {
      const lStart = newLabel();
      const lEnd = newLabel();
      emit({ text: `${lStart}:`, isLabel: true });
      const cond = genExpr(node.children[0]);
      emit({ text: `ifFalse ${cond} goto ${lEnd}` });
      genStmt(node.children[1]);
      emit({ text: `goto ${lStart}` });
      emit({ text: `${lEnd}:`, isLabel: true });
      return;
    }
    if (node.label === 'do-while' && node.children.length >= 2) {
      const lStart = newLabel();
      emit({ text: `${lStart}:`, isLabel: true });
      genStmt(node.children[0]);
      const cond = genExpr(node.children[1]);
      emit({ text: `if ${cond} goto ${lStart}` });
      return;
    }
    if (node.label === 'break') {
      emit({ text: 'goto L_break' });
    }
  };

  genStmt(ast);
  return instructions;
}

