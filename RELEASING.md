# Versions and releases

Every update that adds something gets a new version number and a release on GitHub that says what's new.

## Which number goes up

| Change | Example |
| --- | --- |
| **Something new** people can see or use: the middle number goes up and the last one goes back to 0 | 0.10.0 → 0.11.0 |
| **Only a fix**, nothing new: the last number goes up | 0.11.0 → 0.11.1 |
| **Ready for everyone**: 1.0.0, once the app has been tested and its owner says so | 0.14.0 → 1.0.0 |

The numbers are counted, not decimals, so 0.10.0 comes after 0.9.0. New voice clips alone don't need a version. They go into the notes of the next one.

## Make a release

1. Run `npm version 0.11.0 --no-git-tag-version` with the new number. It changes `package.json` and `package-lock.json`.
2. Add the version at the top of `CHANGELOG.md`, like the ones below it: `## 0.11.0: A short title`, one sentence, then **What's new**, **Fixed** and **Good to know**, whichever apply. Write it for the people who use the board, not for developers.
3. Run `npm test`. It fails if the two numbers differ.
4. Commit this together with the update, and push to `main`.
5. On the owner's computer: `git pull --rebase --autostash`, then `npm run release`. It tags the new version on GitHub and opens a page with a link to the release form, already filled in.
6. Press **Publish release** at the end of GitHub's page.

`npm run release` finds every version in `CHANGELOG.md` that has no release yet, so nothing is lost if a step waits for another day. Running it twice does no harm.

Claude can do steps 1 to 4. Steps 5 and 6 are the owner's, because Claude's access to GitHub doesn't include tags and releases.

## Older versions

0.3.0 to 0.8.0 were numbered afterwards, on December 29, 2026. The code of those versions, and of 0.9.0, still says 0.3.0 in `package.json`.
