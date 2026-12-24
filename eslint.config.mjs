import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const eslintConfig = [
  { ignores: [".next/**", "extension/**", "next-env.d.ts", "node_modules/**"] },
  ...nextCoreWebVitals,
  ...nextTypescript,
  {
    rules: {
      // Company logos come from outside services and must not be proxied through this app.
      "@next/next/no-img-element": "off",
      // Only matters with React Compiler, which this app doesn't use.
      "react-hooks/incompatible-library": "off",
    },
  },
];

export default eslintConfig;
