import nextConfig from "eslint-config-next";

export default [
  {
    ignores: [".next/**", "node_modules/**", "dist/**", "out/**"],
  },
  ...nextConfig,
  {
    rules: {
      "react/no-unescaped-entities": "off",
      "import/no-anonymous-default-export": "off",
    },
  },
];
