/** @type {import("prettier").Options} */
module.exports = {
  printWidth: 90,
  arrowParens: "avoid",
  overrides: [
    {
      files: "*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}",
      options: {
        tabWidth: 4,
      },
    },
    {
      files: "settings.json",
      options: {
        printWidth: 100,
      },
    },
  ],
};
