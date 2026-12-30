declare module '@babel/standalone' {
  export interface BabelTransformOptions {
    filename?: string;
    presets?: Array<string | [string, Record<string, unknown>]>;
    plugins?: Array<string | [string, Record<string, unknown>]>;
  }
  export interface BabelTransformResult {
    code?: string | null;
  }
  export function transform(code: string, options?: BabelTransformOptions): BabelTransformResult;
}
