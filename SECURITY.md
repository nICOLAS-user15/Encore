# Security

Encore has no server: all data lives in the device's IndexedDB, and the app sends nothing over the network.
Even so, if you find a vulnerability (for example in backup import or in the service worker),
**do not open a public issue**: use "Report a vulnerability" in the repository's _Security_ tab on GitHub.

## Data privacy

- The backup (`encore-backup-*.json`) is plain text, with no encryption. Keep it the way you would keep any personal data.
- Importing a backup **adds or updates** data, or replaces everything on the device if you choose that and confirm it. Either way, every record is validated: wrong types, absurd values (impossible dates, loads over 1,000 kg, unsafe ids) and files over 20 MB are rejected, and rows pointing at records that exist nowhere are skipped.
- The site is served with an enforced Content-Security-Policy (in `vercel.json`): the app loads nothing from other origins and cannot send data anywhere.
