"use client";
// pages/pay.tsx
import { useEffect, useState } from "react";
import * as fcl from "@onflow/fcl";

// ---------- FCL CONFIG (TESTNET) ----------
fcl
  .config()
  .put("app.detail.title", "Flow Pay Link")
  .put("app.detail.icon", "https://fav.farm/⚡") // any small icon URL
  .put("accessNode.api", "https://rest-testnet.onflow.org")
  .put("discovery.wallet", "https://fcl-discovery.onflow.org/testnet/authn")
  // Address mapping for imports in Cadence (testnet values):
  .put("0xFungibleToken", "0x9a0766d93b6608b7")
  .put("0xFlowToken", "0x7e60df042a9c0868");
// Docs: config & endpoints. :contentReference[oaicite:4]{index=4}

const RECIPIENT = process.env.NEXT_PUBLIC_FLOW_RECIPIENT!;
const AMOUNT = process.env.NEXT_PUBLIC_FLOW_AMOUNT!;

// Standard FLOW transfer using FungibleToken/FlowToken
const CADENCE = `
  import FungibleToken from 0xFungibleToken
  import FlowToken from 0xFlowToken

  transaction(recipient: Address, amount: UFix64) {
    let sentVault: @FungibleToken.Vault

    prepare(signer: AuthAccount) {
      let vaultRef = signer.borrow<&FlowToken.Vault>(from: /storage/flowTokenVault)
        ?? panic("Sender has no FlowToken Vault")
      self.sentVault <- vaultRef.withdraw(amount: amount)
    }

    execute {
      let receiver = getAccount(recipient)
        .getCapability(/public/flowTokenReceiver)
        .borrow<&{FungibleToken.Receiver}>()
        ?? panic("Recipient has no FlowToken receiver")
      receiver.deposit(from: <- self.sentVault)
    }
  }
`;
// Contracts/addresses ref: FlowToken + FungibleToken. :contentReference[oaicite:5]{index=5}

export default function Pay() {
  const [user, setUser] = useState<any>(null);
  useEffect(() => fcl.currentUser.subscribe(setUser), []);

  const doPay = async () => {
    if (!user?.addr) await fcl.authenticate();

    const txId = await fcl.mutate({
      cadence: CADENCE,
      args: (arg, t) => [
        arg(RECIPIENT, t.Address),
        arg(AMOUNT, t.UFix64),
      ],
      proposer: fcl.authz,
      payer: fcl.authz,
      authorizations: [fcl.authz],
      limit: 200,
    }); // fcl.mutate is the high-level tx API. :contentReference[oaicite:6]{index=6}

    await fcl.tx(txId).onceSealed(); // wait for confirmation
    alert(`Sent! Tx: ${txId}`);
  };

  return (
    <main style={{display:"grid",placeItems:"center",minHeight:"70vh"}}>
      <div style={{maxWidth:520}}>
        <h1>Send {AMOUNT} FLOW to {RECIPIENT}</h1>
        <p>Wallet: {user?.addr ?? "Not connected"}</p>
        <button onClick={doPay} style={{padding:12,fontSize:16}}>
          {user?.addr ? "Pay Now" : "Connect & Pay"}
        </button>
      </div>
    </main>
  );
}
