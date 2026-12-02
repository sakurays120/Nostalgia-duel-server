const { pathsToModuleNameMapper } = require("ts-jest");
const { compilerOptions } = require("./tsconfig");

// This is the GOAT rule-1 server: tests default to the goat profile, matching
// the runtime default in src/config. Suites that exercise the 2011 fixtures
// set NOSTALGIA_PROFILE=2011 explicitly.
process.env.NOSTALGIA_PROFILE ??= "goat";

module.exports = {
	preset: "ts-jest",
	testEnvironment: "node",
	modulePaths: [compilerOptions.baseUrl],
	moduleNameMapper: pathsToModuleNameMapper(compilerOptions.paths),
	roots: ["<rootDir>/src"],
	testPathIgnorePatterns: [
		"/src/evolution-types/src/.*Postgres\\.integration\\.test\\.ts$",
		"/src/shared/stats/usage/infrastructure/postgres/.*\\.integration\\.test\\.ts$",
		"/src/shared/stats/usage/UsagePipeline\\.integration\\.test\\.ts$",
	],
	maxWorkers: "50%",
	transform: {
		"^.+\\.tsx?$": ["ts-jest", { tsconfig: "tsconfig.test.json" }],
	},
};
