# Salaro

> Built with Arc Studio - money-powered apps in minutes

Project memory for Salaro. Draft and plan: `docs/payroll-draft.md`.

## What This App Does

Salaro lets a company pay many people at once in USDC or EURC on Arc Testnet. The company builds a payroll table (by hand or CSV), previews totals per currency, and pays each currency in one transaction. If any payment in a batch fails, the whole batch for that currency is cancelled. Receipts are kept in the browser per wallet and can be exported as CSV.

## Tech Stack

- Frontend: React, Vite, TypeScript, Tailwind CSS
- Web3: wagmi v2, viem v2, ConnectKit (injected wallet)
- Contracts: Solidity 0.8.28 + Foundry. Source in `contracts/`.
- Chain: Arc Testnet (Chain ID 5042002)
- Tokens: USDC `0x3600000000000000000000000000000000000000` (6 decimals, from `@/onchain-facts`), EURC `0x89B50855Aa3bE2F677cD6303Cec089B5F319D72a` (6 decimals, symbol and decimals confirmed onchain)

## Deployed Contracts

- PayrollDisperser (Arc Testnet): `0x10769423c4f3596c0361408a8dedbe4534201481`, tx `0x8f07b3ebe1e30ca8247903743383ba782684cd525075019c0a869c9d1edc27e3`. No owner, no admin, no fees, never holds funds. `disperse(token, recipients, amounts, referenceId)` pulls tokens straight from the payer to each recipient; any failure reverts the whole batch. Max 200 recipients per call. Security review (balanced) came back clean; no unit tests or fork tests were run.

## Key Files

- `src/App.tsx` - page composition and tabs
- `src/components/` - Header, BalanceCards, PayrollTable, PayPanel, History
- `src/hooks/usePayrollRun.ts` - approve then disperse, per currency, with retry of failed currencies
- `src/hooks/useTokenData.ts` - ERC-20 balances and allowances
- `src/components/EmployeePage.tsx`, `SendForm.tsx` - employee tab: received pay and send USDC/EURC
- `src/hooks/useReceived.ts`, `src/lib/received.ts` - scan `Payment` events for the connected wallet in 9,000-block chunks (the RPC rejects 10,000+), cached in localStorage and resumable
- `src/hooks/useHistory.ts` - payroll history in localStorage per wallet
- `src/lib/salaro.ts` - chain, tokens, contract address and ABI
- `src/lib/payroll.ts` - row validation, CSV import and export, history types
- `contracts/PayrollDisperser.sol` - batch payment contract

## Decisions

- One paying wallet. No multisig yet.
- All-or-nothing per currency. A payroll with two currencies is two transactions; one can succeed while the other fails, and the UI offers a retry of only the failed one.
- UI limit is 100 recipients per currency per run. The contract allows 200. Gas for large batches is not measured yet.
- Approve is exact (the batch total), never unlimited.
- Employee page reads events from `DEPLOY_BLOCK` (78986426, the deploy tx block). Scan is untested against a real payment (none sent yet). Only USDC and EURC payments are shown. Max for USDC keeps back twice the estimated gas fee.
- Not done yet: bridge to other chains, cash-out, in-app USDC/EURC swap (the swap route on Arc Testnet is unverified), scheduled payroll, multisig approval, recipient-side page.

## To Run

```bash
bun install
bun run dev
```
