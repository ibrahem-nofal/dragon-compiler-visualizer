# DragonLens — دليل شرح المشروع الكامل (للمناقشة والعرض على الدكتور)

هذا الملف يشرح مشروع **DragonLens — Compiler Front-End Visualizer** بالكامل: الصورة العامة، دور كل ملف، ترابط الملفات ببعضها، كل الميزات (Features)، وكيف تصل النتيجة النهائية أثناء تشغيل **Run All**.

---

## 1. الصورة العامة (Big Picture)

المشروع عبارة عن **محاكي وتصور تفاعلي لمراحل الـ Compiler Front-End** (المستوحى من **Dragon Book — Chapters 1 to 4**).

الفكرة ببساطة:
1. المستخدم يكتب كود بلغة مصغرة تشبه C/Java داخل **Code Editor**.
2. الكود يمر تلقائياً داخل دالة `compileSource(source)` عبر 3 مراحل حقيقية:
   - **Lexical Analysis (`lexer.ts`)**: تحويل الحروف إلى `Tokens` + تسجيل خطوات المؤشرين `lexemeBegin` و `forward`.
   - **Syntax Analysis & Symbol Table (`parser.ts`)**: قراءة الـ Tokens بـ **Recursive-Descent Predictive Parser** لبناء:
     - **Chained Symbol Table (`Env`)** مع تتبع الـ Scopes المتداخلة والـ shadowing.
     - **Parse Tree (CST)** — الشجرة الكاملة حسب قواعد الـ Grammar.
     - **AST (Abstract Syntax Tree)** — الشجرة المختصرة (العمليات والمعنى فقط).
     - **Leftmost Derivation Trace** — خطوات الاشتقاق.
   - **Intermediate Code Preview (`tac.ts`)**: توليد **Three-Address Code (TAC)** من الـ AST.
3. النتيجة المجمّعة `CompileResult` تُرسل لكل شاشات العرض (UI)، وفي وضع **Run All** يتم تشغيلها خطوة بخطوة بتسلسل ناعم:
   `Lexical (token/row by row)` → `Symbol Table (enter/declare/shadow/ref/exit)` → `Syntax Tree (node by node)` → `Pipeline Summary`.

### مخطط تدفق البيانات (Data Flow)

```mermaid
flowchart TD
    A["CodeEditor.tsx (source code)"] --> B["App.tsx (useMemo compileSource)"]
    B --> C["compiler/index.ts (compileSource)"]
    C --> D["compiler/lexer.ts (tokenize)"]
    D -->|"tokens + lexSteps + diagnostics"| E["compiler/parser.ts (parse)"]
    E -->|"CST + AST + derivation + symbols + scopes + symbolEvents"| F["compiler/tac.ts (generateTac)"]
    F -->|"tac instructions"| G["CompileResult Object"]
    G --> H["LexicalView.tsx"]
    G --> I["SymbolTableView.tsx"]
    G --> J["SyntaxView.tsx"]
    G --> K["PipelineSummaryView.tsx"]
    G --> L["LanguageReferenceView.tsx"]
    G --> M["ConsolePanel.tsx"]
```

---

## 2. هيكل المشروع ودور كل ملف

### أ. ملفات الإعداد والتشغيل
| الملف | الوظيفة |
|---|---|
| `package.json` | يحتوي على مكتبات المشروع (`react`, `lucide-react`, `tailwindcss`, `vite`, `typescript`) وأوامر التشغيل `dev` و `build`. |
| `vite.config.ts` | إعدادات Vite مع React و `@tailwindcss/vite`. |
| `tsconfig.json` / `tsconfig.app.json` / `tsconfig.node.json` | إعدادات TypeScript وفحص الأنواع (Type Checking). |
| `index.html` | الصفحة الرئيسية التي تحمّل خطوط `Inter` و `JetBrains Mono` ونقطة بداية التطبيق `#root`. |
| `src/main.tsx` | يشغّل React ويربط `App.tsx` بالصفحة. |
| `src/index.css` | إعدادات Tailwind CSS، ثيم الـ Dark Mode، الخلفيات الشبكية، والـ Animations الناعمة (`tokenPop`, `stepFadeSlide`, `edgeDraw`, `tree-node-group`). |

