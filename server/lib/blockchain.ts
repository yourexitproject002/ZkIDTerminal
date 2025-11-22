import { Connection, PublicKey, LAMPORTS_PER_SOL, Keypair, Transaction, SystemProgram, sendAndConfirmTransaction } from "@solana/web3.js";
import { generateMnemonic as genMnemonic, mnemonicToSeedSync, validateMnemonic as validMnemonic } from "@scure/bip39";
import { wordlist } from "@scure/bip39/wordlists/english.js";
import { HDKey } from "@scure/bip32";
import { encrypt, decrypt, deriveKey, type EncryptedData } from "./crypto";
import nacl from "tweetnacl";

export const SOLANA_RPC_URL = process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";
const connection = new Connection(SOLANA_RPC_URL, "confirmed");

// ============================================================================
// BIP39 SEED GENERATION
// ============================================================================

export function generateMnemonic(): string {
  return genMnemonic(wordlist, 128); // 12 words
}

export function validateMnemonic(mnemonic: string): boolean {
  return validMnemonic(mnemonic, wordlist);
}

export function mnemonicToSeed(mnemonic: string): Uint8Array {
  return mnemonicToSeedSync(mnemonic);
}

// ============================================================================
// WALLET DERIVATION
// ============================================================================

export interface WalletKeys {
  mnemonic: string;
  seed: Uint8Array;
  privateKey: Uint8Array;
  publicKey: string;
  address: string;
  derivationPath: string;
}

export function deriveSolanaWallet(mnemonic: string, accountIndex: number = 0): WalletKeys {
  const seed = mnemonicToSeed(mnemonic);
  const derivationPath = `m/44'/501'/${accountIndex}'/0'`; // Solana BIP44 path
  
  const hd = HDKey.fromMasterSeed(seed);
  const childKey = hd.derive(derivationPath);
  
  if (!childKey.privateKey) {
    throw new Error("Failed to derive private key");
  }

  const keypair = Keypair.fromSeed(childKey.privateKey.slice(0, 32));
  
  return {
    mnemonic,
    seed,
    privateKey: keypair.secretKey,
    publicKey: keypair.publicKey.toBase58(),
    address: keypair.publicKey.toBase58(),
    derivationPath,
  };
}

export function deriveStarknetWallet(mnemonic: string, accountIndex: number = 0): WalletKeys {
  const seed = mnemonicToSeed(mnemonic);
  const derivationPath = `m/44'/9004'/${accountIndex}'/0/0`; // Starknet BIP44 path
  
  const hd = HDKey.fromMasterSeed(seed);
  const childKey = hd.derive(derivationPath);
  
  if (!childKey.privateKey) {
    throw new Error("Failed to derive private key");
  }

  const privateKeyHex = Buffer.from(childKey.privateKey).toString("hex");
  const publicKeyHex = Buffer.from(childKey.publicKey || new Uint8Array()).toString("hex");
  
  return {
    mnemonic,
    seed,
    privateKey: childKey.privateKey,
    publicKey: publicKeyHex,
    address: `0x${publicKeyHex.slice(-40)}`, // Simplified address derivation
    derivationPath,
  };
}

export function deriveZcashWallet(mnemonic: string, accountIndex: number = 0): WalletKeys {
  const seed = mnemonicToSeed(mnemonic);
  const derivationPath = `m/44'/133'/${accountIndex}'/0/0`; // Zcash BIP44 path
  
  const hd = HDKey.fromMasterSeed(seed);
  const childKey = hd.derive(derivationPath);
  
  if (!childKey.privateKey) {
    throw new Error("Failed to derive private key");
  }

  const privateKeyHex = Buffer.from(childKey.privateKey).toString("hex");
  const publicKeyHex = Buffer.from(childKey.publicKey || new Uint8Array()).toString("hex");
  
  return {
    mnemonic,
    seed,
    privateKey: childKey.privateKey,
    publicKey: publicKeyHex,
    address: `t1${publicKeyHex.slice(0, 34)}`, // Simplified t-address
    derivationPath,
  };
}

