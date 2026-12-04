import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// eslint-config-next 16 ships flat configs; the old FlatCompat setup crashed
// ("Converting circular structure to JSON"), so linting silently never ran.
const eslintConfig = [
  ...nextVitals,
  ...nextTs,
  { ignores: [".next/**", "node_modules/**", "out/**", "build/**", "next-env.d.ts"] },
];

export default eslintConfig;