---

### ب. طبقة الأنواع المشتركة (`src/types/`)
| الملف | الوظيفة |
|---|---|
| `src/types/compiler.ts` | تعريف جميع الـ TypeScript interfaces المشتركة بين محرك الـ Compiler والواجهة: `Token` (مع `role` و `declaredType`)، `LexStep`، `SymbolEntry`، `ScopeEnv`، `SymbolEvent`، `ParseNode`، `AstNode`، `DerivationStep`، `Diagnostic`، `TacInstruction`، `CompileResult`، و `PhaseId`. |

---

### ج. محرك الـ Compiler (`src/compiler/`)
هذه هي **الطبقة الأساسية (Core Engine)** التي تنفّذ الخوارزميات فعلياً:

| الملف | الوظيفة |
|---|---|
| `src/compiler/presets.ts` | يحتوي على: (1) أمثلة الكتاب الجاهزة (`Dragon Book Classic`, `Scoped Nested Blocks`, `Control Flow Loop`, `Comments & Do-While`)، (2) الـ **Regular Definitions** و **Transition Diagrams** (Ch. 3)، (3) قواعد **LL(1) Grammar** مقابل **Left-Recursive Grammar** (Ch. 4.3). |
| `src/compiler/lexer.ts` | **الماسح الضوئي (Hand-Written Scanner — Ch. 2 & 3)**. يقرأ الكود حرفاً بحرف باستخدام منطق الـ Transition Diagrams وقاعدة **Longest-Match**: يتجاهل المسافات والتعليقات (`//` و `/* ... */`)، يفرّق بين `id` والـ keywords و `type` و `bool`، يقرأ الأرقام الصحيحة والعشرية (`int`/`float`)، الـ char literals، المعاملات العلائقية (`<=`, `==`, `!=`, `>=`, `<`, `>`)، العمليات الحسابية وعلامات الترقيم، ويسجّل كل خطوة في `lexSteps` بالإضافة لأخطاء الـ Lexical مع رقم السطر والعمود. |
| `src/compiler/parser.ts` | **المحلل النحوي وجدول الرموز (Recursive-Descent Predictive Parser — Ch. 2.7 & Ch. 4)**. يتضمن كلاس `Env` لتنفيذ **Chained Symbol Tables** بمؤشر `prev` لكل Block scope `{ ... }` ودعم الـ **Shadowing** (مثل `char y` خارجياً و `bool y` داخلياً). يطبّق قواعد غير يسارية التكرار (`E → T E'`, `T → F T'`) ويدعم `decl → type id (= expr)? ;` و `if/else` و `while` و `do-while` و `for` و `break`. ينتج في نفس المرور: **CST** (`parseTree`)، **AST**، **Leftmost Derivation** (`derivation`)، و **Symbol Events** (`symbolEvents`) للعرض خطوة بخطوة. |
| `src/compiler/tac.ts` | **مولّد الشفرة الوسيطة (Three-Address Code Preview — Ch. 1 & 2)**. يمشي على الـ **AST** ويحوّل التعبيرات، الإسنادات، التعريفات ذات القيمة الابتدائية (`int x = 6;`)، وجمل التحكم (`if`, `while`, `do-while`, `break`) إلى تعليمات TAC باستخدام متغيرات مؤقتة (`t1, t2, ...`) و labels (`L1, L2, ...`). |
| `src/compiler/index.ts` | **المنسّق (Orchestrator)**. يحتوي على دالة `compileSource(source)` التي تستدعي `tokenize()` ثم `parse()` ثم `generateTac()`، تجمع الـ diagnostics وتُرتبها بالسطر والعمود، وتحسب الإحصائيات ووقت التحليل (`parseTimeMs`). |

