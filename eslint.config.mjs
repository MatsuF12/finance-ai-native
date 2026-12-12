import tseslint from "typescript-eslint";

// Inside apps/*/src, a domain or infra folder is imported only through its index.ts,
// unless the importer lives in that same folder.
const UNITS = new Set(["domains", "infra"]);

const indexOnlyImports = {
  meta: {
    type: "problem",
    messages: { deep: "Import {{unit}} only through its index.ts." },
  },
  create(context) {
    const owner = /\/src\/((?:domains|infra)\/[^/]+)\//.exec(context.filename)?.[1];
    const check = (node) => {
      const source = node.source?.value;
      if (typeof source !== "string" || !source.startsWith("@/")) return;

      const [top, name, ...rest] = source.slice(2).split("/");
      if (!UNITS.has(top ?? "") || rest.length === 0) return;
      if (rest.length === 1 && rest[0] === "index") return;

      const unit = `${top}/${name}`;
      if (unit === owner) return;
      context.report({ node, messageId: "deep", data: { unit } });
    };
    return {
      ImportDeclaration: check,
      ExportNamedDeclaration: check,
      ExportAllDeclaration: check,
      ImportExpression: check,
    };
  },
};

export default tseslint.config(
  {
    ignores: ["**/node_modules/**", "**/.next/**", "**/dist/**", "**/.wrangler/**", "**/next-env.d.ts"],
  },
  ...tseslint.configs.recommended,
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["**/domains/*/*", "!**/domains/*/index"],
              message: "Import a domain only through its index.ts.",
            },
            {
              group: ["**/infra/*/*", "!**/infra/*/index"],
              message: "Import an infra adapter only through its index.ts.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["apps/*/src/**/*.{ts,tsx,mts}"],
    plugins: { "finance-ai": { rules: { "index-only": indexOnlyImports } } },
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [{ group: ["./*", "../*"], message: "use @/ alias" }],
        },
      ],
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "ImportExpression > Literal[value=/^\\.\\.?\\//], CallExpression[callee.object.name='vi'][arguments.0.value=/^\\.\\.?\\//]",
          message: "use @/ alias",
        },
      ],
      "finance-ai/index-only": "error",
    },
  },
);
