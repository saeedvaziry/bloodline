# Releasing

Push a tag. The workflow builds, signs, notarizes and publishes the release, and installed apps update from it.

```sh
git tag v1.0.0
git push origin v1.0.0
```

You can also run the **Release** workflow by hand and type the version.

## Credentials

On a Mac with the Developer ID certificate, [`masg`](https://github.com/saeedvaziry/masg) sets all of them but the two for Sparkle.

Set these in the repository under Settings → Secrets and variables → Actions.

| Secret | Value |
|---|---|
| `DEVELOPER_ID_APPLICATION_CERTIFICATE` | Developer ID Application certificate and key, as a base64 `.p12` file |
| `DEVELOPER_ID_APPLICATION_PASSWORD` | Password of the `.p12` file |
| `KEYCHAIN_PASSWORD` | Any random text |
| `APPLE_ID` | Apple Account email |
| `APPLE_TEAM_ID` | Apple Developer team ID |
| `APPLE_APP_SPECIFIC_PASSWORD` | App-specific password from account.apple.com |
| `SPARKLE_PRIVATE_ED_KEY` | Sparkle private key |

| Variable | Value |
|---|---|
| `SPARKLE_PUBLIC_ED_KEY` | Sparkle public key |

## Sparkle keys

The key pair is in the maintainer's login keychain, under the account `bloodline`. To print the public key, or to export the private key to a file:

```sh
mise install
cd "$(mise where github:sparkle-project/Sparkle)/bin"
./generate_keys --account bloodline -p
./generate_keys --account bloodline -x sparkle.key
```

Delete `sparkle.key` after use. Never change the key pair after the first release: installed apps reject updates signed with another key.
