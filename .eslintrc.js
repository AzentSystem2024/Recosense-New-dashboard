module.exports = {
  "root": true,
  "ignorePatterns": [
    "projects/**/*"
  ],
  'plugins': ['@typescript-eslint'],
  'parser': '@typescript-eslint/parser',
  "overrides": [
    {
      "files": [
        "*.ts"
      ],
      "parserOptions": {
        "tsconfigRootDir": __dirname,
        "project": [
          "./tsconfig.json"
        ],
        "createDefaultProgram": true
      },
      "extends": [
        "plugin:@angular-eslint/recommended",
        "plugin:@angular-eslint/template/process-inline-templates"
      ],
      "rules": {
        // Added to the recommended preset in angular-eslint 19/20. Disabled to keep the
        // NgModule + constructor-injection style; enable when migrating to standalone/inject().
        "@angular-eslint/prefer-inject": "off",
        "@angular-eslint/prefer-standalone": "off",
        "@typescript-eslint/member-ordering": [
          "error",
          {
            "default": {
              "memberTypes": [
                "public-decorated-field",
                "protected-decorated-field",
                "private-decorated-field",
                "public-decorated-method",
                "protected-decorated-method",
                "private-decorated-method",
                "field",
                "constructor",
                "static-method",
                "instance-method",
                "abstract-method"
              ]
            }
          }
        ]
      }
    },
    {
      "files": [
        "*.html"
      ],
      "extends": [
        "plugin:@angular-eslint/template/recommended"
      ],
      "rules": {}
    }
  ]
}