// ============================================================================
// WALLET ENCRYPTION
// ============================================================================

export function encryptWalletKeys(
  keys: WalletKeys,
  userPassword: string
): { encryptedSeed: EncryptedData; encryptedPrivateKey: EncryptedData } {
  const seedHex = Buffer.from(keys.seed).toString("hex");
  const privateKeyHex = Buffer.from(keys.privateKey).toString("hex");
  
  const encryptedSeed = encrypt(seedHex, userPassword);
  const encryptedPrivateKey = encrypt(privateKeyHex, userPassword);
  
  return { encryptedSeed, encryptedPrivateKey };
}

export function decryptWalletKeys(
  encryptedSeed: EncryptedData,
  encryptedPrivateKey: EncryptedData,
  userPassword: string
): { seed: Uint8Array; privateKey: Uint8Array } {
  const seedHex = decrypt(encryptedSeed, userPassword);
  const privateKeyHex = decrypt(encryptedPrivateKey, userPassword);
  
  return {
    seed: Uint8Array.from(Buffer.from(seedHex, "hex")),
    privateKey: Uint8Array.from(Buffer.from(privateKeyHex, "hex")),
  };
}

// ============================================================================
// SOLANA BALANCE CHECKING
// ============================================================================

export async function getSolanaBalance(address: string): Promise<number> {
  try {
    const publicKey = new PublicKey(address);
    const balance = await connection.getBalance(publicKey);
    return balance / LAMPORTS_PER_SOL;
  } catch (error) {
    console.error("Error fetching Solana balance:", error);
    return 0;
  }
}

export async function getStarknetBalance(address: string): Promise<number> {
  // For production, integrate with Starknet RPC
  // This is a placeholder that would need actual Starknet integration
  return 0;
}

export async function getZcashBalance(address: string): Promise<number> {
  // For production, integrate with Zcash RPC
  // This is a placeholder that would need actual Zcash integration
  return 0;
}

export async function getBalanceForChain(chain: string, address: string): Promise<number> {
  switch (chain) {
    case "SOL":
      return await getSolanaBalance(address);
    case "STRK":
      return await getStarknetBalance(address);
    case "ZEC":
      return await getZcashBalance(address);
    default:
      throw new Error(`Unsupported chain: ${chain}`);
  }
}

// ============================================================================
// SOLANA TRANSFERS
// ============================================================================

export async function sendSolanaTransfer(
  fromPrivateKey: Uint8Array,
  toAddress: string,
  amount: number
): Promise<string> {
  try {
    const fromKeypair = Keypair.fromSecretKey(fromPrivateKey);
    const toPublicKey = new PublicKey(toAddress);
    
    const transaction = new Transaction().add(
      SystemProgram.transfer({
        fromPubkey: fromKeypair.publicKey,
        toPubkey: toPublicKey,
        lamports: Math.floor(amount * LAMPORTS_PER_SOL),
      })
    );
    
    const signature = await sendAndConfirmTransaction(connection, transaction, [fromKeypair]);
    return signature;
  } catch (error) {
    console.error("Error sending Solana transfer:", error);
    throw error;
  }
}

// ============================================================================
// LIGHT PROTOCOL ZK-COMPRESSED TRANSFERS
// ============================================================================

