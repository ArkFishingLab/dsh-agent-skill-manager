/**
 * Ambient declarations for DSH Host builtins injected at runtime.
 *
 * These globals are provided by the DSH host to a dynamic plugin's `apply`
 * context (see packages/extensions/cordis-host-runner). They are not imported
 * because the host injects them into the plugin's module scope before `apply`
 * runs. Declaring them here lets `tsc` typecheck the host half without the
 * full DSH host type tree.
 */

/** Package-private Client RPC and dynamic Tool registration. */
declare const harness: {
  /** Register a Package-private RPC method callable from the browser half. */
  handle(
    method: string,
    handler: (args: unknown) => unknown | Promise<unknown>,
  ): () => void
  /** Define a model-visible dynamic Tool. */
  defineTool(definition: unknown): unknown
  /** Register a Tool on a context; returns its disposer. */
  registerTool(ctx: unknown, tool: unknown): () => void
}

/** Package-tagged Host logging. */
declare const console: {
  log(...values: unknown[]): void
  error(...values: unknown[]): void
}
