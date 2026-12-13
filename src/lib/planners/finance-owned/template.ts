// Adapt only the owned response. Fail closed if a future base template moves a hook.
export function enhanceFinanceTemplate(source: string, bridge: string, script: string, styles: string, chart: string | null) {
  function replaceOnce(pattern: RegExp, replacement: string) {
    const matches = source.match(pattern);
    if (matches?.length !== 1) throw new Error(`Unexpected finance template hook: ${pattern.source}`);
    source = source.replace(pattern, () => replacement);
  }

  if (chart) {
    replaceOnce(/<script src="\/api\/planner-assets\/chart\.umd\.js"><\/script>/g,
      `<script>${chart.replace(/<\/script/gi, "<\\/script")}\n</script>`);
  }
  // Chromium blocks autofocus in a sandboxed subframe, even in a hidden dialog.
  source = source.replace(/(<input\b[^>]*\bid="af-amount"[^>]*?)\s+autofocus(?=[\s>])/g, "$1");
  replaceOnce(/<head>/g, `<head>${bridge}`);
  replaceOnce(/<\/head>/g, `<style>${styles}</style></head>`);
  replaceOnce(/<div id="data-path-bar">[^<]*<\/div>/g, "");
  replaceOnce(/\bapplyRecurringTransactions\(\);/g, ""); // host runs catch-up only after hydrated ready
  replaceOnce(/const budgetTotal = budgets\.reduce\([^;]+;\s*const reference = budgetTotal > 0 \? budgetTotal : income;/g,
    "const reference = income;");
  replaceOnce(/\$\{reference > 0 \? \(budgetTotal[^\n]+? : ''\}/g,
    "${reference > 0 ? 'Przychody: ' + PLN(reference) : 'Dodaj przychód, aby porównać prognozę.'}");
  replaceOnce(/\$\{budgetTotal>0\?'budżet':'przychody'\}/g, "przychody");

  // Both entry points keep the original transaction and goal update code.
  for (const prefix of ["tm", "qt"]) {
    const input = (field: string) => `document.getElementById('${prefix}-${field}').value`;
    const original = `const desc = ${input("desc")}.trim();`;
    if (!source.includes(original)) throw new Error(`Missing ${prefix} description field`);
    source = source.replace(original, `const desc = ${input("desc")}.trim() || category;`);
  }
  replaceOnce(/<\/body>/g, `<script>${script}</script></body>`);
  return source;
}
