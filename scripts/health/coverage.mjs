// Preserve suite failure independently of whether Node printed coverage percentages.
export function coverageSummary(output, exitCode) {
  const match = /all files\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)/.exec(output)
  return {
    measured: !!match,
    exitCode,
    testsPassed: exitCode === 0,
    ...(match
      ? { linePercent: +match[1], branchPercent: +match[2], functionPercent: +match[3] }
      : { note: 'coverage summary not found in test output' })
  }
}