---

### د. طبقة الأدوات المساعدة (`src/utils/`)
| الملف | الوظيفة |
|---|---|
| `src/utils/tokenStyles.ts` | توحيد ألوان شارات الـ Tokens (`TOKEN_BADGE_STYLES`) وألوان التلوين داخل المحرر (`TOKEN_TEXT_COLORS`) ودالة `formatTokenPair()` لطباعة أزواج مثل `<id, 1>` و `<num, 60>` و `<relop, LT>`. |

---

### هـ. مكونات الواجهة (`src/components/` و `src/App.tsx`)

| الملف | الوظيفة |
|---|---|
| `src/App.tsx` | **العقل المدبّر للواجهة**: يحتفظ بحالة الكود (`source`)، المرحلة النشطة (`activePhase`)، وضع الخطوات (`stepMode`)، التشغيل التلقائي (`autoRunning`)، سرعة التشغيل (`runSpeed`)، والـ steps الحالية لكل مرحلة (`activeLexStep`, `activeSymbolStep`, `activeSyntaxStep`). ينفّذ `useEffect` الخاص بـ **Run All** الذي يمشي تلقائياً من الـ Lexer ثم الـ Symbol Table ثم رسم الـ Parse Tree نود بـ نود حتى يصل لـ Pipeline Summary. |
| `src/components/TopBar.tsx` | الشريط العلوي الذي يعرض اسم التطبيق، **Pipeline Progress Bar** للتنقل بين المراحل، وحالة التحليل (`Ready` / عدد الأخطاء / الوقت بـ `ms`). |
| `src/components/CodeEditor.tsx` | المحرر التفاعلي على اليسار: أرقام الأسطر، تلوين نحوي (Syntax Highlighting overlay)، إبراز أي Token/Node عند الـ Hover Sync، قائمة **Sample Presets**، وشريط التحكم (**Run All / Stop**, **Step**, **Reset**, **Speed `0.25×`–`4×`**, و **Phase Selector**). |
| `src/components/LexicalView.tsx` | **المرحلة 1 — Lexical Analysis**: يعرض الـ **Token Stream** (badges ملونة)، جدول **Lexemes & Tokens** (يظهر **سطر بسطر** أثناء Run)، **Step Scanner** بمؤشري `lexemeBegin (B)` و `forward (F)`، ودرج **Pattern Reference** للـ Regular Definitions. |
| `src/components/SymbolTableView.tsx` | **المرحلة 2 — Symbol Table**: يعرض **Chained Environment Scopes** (`Env.prev`) ككروت متصلة، شارات الـ shadowing، جدول **Symbol Table Entries**، ووضع **Step-by-Step Blocks** لتتبع دخول وخروج كل Scope وإضافة/استخدام كل متغير. |
| `src/components/SyntaxView.tsx` | **المرحلة 3 — Syntax & Trees**: يرسم شجرة **SVG تفاعلية** (Zoom / Pan / Collapse)، مع التبديل بين **Parse Tree (CST)** و **AST**. في وضع **Step Tree** يرسم الشجرة **نود بـ نود** (نود جديدة + الـ edge الخاصة بها في كل خطوة). ويضم تبويبين: **Derivation Log** و **Grammar Inspector** للمقارنة بين القواعد الـ LL(1) والقواعد ذات Left Recursion. |
| `src/components/PipelineSummaryView.tsx` | **المرحلة 4 — Pipeline Summary**: يلخّص مسار الترجمة الكامل كما في **Dragon Book Fig. 1.7**: `Character Stream → Token Stream → Syntax Tree → Symbol Table → Three-Address Code (TAC)`. |
| `src/components/LanguageReferenceView.tsx` | **صفحة Tokens & Reserved**: مرجع شامل وقابل للبحث لكل الكلمات المحجوزة (`types`, `keywords`, `bools`, `relop`, `operators`, `delimiters`) مع قواعد الـ Precedence والـ Regular Definitions، بالإضافة لعداد استخدام حي (`×N used`) من الكود الحالي. |
| `src/components/ConsolePanel.tsx` | شاشة التشخيص السفلية لعرض أخطاء وتحذيرات الـ `lexical` والـ `syntax` والـ `semantic` مع رقم السطر والعمود واقتراح الإصلاح (`hint`). |

