# Stellar TimeLock

Non-custodial time-lock vault wallet for Android, built on Stellar/Soroban.

This repository is the **public security and legal reference** for the Stellar TimeLock Android app. It does **not** contain the application source code; the wallet app and its backend are not open source. Published Soroban contract source (HTLC and Flexible Vesting, GPL-3.0) is in [stellartimelock-contracts](https://github.com/stellartimelock/stellartimelock-contracts). The XLM Vault, Advanced Vaults, Multi-Asset Vault and dual-approval vault source is not published yet because the original source could not be recovered. What is published here supports verification that the app is non-custodial, transparent about on-chain interactions (contract IDs), and clear about privacy, terms, and disclosures — including security modules/excerpts and documentation.

## Key Features

- **Standard Time-Lock** — Lock XLM until a chosen unlock date enforced by Soroban smart contracts
- **Cooling-Off** — Advanced vaults with a cooling-off period before funds can move
- **Vesting Schedule** — Release funds over time according to a defined schedule
- **Dead Man's Switch** — Check-in cadence with beneficiary release if missed (early access)
- **Multi-Sig** — Require multiple approvals before funds move (early access)
- **HTLC** — Hash time-locked contracts for atomic-style swaps (early access)
- **Multi-Asset Support** — Time-lock vaults for Stellar assets beyond native XLM
- **Swap** — Optional on-device signed swaps via third-party partners

## Landing Site

- **`landing/`** — static site ready for GitHub Pages (or any static host). See [`landing/README.md`](./landing/README.md).

## Google Play

StellarTimeLock V2 is live on Google Play as `com.stellartimelock.v2`, updated 30 November 2026, mainnet only.

[StellarTimeLock V2 on Google Play](https://play.google.com/store/apps/details?id=com.stellartimelock.v2)

## Protection Standard

StellarTimeLock Protection Standard, version 1.0 (December 2026): [stellartimelock.com/protection-standard](https://stellartimelock.com/protection-standard/)

A saved destination is one record with three fields: address, memo, and type (`exchange` or `private`). All three are saved together or not at all. Editing the address or the memo clears the record. A send to type exchange with an empty memo is refused before signing.

- Rule 1 (one record): In V2. https://stellartimelock.com/protection-standard/#one-record
- Rule 2 (exchange requires memo on save): live for Stellar (XLM/USDC) addresses; in V2 for XRP destination tags. https://stellartimelock.com/protection-standard/#exchange-memo
- Rule 3 (editing one clears both): In V2. https://stellartimelock.com/protection-standard/#editing-clears-both
- Rule 4 (blocked before signing): live for Stellar XLM sends; in V2 for USDC and XRP. https://stellartimelock.com/protection-standard/#blocked-before-signing
- Record structure: In V2. In V2 means built into the V2 app on 9 December 2026; it reaches Google Play with the next V2 update after the 30 November listing. https://stellartimelock.com/protection-standard/#protection-standard-record

## Mainnet Contract Addresses

| Contract | Address |
| --- | --- |
| XLM Vault | `CCWDMIPD4ZTTIV5LR53PD325MS6VRGF3WJEJRKNCIKK3G7H6AXJ3UE4F` |
| Advanced Vaults (Cooling-Off, Vesting, Dead Man's Switch) | `CAPXQVGAD2TZNEDKZZDX3YKUBHQ2UI2XDI5AND6Z35D2YY2NZ7AJV6LM` |
| Multi-Asset Vault | `CBKOYL6BHVCHB4DJFVNHLGJKLCIFVRRRDVN2NRWX6TKRHQJQZQHPCACV` |
| Multi-Sig (Dual Approval) Vault | Per-vault instances from WASM `703fc35c4823b3becf7ae010e2951da1e4a259d5ec46dd2b85edc7b0151b71c5` |
| HTLC | `CDPWT5VY4YFBUKUTZ7LKQNQ3FVJE5VSKJJD4LFBLUY4VSYYSHKAUTRCH` |
| Flexible Vesting (in the V2 app from the 7 December 2026 build) | `CDEJCL7RKXZB7QUR7U57WSRKGBICVZWSI3LJ3EYF2AMDINRGQ7GEU63I` |

Verify on [Stellar Expert](https://stellar.expert/explorer/public):

- [XLM Vault](https://stellar.expert/explorer/public/contract/CCWDMIPD4ZTTIV5LR53PD325MS6VRGF3WJEJRKNCIKK3G7H6AXJ3UE4F)
- [Advanced Vaults](https://stellar.expert/explorer/public/contract/CAPXQVGAD2TZNEDKZZDX3YKUBHQ2UI2XDI5AND6Z35D2YY2NZ7AJV6LM)
- [Multi-Asset Vault](https://stellar.expert/explorer/public/contract/CBKOYL6BHVCHB4DJFVNHLGJKLCIFVRRRDVN2NRWX6TKRHQJQZQHPCACV)
- [HTLC](https://stellar.expert/explorer/public/contract/CDPWT5VY4YFBUKUTZ7LKQNQ3FVJE5VSKJJD4LFBLUY4VSYYSHKAUTRCH)
- [Flexible Vesting](https://stellar.expert/explorer/public/contract/CDEJCL7RKXZB7QUR7U57WSRKGBICVZWSI3LJ3EYF2AMDINRGQ7GEU63I)

## Network

- **Default Soroban RPC:** `https://rpc.ankr.com/stellar_soroban` (user-overridable in the app)
- **Horizon:** `https://horizon.stellar.org`

## Security Disclosure

The app communicates with:

1. The Stellar Soroban RPC (default: Ankr)
2. Optional third-party swap partner APIs (when the swap feature is used)

There is:

- No analytics
- No tracking
- No cloud storage of wallet data by StellarTimeLock, LLC

All wallet data stays on-device. Encryption uses AES-256-CBC with HMAC-SHA256 (seed-derived / device-protected key material via Android Keystore / SecureStore). Optional biometric unlock is available where supported. Private keys and seed phrases never leave the device.

Source code excerpts for independent review are available in the app under **Settings → Audit Our Security Code**, and related modules/docs are referenced in this repository. The wallet app and its backend are not open source. Published contract source is in [stellartimelock-contracts](https://github.com/stellartimelock/stellartimelock-contracts).

See [SECURITY.md](./SECURITY.md) for vulnerability reporting and the security model.

## Legal

| Document | File |
| --- | --- |
| Privacy Policy | [privacy.md](./privacy.md) |
| Terms of Service | [terms.md](./terms.md) |
| Legal & Disclosures | [disclosures.md](./disclosures.md) |

## License

Published security modules/excerpts and documentation in this repository are licensed under the [Apache License 2.0](./LICENSE) where indicated. The Stellar TimeLock Android app and its backend are not open source. Published contract source in [stellartimelock-contracts](https://github.com/stellartimelock/stellartimelock-contracts) is GPL-3.0.

Copyright © StellarTimeLock, LLC.

## Contact

**StellarTimeLock@gmail.com**

Website: [https://stellartimelock.com](https://stellartimelock.com)
