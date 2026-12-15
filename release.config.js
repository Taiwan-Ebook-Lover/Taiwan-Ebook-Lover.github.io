module.exports = {
  branches: ['main'],
  preset: 'conventionalcommits',
  plugins: [
    [
      '@semantic-release/commit-analyzer',
      {
        releaseRules: [
          // A commit that matches any rule here skips the default rules, so
          // without this line a breaking `fix` would only be a patch.
          { breaking: true, release: 'major' },
          { revert: true, release: 'patch' },
          { type: 'feat', release: 'minor' },
          { type: 'fix', release: 'patch' },
          { type: 'perf', release: 'patch' },
          { type: 'refactor', release: 'patch' },
          { type: 'build', release: 'patch' },
          { type: 'revert', release: 'patch' },
          { type: 'chore', scope: 'deps', release: 'patch' },
          { type: 'chore', scope: 'deps-dev', release: 'patch' },
        ],
      },
    ],
    [
      '@semantic-release/release-notes-generator',
      {
        presetConfig: {
          // Every type that causes a Release needs a visible section here,
          // otherwise its Release gets empty notes.
          types: [
            { type: 'feat', section: 'Features' },
            { type: 'fix', section: 'Bug Fixes' },
            { type: 'perf', section: 'Performance Improvements' },
            { type: 'refactor', section: 'Code Refactoring' },
            { type: 'build', section: 'Build System' },
            { type: 'revert', section: 'Reverts' },
            { type: 'chore', scope: 'deps', section: 'Dependencies' },
            { type: 'chore', scope: 'deps-dev', section: 'Dependencies' },
            { type: 'chore', hidden: true },
            { type: 'ci', hidden: true },
            { type: 'docs', hidden: true },
            { type: 'style', hidden: true },
            { type: 'test', hidden: true },
          ],
        },
      },
    ],
    '@semantic-release/github',
    [
      '@semantic-release/exec',
      {
        // Also runs with `--dry-run`, which the release workflow uses to name the build.
        verifyReleaseCmd: 'echo "next-version=${nextRelease.version}" >> "$GITHUB_OUTPUT"',
        // Runs only after the GitHub Release exists. The release workflow
        // deploys when this output is set.
        publishCmd: 'echo "version=${nextRelease.version}" >> "$GITHUB_OUTPUT"',
      },
    ],
  ],
};