---

## 3. كيف يرتبط كل شيء داخل `Run All`؟

عند الضغط على **Run All** في `CodeEditor.tsx`:
1. تُستدعى `handleRunAll()` داخل `App.tsx`.
2. تبدأ `stepMode = true` و `autoRunning = true` من المرحلة `lexical` (`step = 0`).
3. الـ `useEffect` في `App.tsx` يتحكم في المؤقت الزمني (مقسوم على `runSpeed` من `0.25×` إلى `4×`):
   - **Lexical (`LexicalView.tsx`)**: يتحرك `activeLexStep` خطوة خطوة، فيتحرك مؤشرا `B` و `F` ويظهر **Token Stream** وجدول **Lexemes & Tokens** **سطر بسطر**.
   - **Symbol Table (`SymbolTableView.tsx`)**: عند انتهاء الـ Lexer، ينتقل تلقائياً ليعرض كل `symbolEvent` (دخول Block، تعريف متغير، shadowing، مرجع، خروج من Block).
   - **Syntax Tree (`SyntaxView.tsx`)**: عند انتهاء الـ Symbol Table، ينتقل تلقائياً ويرسم الـ **Parse Tree (CST)** **نود بـ نود** (`filterTreeByIds` بترتيب pre-order).
   - **Pipeline Summary (`PipelineSummaryView.tsx`)**: بعد رسم آخر نود، ينتقل تلقائياً لملخص المسار الكامل مع كود الـ **TAC** ويُنهي التشغيل التلقائي.

---

## 4. نقاط جاهزة لشرح المشروع للدكتور

- **لماذا لم نستخدم Left Recursion؟**
  لأن `E → E + T` تسبب infinite recursion في الـ top-down parser، لذلك حوّلناها إلى `E → T E'` و `E' → + T E' | - T E' | ε` (Ch. 4.3.3).
- **كيف عالجنا الـ Dangling-Else؟**
  باستخدام القاعدة `stmt → if ( expr ) stmt else_part` و `else_part → else stmt | ε` مع قاعدة فك غموض حتمية (Disambiguating Rule) داخل `parser.ts`: عند وجود `else` كـ lookahead نختار دائماً `else_part → else stmt`، وبسبب الـ Recursion (Call Stack) ترتبط الـ `else` تلقائياً بأقرب `if` مفتوحة بنفس سلوك C و Java.
- **كيف تعمل الـ Nested Scopes والـ Shadowing؟**
  بكلاس `Env` حيث كل Block `{ ... }` ينشئ جدولاً جديداً بمؤشر `prev` يشير إلى الـ Block الأب. عند البحث (`get`) نبدأ من الجدول الداخلي ونصعد للخارج عبر `prev`، فمتغير `bool y` الداخلي يُخفي (shadows) `char y` الخارجي دون استبداله.
- **ما الفرق بين Parse Tree (CST) و AST؟**
  الـ CST تمثل كل قاعدة حرفياً (`E'`, `T'`, `ε`, `;`, `()`), بينما الـ AST تحتفظ بالمعنى والعمليات فقط، وهي التي يعتمد عليها `tac.ts` لتوليد الـ Three-Address Code.
- **كيف تم قبول `int x = 6;`؟**
  وسّعنا قاعدة التعريف لتصبح `decl → type id init_opt ;` مع `init_opt → = expr | ε`، ولو وُجدت قيمة ابتدائية يتم توليد تعليمة TAC لها مثل `x = 6`.

---

## 5. تشغيل المشروع محلياً

```bash
npm install
npm run dev
```

ولبناء نسخة الإنتاج:

```bash
npm run build
```

