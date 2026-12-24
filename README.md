# Salaro

Salaro lets a company pay many people at once in USDC or EURC on Arc Testnet. Build a payroll table or import a CSV, preview the totals, and pay each currency in a single transaction. If any payment in a batch fails, none of that batch is paid.

Built with [Arc Studio](https://studio.arc.io)

## Features

- Connect the company wallet and see USDC and EURC balances.
- Add recipients by hand or import a CSV (name, address, amount, token).
- Per-row checks for invalid addresses, bad amounts and duplicates.
- Preview of totals per currency, with a warning when the balance is short.
- One transaction per currency, with an optional payroll period label saved with the receipt.
- Receipts with explorer links, kept in this browser per wallet, exportable as CSV.

### Employee page ("Nhân viên" tab)

- Connect the wallet that receives pay to see every USDC and EURC payment sent to it through Salaro, newest first.
- Each payment shows the date, the payroll period label (if the company set one), the paying wallet, the amount and a receipt link to the explorer.
- Totals received per currency.
- History is read from the Salaro contract's onchain events, starting from the block where the contract was deployed, so it does not depend on the company's browser. Results are cached in this browser per wallet, and later visits only scan new blocks. "Refresh" checks for new payments; "Quét lại từ đầu" clears the cache and rescans.
- The first scan can take a little while because the network only serves limited block ranges per request. If it is interrupted, retrying continues from where it stopped.
- Only USDC and EURC payments are listed.
- Send money: send USDC or EURC from your wallet to another wallet on Arc Testnet. You review the amount and full address before confirming. "Tối đa" fills your full balance; for USDC it keeps a small amount back to pay the network fee, since fees on Arc are paid in USDC.
- Not included yet: moving money to another blockchain (bridge) and cashing out to a bank. Employees can send stablecoins to an exchange or service that supports them.

## Tech stack

React, Vite, TypeScript, Tailwind CSS, wagmi, viem, ConnectKit, Solidity (Foundry).

## Development

Prerequisites: [Bun](https://bun.sh) and, for the contract, [Foundry](https://getfoundry.sh).

```bash
bun install
bun run dev        # start the app on port 5173
bunx vite build    # production build
bun run check      # lint and typecheck
forge build        # compile the contract
```

Environment variables: None.

The app talks to the Salaro payment contract deployed on Arc Testnet. Its address and deployment block are set in `src/lib/salaro.ts`; update them if you redeploy the contract.

You need an injected browser wallet on Arc Testnet with test USDC (and EURC to pay in EURC).
