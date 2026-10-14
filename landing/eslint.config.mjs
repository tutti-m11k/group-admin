import nextConfig from "eslint-config-next";

export default [
  {
    ignores: [".next/**", "node_modules/**", "dist/**", "out/**"],
  },
  ...nextConfig,
  {
    rules: {
      "import/no-anonymous-default-export": "off",
    },
  },
];
