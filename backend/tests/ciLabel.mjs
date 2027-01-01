// Only the CI runner adds a unique cleanup label. Existing local suites work unchanged.
const label = process.env.EVENTLENS_CI_LABEL;
export const testLabel = label && /^eventlens\.ci=[a-f0-9-]{36}$/.test(label) ? ["--label", label] : [];