export async function sendCompressedSolanaTransfer(
  fromPrivateKey: Uint8Array,
  toAddress: string,
  amount: number,
  mintAddress?: string
): Promise<string> {
  try {
    // Import Light Protocol SDK
    const { createRpc } = await import("@lightprotocol/stateless.js");
    const { transfer } = await import("@lightprotocol/compressed-token");
    
    // Setup RPC connection with Helius
    const HELIUS_API_KEY = process.env.HELIUS_API_KEY;
    if (!HELIUS_API_KEY) {
      throw new Error("HELIUS_API_KEY not configured. Please add your Helius API key to enable compressed transfers.");
    }
    
    const RPC_ENDPOINT = `https://mainnet.helius-rpc.com/?api-key=${HELIUS_API_KEY}`;
    const connection = createRpc(RPC_ENDPOINT, RPC_ENDPOINT, RPC_ENDPOINT);
    
    const fromKeypair = Keypair.fromSecretKey(fromPrivateKey);
    const toPublicKey = new PublicKey(toAddress);
    
    if (!mintAddress) {
      throw new Error("Compressed SOL transfers require mint address. Please create a compressed token mint first.");
    }
    
    const mintPublicKey = new PublicKey(mintAddress);
    
    // Transfer compressed tokens using Light Protocol
    // Amount should be in token decimals (usually 9 for SOL-equivalent)
    const transferAmount = Math.floor(amount * 1e9);
    
    const signature = await transfer(
      connection,
      fromKeypair,
      mintPublicKey,
      transferAmount,
      fromKeypair,
      toPublicKey
    );
    
    return signature;
  } catch (error) {
    console.error("Error sending compressed transfer:", error);
    throw error;
  }
}

export async function createCompressedMint(
  authorityPrivateKey: Uint8Array
): Promise<string> {
  try {
    // Import Light Protocol SDK
    const { createRpc } = await import("@lightprotocol/stateless.js");
    const { createMint } = await import("@lightprotocol/compressed-token");
    
    // Setup RPC connection with Helius
    const HELIUS_API_KEY = process.env.HELIUS_API_KEY;
    if (!HELIUS_API_KEY) {
      throw new Error("HELIUS_API_KEY not configured. Please add your Helius API key to enable compressed mints.");
    }
    
    const RPC_ENDPOINT = `https://mainnet.helius-rpc.com/?api-key=${HELIUS_API_KEY}`;
    const connection = createRpc(RPC_ENDPOINT, RPC_ENDPOINT, RPC_ENDPOINT);
    
    const authorityKeypair = Keypair.fromSecretKey(authorityPrivateKey);
    
    // Create compressed token mint with Light Protocol
    // Decimals: 9 (same as SOL for compatibility)
    const { mint } = await createMint(
      connection,
      authorityKeypair,
      authorityKeypair.publicKey,
      9
    );
    
    return mint.toBase58();
  } catch (error) {
    console.error("Error creating compressed mint:", error);
    throw error;
  }
}

// ============================================================================
// ZK PROOF GENERATION (Ed25519)
// ============================================================================

export interface Ed25519Proof {
  publicKey: string;
  signature: string;
  message: string;
  timestamp: number;
}

export function generateEd25519Proof(
  privateKey: Uint8Array,
  message: string
): Ed25519Proof {
  const keypair = Keypair.fromSecretKey(privateKey);
  const messageBuffer = Buffer.from(message, "utf-8");
  
  // Sign the message using tweetnacl
  const signature = nacl.sign.detached(messageBuffer, keypair.secretKey);
  
  return {
    publicKey: keypair.publicKey.toBase58(),
    signature: Buffer.from(signature).toString("hex"),
    message,
    timestamp: Date.now(),
  };
}

export function verifyEd25519Proof(proof: Ed25519Proof): boolean {
  try {
    const publicKey = new PublicKey(proof.publicKey);
    const messageBuffer = Buffer.from(proof.message, "utf-8");
    const signatureBuffer = Buffer.from(proof.signature, "hex");
    
    // Verify using tweetnacl
    return nacl.sign.detached.verify(messageBuffer, signatureBuffer, publicKey.toBuffer());
  } catch (error) {
    return false;
  }
}

// ============================================================================
// CONFIDENTIAL TRANSFER ENCRYPTION
// ============================================================================

export function encryptTransferAmount(
  amount: number,
  recipientPublicKey: string
): string {
  // In production, implement proper FHE encryption
  // For now, use AES-256-GCM as placeholder
  const encrypted = encrypt(amount.toString(), recipientPublicKey);
  return `enc_${encrypted.encrypted.slice(0, 20)}`;
}

export function encryptMemo(
  memo: string,
  password: string
): string {
  const encrypted = encrypt(memo, password);
  return `ZKTP|v1|${encrypted.encrypted}`;
}
