/**
 * Sanitizes JavaScript code inside <script> tags or app.js by stripping
 * accidental TypeScript syntax (such as `as HTMLElement`, `as any`, `: string`,
 * `interface`, `type`, or `!.` assertions) so browsers can execute it natively without syntax errors.
 */
export function sanitizeScriptTypeScript(code: string): string {
  if (!code || typeof code !== 'string') return code;
  let clean = code;

  // 1. Strip "as [A-Za-z0-9_<>|[\]]+" type assertions safely (skipping import/export lines):
  clean = clean
    .split('\n')
    .map(line => {
      if (/^\s*(import|export)\b/.test(line)) return line;
      return line.replace(
        /\s+as\s+[A-Za-z0-9_<>|[\]]+(?:\s*\|\s*[A-Za-z0-9_<>|[\]]+)*/g,
        ''
      );
    })
    .join('\n');

  // 2. Strip non-null assertions:
  // e.g. canvas!.getContext -> canvas.getContext, arr![0] -> arr[0], fn!() -> fn()
  clean = clean.replace(/!(\s*\.)/g, '$1');
  clean = clean.replace(/!(\s*\()/g, '$1');
  clean = clean.replace(/!(\s*\[)/g, '$1');

  // 3. Strip trailing ! assertion before comma, semicolon, or closing paren/bracket
  clean = clean.replace(/([a-zA-Z0-9_$\)\]])!(?=\s*[,;\)\]])/g, '$1');

  // 4. Strip primitive / DOM type annotations in variable declarations or parameters:
  clean = clean.replace(
    /:\s*(string|number|boolean|any|unknown|void|never|object|HTMLElement|HTMLCanvasElement|HTMLInputElement|HTMLButtonElement|HTMLDivElement|CanvasRenderingContext2D|MouseEvent|KeyboardEvent|PointerEvent|Event)(\[\])?(?=\s*[,=\);])/g,
    ''
  );

  // 5. Strip function return type annotations:
  clean = clean.replace(
    /\)\s*:\s*(void|boolean|number|string|any|unknown|never|HTMLElement|HTMLCanvasElement)\s*\{/g,
    ') {'
  );

  // 6. Strip prefix generic casts:
  clean = clean.replace(/<[A-Za-z0-9_$]+>([a-zA-Z0-9_$]+\()/g, '$1');

  return clean;
}
